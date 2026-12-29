/**
 * Standalone Pure Open3Dhk 3D World & Route Engine (v3.0)
 *
 * Completely rebuilt from scratch on HK Lands Department Open3Dhk +
 * HKSAR Transport Department 2nd-Gen Road Network / dTAD in native HK1980
 * metric coordinates (E0 = 839000, N0 = 827000, Y = HKPD mPD).
 *
 * ZERO dependency on prior OSM or procedural road/curb/building modeling.
 */
(function () {
  'use strict';

  // Persistent cache across resets & route switches (instant <50ms reloads)
  const worldCache = {
    loading: false,
    loaded: false,
    heightData: null,     // Int16Array (centimeters mPD)
    heightMeta: null,
    worldGroup: null,     // THREE.Group containing TERRAIN + INFRA + F2 BUILDINGS
    statusText: '',
    onStatusCallbacks: []
  };

  function emitStatus(text) {
    worldCache.statusText = text;
    for (let i = 0; i < worldCache.onStatusCallbacks.length; i++) {
      try { worldCache.onStatusCallbacks[i](text); } catch (_e) {}
    }
  }

  async function readBinaryAsset(relPath) {
    if (window.busSimDesktop && typeof window.busSimDesktop.readAsset === 'function') {
      const raw = await window.busSimDesktop.readAsset(relPath);
      if (raw instanceof ArrayBuffer) return raw;
      if (raw && raw.buffer) return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
      if (raw && raw.data) return new Uint8Array(raw.data).buffer;
    }
    const resp = await fetch('./assets/' + relPath);
    if (!resp.ok) throw new Error('HTTP ' + resp.status + ' loading ' + relPath);
    return await resp.arrayBuffer();
  }

  function sampleHeightAndSlope(x, z) {
    const hd = worldCache.heightData;
    const hm = worldCache.heightMeta;
    if (!hd || !hm) return { y: 4.5, gradX: 0, gradZ: 0 };

    const invStep = 1.0 / hm.step;
    const fx = (x - hm.minX) * invStep;
    const fz = (z - hm.minZ) * invStep;
    const w = hm.w;
    const h = hm.h;
    const gx = Math.max(0, Math.min(w - 2, Math.floor(fx)));
    const gz = Math.max(0, Math.min(h - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - gx));
    const tz = Math.max(0, Math.min(1, fz - gz));
    const scale = hm.scale || 0.01;

    const i00 = gz * w + gx;
    const h00 = hd[i00] * scale;
    const h10 = hd[i00 + 1] * scale;
    const h01 = hd[i00 + w] * scale;
    const h11 = hd[i00 + w + 1] * scale;

    const y0 = h00 + (h10 - h00) * tx;
    const y1 = h01 + (h11 - h01) * tx;
    const y = y0 + (y1 - y0) * tz;

    // Smooth analytic bilinear gradient clamped to realistic HK road slope (<= 16%)
    const rawGx = ((h10 - h00) * (1 - tz) + (h11 - h01) * tz) * invStep;
    const rawGz = ((h01 - h00) * (1 - tx) + (h11 - h10) * tx) * invStep;
    const gradX = Math.max(-0.16, Math.min(0.16, rawGx));
    const gradZ = Math.max(-0.16, Math.min(0.16, rawGz));
    return { y, gradX, gradZ };
  }

  function optimizeChunkMaterials(root, layerKind, maxAniso) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = true;
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();

      const oldMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const newMats = oldMats.map((m) => {
        if (!m) return m;
        const map = m.map || null;
        if (map) {
          map.encoding = THREE.LinearEncoding;
          map.magFilter = THREE.LinearFilter;
          map.minFilter = THREE.LinearMipmapLinearFilter;
          map.anisotropy = layerKind === 'terrain' ? Math.min(16, maxAniso) : Math.min(8, maxAniso);
          map.needsUpdate = true;
        }
        // Unlit true-photo rendering preserves real HK daylight aerial/oblique photography
        const mat = new THREE.MeshBasicMaterial({
          map,
          color: layerKind === 'terrain' ? 0xffffff : (layerKind === 'infra' ? 0xf8fafc : 0xffffff),
          side: layerKind === 'terrain' ? THREE.FrontSide : THREE.DoubleSide,
          polygonOffset: layerKind === 'terrain',
          polygonOffsetFactor: layerKind === 'terrain' ? 2 : 0,
          polygonOffsetUnits: layerKind === 'terrain' ? 2 : 0
        });
        if (m.dispose) m.dispose();
        return mat;
      });
      obj.material = Array.isArray(obj.material) ? newMats : newMats[0];
    });
  }

  async function ensureOpen3DhkWorldLoaded(renderer, onHeightReady, onAllReady) {
    const meta = window.OPEN3DHK_WORLD;
    if (!meta) {
      emitStatus(' · Open3Dhk 資源未打包');
      return null;
    }

    if (worldCache.loaded && worldCache.worldGroup) {
      if (onHeightReady) onHeightReady();
      if (onAllReady) onAllReady(worldCache.worldGroup);
      return worldCache.worldGroup;
    }

    if (!worldCache.worldGroup) {
      worldCache.worldGroup = new THREE.Group();
      worldCache.worldGroup.name = 'Open3DhkPureWorld';
    }

    if (worldCache.loading) {
      return worldCache.worldGroup;
    }
    worldCache.loading = true;

    const maxAniso = (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy)
      ? renderer.capabilities.getMaxAnisotropy()
      : 8;

    try {
      // 1. Load 3.0m 3D Elevation Heightfield FIRST (<5ms) so vehicle snaps immediately to exact mPD!
      if (meta.heightfield && meta.heightfield.file) {
        emitStatus(' · Open3Dhk 載入3D地形高程...');
        const ab = await readBinaryAsset(meta.heightfield.file);
        worldCache.heightData = new Int16Array(ab);
        worldCache.heightMeta = meta.heightfield;
        if (onHeightReady) onHeightReady();
      }

      if (typeof THREE.GLTFLoader !== 'function') {
        emitStatus(' · GLTFLoader 不可用');
        worldCache.loading = false;
        return worldCache.worldGroup;
      }

      const loader = new THREE.GLTFLoader();
      const loadQueue = [];
      (meta.terrainChunks || []).forEach((c) => loadQueue.push({ file: c.file, kind: 'terrain' }));
      (meta.infraChunks || []).forEach((c) => loadQueue.push({ file: c.file, kind: 'infra' }));
      (meta.buildingChunks || []).forEach((c) => loadQueue.push({ file: c.file, kind: 'building' }));

      const total = loadQueue.length;
      let done = 0;

      // Load terrain chunks first (fast visual road surface), then infra + buildings in parallel batches of 3
      const runItem = async (item) => {
        try {
          const ab = await readBinaryAsset(item.file);
          await new Promise((resolve, reject) => {
            loader.parse(
              ab,
              '',
              (gltf) => {
                if (gltf && gltf.scene) {
                  optimizeChunkMaterials(gltf.scene, item.kind, maxAniso);
                  gltf.scene.updateMatrixWorld(true);
                  worldCache.worldGroup.add(gltf.scene);
                }
                resolve();
              },
              (err) => reject(err)
            );
          });
        } catch (err) {
          console.warn('[Open3Dhk] Failed loading chunk', item.file, err);
        }
        done += 1;
        if (done < total) {
          emitStatus(` · Open3Dhk 全實景載入 ${done}/${total}...`);
        }
      };

      // Priority wave 1: terrainChunks (roads appear immediately!)
      const terrainItems = loadQueue.filter((x) => x.kind === 'terrain');
      const otherItems = loadQueue.filter((x) => x.kind !== 'terrain');

      for (let i = 0; i < terrainItems.length; i += 3) {
        await Promise.all(terrainItems.slice(i, i + 3).map(runItem));
      }
      for (let i = 0; i < otherItems.length; i += 3) {
        await Promise.all(otherItems.slice(i, i + 3).map(runItem));
      }

      worldCache.loaded = true;
      worldCache.loading = false;
      const st = meta.stats || {};
      emitStatus(` · Open3Dhk 全實景 ✓ (${st.terrainPatches || 0}路面/${st.infraStructures || 0}橋/${st.buildingTiles || 0}大廈)`);
      if (onAllReady) onAllReady(worldCache.worldGroup);
    } catch (err) {
      console.error('[Open3Dhk] World load error:', err);
      worldCache.loading = false;
      emitStatus(' · Open3Dhk 載入失敗');
    }
    return worldCache.worldGroup;
  }

  // Build dense heading-aware samples from native HK1980 TD route polyline
  function buildRouteSamples(routeObj) {
    const pts = routeObj.pts;
    const cps = routeObj.checkpoints;
    const samples = [];
    let cumDist = 0;

    // Assign each point to its checkpoint leg monotonically
    const legBounds = cps.map((c) => c.idx);

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i > 0) {
        cumDist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      }
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      let dx = pNext[0] - pPrev[0];
      let dz = pNext[1] - pPrev[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const h = Math.atan2(dz, dx);

      let legIdx = 0;
      for (let k = 0; k < legBounds.length - 1; k++) {
        if (i >= legBounds[k]) legIdx = k;
      }

      samples.push({
        x: p[0],
        z: p[1],
        tx: dx,
        tz: dz,
        rx: -dz,
        rz: dx,
        h,
        dist: cumDist,
        legIdx,
        nLanes: 1,
        fwdLanes: 2,
        oppLanes: 0,
        laneW: 3.3,
        halfW: 1.65,
        laneLeft: -1.65,
        laneRight: 1.65
      });
    }

    const legMeta = [];
    const legSpawnSamples = [];
    const legTurnDists = [];
    const quickJumps = [];

    for (let k = 0; k < cps.length - 1; k++) {
      const cp = cps[k];
      const nextCp = cps[k + 1];
      // Offset spawn ~14m forward into clean straight carriageway (past junction crosswalks/poles)
      const baseIdx = Math.max(0, Math.min(samples.length - 2, cp.idx));
      const nextIdx = Math.max(baseIdx + 1, Math.min(samples.length - 1, nextCp.idx));
      let spawnIdx = baseIdx;
      const targetSpawnDist = samples[baseIdx].dist + (k === 0 ? 4.0 : 14.0);
      while (spawnIdx + 1 < nextIdx - 2 && samples[spawnIdx].dist < targetSpawnDist) {
        spawnIdx++;
      }
      legMeta.push({
        street: cp.cn,
        nextTurn: nextCp.cn,
        laneBadge: 'Open3Dhk 1:1 實景',
        speedLimit: 50,
        tip: '跟隨真實 Open3Dhk 路面箭嘴、雙白線及運輸署交通燈行駛'
      });
      legSpawnSamples.push(spawnIdx);
      legTurnDists.push(samples[nextIdx].dist);
      quickJumps.push({
        legIdx: k,
        label: `${k + 1}. ${cp.cn.slice(0, 14)}`
      });
    }

    return { samples, totalLen: cumDist, legMeta, legSpawnSamples, legTurnDists, quickJumps };
  }

  // Filter polylines (lane markings, kerbs, yellow lines, railings) within maxDist of active route
  function filterLinesNearRoute(lines, samples, maxDist) {
    if (!lines || !lines.length) return [];
    const cell = 30.0;
    const grid = new Map();
    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i];
      const key = `${Math.floor(s.x / cell)},${Math.floor(s.z / cell)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(s);
    }
    const r2 = maxDist * maxDist;
    const near = (x, z) => {
      const cx = Math.floor(x / cell);
      const cz = Math.floor(z / cell);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const arr = grid.get(`${cx + dx},${cz + dz}`);
          if (!arr) continue;
          for (let k = 0; k < arr.length; k++) {
            const ddx = x - arr[k].x;
            const ddz = z - arr[k].z;
            if (ddx * ddx + ddz * ddz <= r2) return true;
          }
        }
      }
      return false;
    };

    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (!ln || ln.length < 2) continue;
      let hit = false;
      for (let j = 0; j < ln.length; j++) {
        if (near(ln[j][0], ln[j][1])) {
          hit = true;
          break;
        }
        if (j > 0) {
          const dx = ln[j][0] - ln[j - 1][0];
          const dz = ln[j][1] - ln[j - 1][1];
          const segL = Math.hypot(dx, dz);
          if (segL > 16.0) {
            const steps = Math.min(20, Math.ceil(segL / 12.0));
            for (let s = 1; s < steps; s++) {
              const t = s / steps;
              if (near(ln[j - 1][0] + dx * t, ln[j - 1][1] + dz * t)) {
                hit = true;
                break;
              }
            }
            if (hit) break;
          }
        }
      }
      if (hit) {
        out.push(ln.map((p) => ({ x: p[0], z: p[1] })));
      }
    }
    return out;
  }

  // Build crisp 3D heightfield-draped Hong Kong Transport Department (dTAD) vector road markings
  // Millimeter-aligned on top of Open3Dhk TERRAIN(TB) so lane dividers, double white lines, stop lines,
  // arrows, yellow boxes, and no-stopping lines are razor-sharp from Driver View, Chase View & Mirrors!
  function buildTdRoadMarkingsMesh(roadMarkings, kerbPolys, samples, parentGroup) {
    if (!roadMarkings) return;

    const pushQuad = (posArr, ax, az, bx, bz, nx, nz, halfW, yOff) => {
      const ya = sampleHeightAndSlope(ax, az).y + yOff;
      const yb = sampleHeightAndSlope(bx, bz).y + yOff;
      const aLx = ax - nx * halfW, aLz = az - nz * halfW;
      const aRx = ax + nx * halfW, aRz = az + nz * halfW;
      const bLx = bx - nx * halfW, bLz = bz - nz * halfW;
      const bRx = bx + nx * halfW, bRz = bz + nz * halfW;
      posArr.push(
        aLx, ya, aLz,  bLx, yb, bLz,  bRx, yb, bRz,
        aLx, ya, aLz,  bRx, yb, bRz,  aRx, ya, aRz
      );
    };

    const addRibbonBatch = (polylines, opts) => {
      if (!polylines || !polylines.length) return;
      const {
        color = 0xffffff,
        width = 0.16,
        yOffset = 0.09,
        dashLen = 0,
        gapLen = 0,
        twinOffset = 0,
        maxSubdiv = 2.4,
        opacity = 0.96
      } = opts;
      const halfW = width * 0.5;
      const posArr = [];
      const offsets = twinOffset > 0 ? [-twinOffset, twinOffset] : [0];
      const period = dashLen > 0 ? (dashLen + gapLen) : 0;

      for (let i = 0; i < polylines.length; i++) {
        const poly = polylines[i];
        if (!poly || poly.length < 2) continue;
        let runDist = 0;

        for (let j = 0; j < poly.length - 1; j++) {
          const a = poly[j];
          const b = poly[j + 1];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const segL = Math.hypot(dx, dz);
          if (segL < 0.05 || segL > 400) continue;
          const tx = dx / segL;
          const tz = dz / segL;
          const nx = -tz;
          const nz = tx;

          if (period > 0) {
            // Crisp Hong Kong TPDM dashed lane divider (e.g. 2.2m dash / 2.4m gap)
            let localS = 0;
            while (localS < segL - 1e-4) {
              const phase = (runDist + localS) % period;
              if (phase < dashLen - 1e-3) {
                const remDash = Math.min(dashLen - phase, segL - localS);
                if (remDash > 0.03) {
                  const subN = Math.max(1, Math.ceil(remDash / maxSubdiv));
                  for (let k = 0; k < subN; k++) {
                    const s0 = localS + (remDash * k) / subN;
                    const s1 = localS + (remDash * (k + 1)) / subN;
                    const x0 = a.x + tx * s0, z0 = a.z + tz * s0;
                    const x1 = a.x + tx * s1, z1 = a.z + tz * s1;
                    for (let oi = 0; oi < offsets.length; oi++) {
                      const lat = offsets[oi];
                      pushQuad(posArr, x0 + nx * lat, z0 + nz * lat, x1 + nx * lat, z1 + nz * lat, nx, nz, halfW, yOffset);
                    }
                  }
                }
                localS += Math.max(0.05, remDash);
              } else {
                const skip = Math.min(period - phase, segL - localS);
                localS += Math.max(0.05, skip);
              }
            }
          } else {
            const subN = Math.max(1, Math.ceil(segL / maxSubdiv));
            for (let k = 0; k < subN; k++) {
              const t0 = k / subN;
              const t1 = (k + 1) / subN;
              const x0 = a.x + dx * t0, z0 = a.z + dz * t0;
              const x1 = a.x + dx * t1, z1 = a.z + dz * t1;
              for (let oi = 0; oi < offsets.length; oi++) {
                const lat = offsets[oi];
                pushQuad(posArr, x0 + nx * lat, z0 + nz * lat, x1 + nx * lat, z1 + nz * lat, nx, nz, halfW, yOffset);
              }
            }
          }
          runDist += segL;
        }
      }

      if (!posArr.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      const mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: opacity < 0.99,
        opacity,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      parentGroup.add(mesh);
    };

    const nearDashed = filterLinesNearRoute(roadMarkings.dashed, samples, 22.0);
    const nearSolid = filterLinesNearRoute(roadMarkings.solid, samples, 22.0);
    const nearDoubleWhite = filterLinesNearRoute(roadMarkings.doubleWhite, samples, 22.0);
    const nearStop = filterLinesNearRoute(roadMarkings.stop, samples, 22.0);
    const nearYellowBox = filterLinesNearRoute(roadMarkings.yellowBox, samples, 22.0);
    const nearYellowMark = filterLinesNearRoute(roadMarkings.yellowMark, samples, 22.0);
    const nearCrossing = filterLinesNearRoute(roadMarkings.crossing, samples, 22.0);
    const nearSymbol = filterLinesNearRoute(roadMarkings.symbol, samples, 20.0);
    const nearYellowSingle = filterLinesNearRoute(roadMarkings.yellowSingle, samples, 22.0);
    const nearYellowDouble = filterLinesNearRoute(roadMarkings.yellowDouble, samples, 22.0);

    // 1. White dashed lane dividers (HK TPDM standard broken lane lines)
    addRibbonBatch(nearDashed, { color: 0xf8fafc, width: 0.16, yOffset: 0.10, dashLen: 2.2, gapLen: 2.4, opacity: 0.95 });
    // 2. White solid lane / hazard / edge lines
    addRibbonBatch(nearSolid, { color: 0xf8fafc, width: 0.16, yOffset: 0.10, opacity: 0.92 });
    // 3. Double white no-crossing lines (twin 13cm parallel stripes)
    addRibbonBatch(nearDoubleWhite, { color: 0xffffff, width: 0.13, yOffset: 0.11, twinOffset: 0.13, opacity: 0.98 });
    // 4. Bold white stop / give-way lines
    addRibbonBatch(nearStop, { color: 0xffffff, width: 0.28, yOffset: 0.11, opacity: 0.98 });
    // 5. Pedestrian crossings & road lane arrows / symbols
    addRibbonBatch(nearCrossing, { color: 0xf1f5f9, width: 0.18, yOffset: 0.10, opacity: 0.90 });
    addRibbonBatch(nearSymbol, { color: 0xffffff, width: 0.16, yOffset: 0.11, maxSubdiv: 1.5, opacity: 0.94 });
    // 6. Bright HK highway yellow lines (single/double no-stopping, yellow boxes & bus/zigzag markings)
    addRibbonBatch(nearYellowSingle, { color: 0xfbbf24, width: 0.16, yOffset: 0.10, opacity: 0.96 });
    addRibbonBatch(nearYellowDouble, { color: 0xfbbf24, width: 0.12, yOffset: 0.10, twinOffset: 0.12, opacity: 0.98 });
    addRibbonBatch(nearYellowBox.concat(nearYellowMark), { color: 0xfacc15, width: 0.17, yOffset: 0.10, opacity: 0.92 });

    // 7. Subtle crisp light-granite raised kerb strip along official TD DTAD_RD_AL_LINE road edges
    if (kerbPolys && kerbPolys.length) {
      addRibbonBatch(kerbPolys, { color: 0xcbd5e1, width: 0.24, yOffset: 0.13, opacity: 0.82 });
    }
  }

  // Build crisp 3D Hong Kong pedestrian sidewalk railings (rails + vertical stanchions) along TD DTAD_RAILING_LINE
  function buildHkRailingsMesh(railingPolys, parentGroup) {
    if (!railingPolys || !railingPolys.length) return;
    const segs = [];
    const posts = [];
    for (let i = 0; i < railingPolys.length; i++) {
      const poly = railingPolys[i];
      for (let j = 0; j < poly.length - 1; j++) {
        const a = poly[j];
        const b = poly[j + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.8 || len > 40) continue;
        const mx = (a.x + b.x) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        const ya = sampleHeightAndSlope(a.x, a.z).y;
        const yb = sampleHeightAndSlope(b.x, b.z).y;
        segs.push({ mx, my: (ya + yb) * 0.5, mz, len, yaw: Math.atan2(-dz, dx), slope: (yb - ya) / len });
        const nPosts = Math.max(1, Math.min(12, Math.floor(len / 2.6)));
        for (let k = 0; k <= nPosts; k++) {
          const t = k / nPosts;
          const px = a.x + dx * t;
          const pz = a.z + dz * t;
          posts.push({ x: px, y: ya + (yb - ya) * t, z: pz });
        }
      }
    }
    if (!segs.length) return;

    const railGeo = new THREE.BoxGeometry(1, 0.065, 0.05);
    const railMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const instTop = new THREE.InstancedMesh(railGeo, railMat, segs.length);
    const instMid = new THREE.InstancedMesh(railGeo, railMat, segs.length);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      dummy.position.set(s.mx, s.my + 0.92, s.mz);
      dummy.rotation.set(0, s.yaw, Math.atan(s.slope));
      dummy.scale.set(s.len, 1, 1);
      dummy.updateMatrix();
      instTop.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.mx, s.my + 0.50, s.mz);
      dummy.updateMatrix();
      instMid.setMatrixAt(i, dummy.matrix);
    }
    instTop.instanceMatrix.needsUpdate = true;
    instMid.instanceMatrix.needsUpdate = true;
    instTop.frustumCulled = false;
    instMid.frustumCulled = false;
    parentGroup.add(instTop, instMid);

    if (posts.length) {
      const postGeo = new THREE.BoxGeometry(0.06, 0.96, 0.06);
      const postMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
      const instPosts = new THREE.InstancedMesh(postGeo, postMat, posts.length);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      for (let i = 0; i < posts.length; i++) {
        dummy.position.set(posts[i].x, posts[i].y + 0.48, posts[i].z);
        dummy.updateMatrix();
        instPosts.setMatrixAt(i, dummy.matrix);
      }
      instPosts.instanceMatrix.needsUpdate = true;
      instPosts.frustumCulled = false;
      parentGroup.add(instPosts);
    }
  }

  // Build subtle translucent floating route guide chevrons (keeps real Open3Dhk road markings 100% clear)
  function buildRouteGuideChevrons(samples, parentGroup) {
    const pts = [];
    let lastD = -999;
    for (let i = 2; i < samples.length - 2; i++) {
      const s = samples[i];
      if (s.dist - lastD >= 26.0) {
        lastD = s.dist;
        pts.push(s);
      }
    }
    if (!pts.length) return;

    const shape = new THREE.Shape();
    shape.moveTo(1.5, 0);
    shape.lineTo(-0.7, 0.95);
    shape.lineTo(-0.15, 0);
    shape.lineTo(-0.7, -0.95);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const inst = new THREE.InstancedMesh(geo, mat, pts.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pts.length; i++) {
      const s = pts[i];
      const elev = sampleHeightAndSlope(s.x, s.z);
      dummy.position.set(s.x, elev.y + 0.16, s.z);
      dummy.rotation.set(0, -s.h, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    parentGroup.add(inst);
  }

  // Build authentic HK 3-aspect Traffic Lights at official TD DTAD_TRAFFIC_LIGHT_PT junctions along route
  function buildTdTrafficLights(allLights, samples, parentGroup) {
    const signals = [];
    if (!allLights || !allLights.length) return signals;

    const usedJuncs = new Map();
    const poleGeo = new THREE.CylinderGeometry(0.085, 0.095, 4.2, 8);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const bandGeo = new THREE.CylinderGeometry(0.094, 0.094, 0.36, 8);
    const bandMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const headGeo = new THREE.BoxGeometry(0.36, 1.05, 0.28);
    const headMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const bulbGeo = new THREE.CircleGeometry(0.115, 12);
    const haloGeo = new THREE.CircleGeometry(0.24, 12);

    for (let i = 0; i < allLights.length; i++) {
      const p = allLights[i];
      // Find nearest route sample within 15m, strictly keeping >=3.4m lateral clearance from driving lane center!
      let bestIdx = -1;
      let bestD2 = 15.0 * 15.0;
      for (let k = 0; k < samples.length; k++) {
        const s = samples[k];
        const dx = p.x - s.x;
        const dz = p.z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = k;
        }
      }
      if (bestIdx < 0) continue;
      const s = samples[bestIdx];
      const latDist = Math.abs((p.x - s.x) * s.rx + (p.z - s.z) * s.rz);
      if (latDist < 3.8) continue;
      const jKey = `${p.j}_${Math.floor(s.dist / 90)}`;
      let sig = usedJuncs.get(jKey);

      const elev = sampleHeightAndSlope(p.x, p.z).y;
      const g = new THREE.Group();
      g.position.set(p.x, elev, p.z);
      const faceYaw = Math.atan2(-s.tx, -s.tz);
      g.rotation.y = faceYaw;

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 2.1;
      g.add(pole);
      for (let b = 0; b < 3; b++) {
        const band = new THREE.Mesh(bandGeo, bandMat);
        band.position.y = 0.8 + b * 0.72;
        g.add(band);
      }
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(0, 3.65, 0.14);
      g.add(head);

      if (!sig) {
        const redMat = new THREE.MeshBasicMaterial({ color: 0x260606 });
        const ambMat = new THREE.MeshBasicMaterial({ color: 0x261202 });
        const grnMat = new THREE.MeshBasicMaterial({ color: 0x18ff5c });
        const cycle = 64 + ((p.j * 7) % 24);
        const greenSec = Math.round(cycle * 0.44);
        const refLabel = p.ref ? `沙田燈口 ${p.ref}` : `沙田燈口 #${p.j + 1}`;
        sig = {
          id: `TD_J${p.j}`,
          ref: refLabel,
          label: refLabel,
          name: refLabel,
          stopX: s.x - s.tx * 2.5,
          stopZ: s.z - s.tz * 2.5,
          tx: s.tx,
          tz: s.tz,
          rx: s.rx,
          rz: s.rz,
          halfW: 8.5,
          cycle,
          greenSec,
          amberSec: 3,
          redAmberSec: 2,
          offsetSec: (p.j * 17) % cycle,
          redMat,
          ambMat,
          grnMat,
          redHalos: [],
          ambHalos: [],
          grnHalos: [],
          phase: 'GREEN',
          remSec: 20,
          violatedCooldown: 0
        };
        usedJuncs.set(jKey, sig);
        signals.push(sig);
      }

      const addLens = (yOff, mat, haloColor, haloArr) => {
        const lens = new THREE.Mesh(bulbGeo, mat);
        lens.position.set(0, yOff, 0.29);
        g.add(lens);
        const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({
          color: haloColor, transparent: true, opacity: 0.35, depthWrite: false
        }));
        halo.position.set(0, yOff, 0.295);
        g.add(halo);
        haloArr.push(halo);
      };
      addLens(3.95, sig.redMat, 0xff2222, sig.redHalos);
      addLens(3.65, sig.ambMat, 0xffb300, sig.ambHalos);
      addLens(3.35, sig.grnMat, 0x22ff66, sig.grnHalos);

      parentGroup.add(g);
    }
    return signals;
  }

  function buildRouteScenario(ctx) {
    const { sc, roadGroup, renderer, onWorldStatus, onHeightLoaded } = ctx;
    const dataset = window.OPEN3DHK_SHATIN_ROUTES;
    if (!dataset || !dataset.routes) {
      throw new Error('OPEN3DHK_SHATIN_ROUTES dataset missing!');
    }

    const routeKey = sc.open3dhkRouteId || 'laiho';
    const routeObj = dataset.routes[routeKey] || dataset.routes.laiho;
    const built = buildRouteSamples(routeObj);

    // Compute exact bounding box for HUD minimap
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < built.samples.length; i++) {
      const s = built.samples[i];
      if (s.x < minX) minX = s.x;
      if (s.x > maxX) maxX = s.x;
      if (s.z < minZ) minZ = s.z;
      if (s.z > maxZ) maxZ = s.z;
    }

    // Authentic Sha Tin landmarks in exact native HK1980 local coords (x=E-839000, z=-(N-827000))
    const landmarks = [
      { x: 635, z: -129, mapLabel: 'HKSM' },
      { x: 350, z: -80, mapLabel: '巴士廠' },
      { x: -160, z: -480, mapLabel: '第一城' },
      { x: -640, z: -220, mapLabel: '麗豪酒店' },
      { x: -890, z: 140, mapLabel: '河畔花園' },
      { x: -450, z: 430, mapLabel: '沙角邨' },
      { x: 10, z: 200, mapLabel: '威爾斯醫院' },
      { x: -1665, z: 1435, mapLabel: '新田圍邨' }
    ];

    // Shing Mun River channel line in exact HK1980 local coords (for minimap reference)
    const riverPts = [
      [-1900, 1200], [-1450, 720], [-1020, 260], [-650, -140], [-200, -640], [220, -1060]
    ];

    const cfg = {
      id: routeKey,
      badge: routeKey === 'suntinwai' ? '新田圍線 (Open3Dhk)' : '麗豪線 (Open3Dhk)',
      tag: routeKey === 'suntinwai'
        ? '新田圍線 · SUN TIN WAI (Open3Dhk 1:1 全實景重建)'
        : '麗豪線 · REGAL RIVERSIDE (Open3Dhk 1:1 全實景重建)',
      panelTitle: routeKey === 'suntinwai' ? '新田圍線 Open3Dhk Checkpoints' : '麗豪線 Open3Dhk Checkpoints',
      bounds: { minX: minX - 180, maxX: maxX + 180, minZ: minZ - 180, maxZ: maxZ + 180 },
      riverPts,
      riverWidth: 96,
      roundabout: routeKey === 'suntinwai' ? { x: -1660, z: 1418, r: 22 } : null,
      landmarks,
      quickJumps: built.quickJumps
    };

    // Deep fallback plane below river/ground so horizon never shows void while chunks stream
    const deepFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(8000, 8000),
      new THREE.MeshBasicMaterial({ color: 0x3b4d3b })
    );
    deepFloor.rotation.x = -Math.PI / 2;
    deepFloor.position.set(-400, -1.5, 250);
    roadGroup.add(deepFloor);

    // Dynamic overlay container (rebuilt cleanly once heightfield loads so rails/signals/chevrons sit flush on mPD!)
    const dynamicOverlayGroup = new THREE.Group();
    dynamicOverlayGroup.name = 'Open3DhkDynamicOverlays';
    roadGroup.add(dynamicOverlayGroup);

    const extraCurbs = filterLinesNearRoute(dataset.kerbLines, built.samples, 22.0);
    const yellowLines = filterLinesNearRoute(dataset.yellowLines, built.samples, 20.0);
    const doubleWhiteLines = filterLinesNearRoute(
      dataset.roadMarkings && dataset.roadMarkings.doubleWhite,
      built.samples,
      18.0
    );
    const railingPolys = filterLinesNearRoute(dataset.railingLines, built.samples, 20.0);

    const trafficSignals = [];
    const populateDynamicOverlays = () => {
      while (dynamicOverlayGroup.children.length > 0) {
        dynamicOverlayGroup.remove(dynamicOverlayGroup.children[0]);
      }
      trafficSignals.length = 0;
      buildTdRoadMarkingsMesh(dataset.roadMarkings, extraCurbs, built.samples, dynamicOverlayGroup);
      buildRouteGuideChevrons(built.samples, dynamicOverlayGroup);
      buildHkRailingsMesh(railingPolys, dynamicOverlayGroup);
      const sigs = buildTdTrafficLights(dataset.trafficLights, built.samples, dynamicOverlayGroup);
      for (let i = 0; i < sigs.length; i++) trafficSignals.push(sigs[i]);
    };

    // Register status listener
    if (onWorldStatus) {
      worldCache.onStatusCallbacks = [onWorldStatus];
      if (worldCache.statusText) onWorldStatus(worldCache.statusText);
    }

    // Attach cached or streaming pure Open3Dhk 3D World group
    ensureOpen3DhkWorldLoaded(
      renderer,
      () => {
        populateDynamicOverlays();
        if (onHeightLoaded) onHeightLoaded();
      },
      (wg) => {
        if (wg && wg.parent !== roadGroup) {
          roadGroup.add(wg);
        }
      }
    ).then((wg) => {
      if (wg && wg.parent !== roadGroup) {
        roadGroup.add(wg);
      }
    });

    // If heightfield was already cached from an earlier run, populate overlays immediately!
    if (worldCache.heightData) {
      populateDynamicOverlays();
      if (worldCache.worldGroup && worldCache.worldGroup.parent !== roadGroup) {
        roadGroup.add(worldCache.worldGroup);
      }
    }

    return {
      sc,
      isOpen3DhkWorld: true,
      leftCurb: [],
      rightCurb: [],
      extraCurbs,
      yellowLines,
      doubleWhiteLines,
      trafficSignals,
      getElevationAndSlope: sampleHeightAndSlope,
      examRoute: {
        cfg,
        samples: built.samples,
        totalLen: built.totalLen,
        legMeta: built.legMeta,
        legSpawnSamples: built.legSpawnSamples,
        legTurnDists: built.legTurnDists
      }
    };
  }

  window.Open3DhkEngine = {
    buildRouteScenario,
    sampleHeightAndSlope,
    getStatusText: () => worldCache.statusText
  };
})();
