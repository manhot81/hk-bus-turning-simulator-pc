/**
 * Lightweight Open3Dhk 3D World Loader for v2.2 Stable Roads (v2.4)
 *
 * Streams & caches LandsD Open3Dhk TERRAIN(TB) (fixed-UV true-ortho ground & 3D mountains),
 * INFRASTRUCTURE (3D MTR viaducts, stations, pedestrian footbridges & bridges), and
 * F2 L18/L17 pure photorealistic Sha Tin buildings calibrated directly into v2.2's
 * exact (<0.07m) coordinate frame.
 */
(function () {
  'use strict';

  const cache = {
    loading: false,
    loaded: false,
    worldGroup: null,
    statusText: '',
    listeners: []
  };

  function emitStatus(txt) {
    cache.statusText = txt;
    for (let i = 0; i < cache.listeners.length; i++) {
      try { cache.listeners[i](txt); } catch (_e) {}
    }
  }

  function hasBundledWorld() {
    const m = window.OPEN3DHK_V22_WORLD;
    if (!m) return false;
    const total = (m.terrainChunks || []).length + (m.infraChunks || []).length + (m.buildingChunks || []).length;
    return total > 0;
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

  function optimizeChunkMaterials(root, kind, maxAniso) {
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
          map.anisotropy = kind === 'terrain' ? Math.min(16, maxAniso) : Math.min(8, maxAniso);
          map.needsUpdate = true;
        }
        const mat = new THREE.MeshBasicMaterial({
          map,
          color: kind === 'infra' ? 0xf8fafc : 0xffffff,
          side: kind === 'terrain' ? THREE.FrontSide : THREE.DoubleSide,
          polygonOffset: kind === 'terrain',
          polygonOffsetFactor: kind === 'terrain' ? 4 : 0,
          polygonOffsetUnits: kind === 'terrain' ? 4 : 0
        });
        if (m.dispose) m.dispose();
        return mat;
      });
      obj.material = Array.isArray(obj.material) ? newMats : newMats[0];
    });
  }

  // -------------------------------------------------------------------------
  // Realistic Multi-Layered 3D Hong Kong Street Trees (GPU InstancedMesh)
  // 3 subtropical HK silhouettes (Banyan/Camphor, Bauhinia/Acacia, Boulevard)
  // Strictly positioned from real Open3Dhk aerial ortho >=5.5m clear of buildings.
  // -------------------------------------------------------------------------
  function createBarkTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#70665b';
    ctx.fillRect(0, 0, 128, 256);

    let s = 1337;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

    // Vertical fibrous Hong Kong Banyan/Camphor bark furrows
    for (let i = 0; i < 220; i++) {
      const x = rnd() * 128;
      const y = rnd() * 256;
      const w = 1 + rnd() * 3.5;
      const h = 18 + rnd() * 64;
      const dark = rnd() > 0.45;
      ctx.fillStyle = dark
        ? `rgba(48,42,36,${(0.18 + rnd() * 0.25).toFixed(2)})`
        : `rgba(148,139,126,${(0.14 + rnd() * 0.22).toFixed(2)})`;
      ctx.fillRect(x, y, w, h);
    }
    // Subtle subtropical moss flecks
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = `rgba(74,94,54,${(0.10 + rnd() * 0.14).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * 128, rnd() * 256, 3 + rnd() * 7, 6 + rnd() * 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.needsUpdate = true;
    return tex;
  }

  function createFoliageTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    // Neutral bright green-grey base so material color & per-instance tint control final shade cleanly
    ctx.fillStyle = '#adb8a2';
    ctx.fillRect(0, 0, 256, 256);

    let s = 4242;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

    // Layered organic subtropical leaf clusters (deep shadow gaps + mid leaves + sunlit leaf highlights)
    const tones = [
      'rgba(62,74,56,0.45)',
      'rgba(96,112,84,0.50)',
      'rgba(146,162,130,0.48)',
      'rgba(196,210,174,0.42)',
      'rgba(226,236,204,0.34)'
    ];
    for (let i = 0; i < 720; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const rx = 4 + rnd() * 8;
      const ry = 2.2 + rnd() * 4.5;
      const ang = rnd() * Math.PI;
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.needsUpdate = true;
    return tex;
  }

  function mergeSimpleGeos(geos) {
    let totalVerts = 0;
    const nonIdx = geos.map((g) => {
      const ng = g.index ? g.toNonIndexed() : g;
      totalVerts += ng.attributes.position.count;
      return ng;
    });
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    let vo = 0;
    for (let i = 0; i < nonIdx.length; i++) {
      const g = nonIdx[i];
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      const u = g.attributes.uv ? g.attributes.uv.array : null;
      const cnt = g.attributes.position.count;
      pos.set(p, vo * 3);
      norm.set(n, vo * 3);
      if (u) {
        uv.set(u, vo * 2);
      }
      vo += cnt;
      if (g !== geos[i]) g.dispose();
      geos[i].dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return merged;
  }

  function makeLimbGeo(x0, y0, z0, x1, y1, z1, rBot, rTop, segs) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const geo = new THREE.CylinderGeometry(rTop, rBot, len, segs || 7, 1, false);
    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5),
      q,
      new THREE.Vector3(1, 1, 1)
    );
    geo.applyMatrix4(m);
    return geo;
  }

  function makeOrganicLobeGeo(radius, sx, sy, sz, ox, oy, oz, seed) {
    // Detail 1 (80 tris/lobe) keeps total tree draw ~720 tris/tree -> silky 60fps across main + 3 mirror cameras
    const geo = new THREE.IcosahedronGeometry(radius, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      // Multi-frequency organic leafy ruffling so silhouettes look billowy, never smooth spheres
      const n1 = Math.sin(x * 2.5 + seed * 1.3) * Math.cos(y * 2.9 - seed * 0.7) * Math.sin(z * 2.7 + seed * 2.1);
      const n2 = Math.sin((x + z) * 4.2 + seed) * Math.cos((y - x) * 3.8);
      const bump = 1.0 + n1 * 0.16 + n2 * 0.07;
      // Gently flatten underside of canopy for natural subtropical umbrella form
      const yFlat = y < 0 ? y * 0.76 : y;
      p.setXYZ(i, x * sx * bump + ox, yFlat * sy * bump + oy, z * sz * bump + oz);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  function buildTreeArchetype(variant) {
    const trunks = [];
    const darkLobes = [];
    const midLobes = [];
    const topLobes = [];

    if (variant === 0) {
      // Variant 0: Broad Hong Kong Banyan / Camphor (細葉榕/樟樹) — wide spreading umbrella crown
      trunks.push(makeLimbGeo(0, -0.25, 0, 0.04, 0.95, 0.02, 0.40, 0.27, 6));
      trunks.push(makeLimbGeo(0.04, 0.85, 0.02, 0.12, 3.25, -0.05, 0.27, 0.20, 6));
      // 4 spreading primary boughs above 3.0m (bus-friendly clearance)
      trunks.push(makeLimbGeo(0.10, 3.05, -0.04, 1.50, 4.75, 0.70, 0.15, 0.07, 5));
      trunks.push(makeLimbGeo(0.10, 3.10, -0.04, -1.40, 4.85, 0.80, 0.15, 0.07, 5));
      trunks.push(makeLimbGeo(0.10, 3.05, -0.04, -1.20, 4.65, -1.25, 0.14, 0.07, 5));
      trunks.push(makeLimbGeo(0.10, 3.15, -0.04, 1.25, 4.95, -1.10, 0.14, 0.07, 5));

      // Shaded lower-inner canopy (bottom >= 3.6m above ground)
      darkLobes.push(makeOrganicLobeGeo(1.62, 1.22, 0.65, 1.18, 1.25, 4.65, 0.65, 1.1));
      darkLobes.push(makeOrganicLobeGeo(1.60, 1.20, 0.65, 1.20, -1.25, 4.70, 0.45, 2.3));
      darkLobes.push(makeOrganicLobeGeo(1.58, 1.22, 0.64, 1.18, 0.05, 4.60, -1.20, 3.7));

      // Lush mid-crown
      midLobes.push(makeOrganicLobeGeo(1.75, 1.20, 0.82, 1.18, 0.05, 5.65, 0.05, 5.4));
      midLobes.push(makeOrganicLobeGeo(1.52, 1.16, 0.78, 1.12, 1.55, 5.40, 0.25, 6.2));
      midLobes.push(makeOrganicLobeGeo(1.50, 1.14, 0.80, 1.16, -1.48, 5.45, 0.35, 7.1));
      midLobes.push(makeOrganicLobeGeo(1.48, 1.16, 0.78, 1.12, 0.15, 5.50, -1.45, 8.3));

      // Sunlit upper crown puffs
      topLobes.push(makeOrganicLobeGeo(1.45, 1.16, 0.82, 1.14, 0.10, 6.80, 0.10, 10.7));
      topLobes.push(makeOrganicLobeGeo(1.22, 1.12, 0.78, 1.10, 1.05, 6.45, -0.45, 11.4));
      topLobes.push(makeOrganicLobeGeo(1.22, 1.12, 0.80, 1.12, -1.00, 6.55, 0.50, 12.8));
    } else if (variant === 1) {
      // Variant 1: Rounded Hong Kong Bauhinia / Acacia (洋紫荊/台灣相思)
      trunks.push(makeLimbGeo(0, -0.25, 0, -0.05, 1.0, 0.04, 0.31, 0.21, 6));
      trunks.push(makeLimbGeo(-0.05, 0.90, 0.04, -0.14, 3.15, 0.10, 0.21, 0.15, 6));
      trunks.push(makeLimbGeo(-0.12, 2.95, 0.08, 1.10, 4.80, 0.60, 0.11, 0.055, 5));
      trunks.push(makeLimbGeo(-0.12, 3.00, 0.08, -1.15, 4.95, -0.50, 0.11, 0.055, 5));
      trunks.push(makeLimbGeo(-0.12, 3.05, 0.08, 0.15, 4.85, -1.10, 0.10, 0.055, 5));

      darkLobes.push(makeOrganicLobeGeo(1.38, 1.16, 0.72, 1.14, 0.85, 4.70, 0.55, 21.3));
      darkLobes.push(makeOrganicLobeGeo(1.38, 1.14, 0.72, 1.16, -0.95, 4.80, -0.45, 22.7));

      midLobes.push(makeOrganicLobeGeo(1.52, 1.12, 0.88, 1.12, -0.05, 5.55, 0.05, 24.4));
      midLobes.push(makeOrganicLobeGeo(1.28, 1.10, 0.84, 1.08, 1.20, 5.30, 0.15, 25.1));
      midLobes.push(makeOrganicLobeGeo(1.26, 1.10, 0.86, 1.10, -1.10, 5.45, 0.30, 26.8));
      midLobes.push(makeOrganicLobeGeo(1.24, 1.12, 0.84, 1.08, -0.20, 5.40, -1.10, 27.5));

      topLobes.push(makeOrganicLobeGeo(1.30, 1.10, 0.88, 1.10, 0.10, 6.60, 0.05, 28.2));
      topLobes.push(makeOrganicLobeGeo(1.08, 1.08, 0.84, 1.06, -0.75, 6.25, -0.35, 29.6));
    } else {
      // Variant 2: Tall Boulevard Mahogany / Flame Tree (桃花心木/林蔭大道樹)
      trunks.push(makeLimbGeo(0, -0.25, 0, 0.02, 1.20, -0.02, 0.34, 0.23, 6));
      trunks.push(makeLimbGeo(0.02, 1.10, -0.02, 0.06, 3.85, 0.03, 0.23, 0.16, 6));
      trunks.push(makeLimbGeo(0.05, 3.60, 0.02, 1.00, 5.85, 0.50, 0.12, 0.06, 5));
      trunks.push(makeLimbGeo(0.05, 3.65, 0.02, -0.95, 6.00, 0.40, 0.12, 0.06, 5));
      trunks.push(makeLimbGeo(0.05, 3.70, 0.02, -0.20, 6.10, -1.00, 0.11, 0.06, 5));

      darkLobes.push(makeOrganicLobeGeo(1.38, 1.14, 0.78, 1.12, 0.85, 5.35, 0.45, 41.2));
      darkLobes.push(makeOrganicLobeGeo(1.38, 1.12, 0.78, 1.14, -0.85, 5.50, -0.35, 42.5));

      midLobes.push(makeOrganicLobeGeo(1.48, 1.08, 0.95, 1.08, 0.05, 6.65, 0.05, 44.1));
      midLobes.push(makeOrganicLobeGeo(1.28, 1.08, 0.90, 1.06, 1.05, 6.35, -0.20, 45.7));
      midLobes.push(makeOrganicLobeGeo(1.26, 1.06, 0.92, 1.08, -1.00, 6.50, 0.25, 46.3));
      midLobes.push(makeOrganicLobeGeo(1.24, 1.08, 0.90, 1.06, 0.0, 6.45, -0.90, 47.9));

      topLobes.push(makeOrganicLobeGeo(1.32, 1.04, 0.98, 1.04, 0.05, 8.15, 0.05, 48.6));
      topLobes.push(makeOrganicLobeGeo(1.08, 1.06, 0.92, 1.06, 0.55, 7.60, 0.35, 49.4));
    }

    return {
      trunk: mergeSimpleGeos(trunks),
      dark: mergeSimpleGeos(darkLobes),
      mid: mergeSimpleGeos(midLobes),
      top: mergeSimpleGeos(topLobes)
    };
  }

  function buildHkStreetTrees(trees, parentGroup) {
    if (!Array.isArray(trees) || trees.length === 0) return;

    const byVar = [[], [], []];
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const v = (t[4] | 0) % 3;
      byVar[v < 0 ? 0 : v].push(t);
    }

    const barkTex = createBarkTexture();
    const leafTex = createFoliageTexture();

    // Realistic HK subtropical foliage palette (natural sunlit olive-emerald, never neon)
    const barkMat = new THREE.MeshLambertMaterial({ map: barkTex, color: 0xddd4ca });
    const darkMat = new THREE.MeshLambertMaterial({ map: leafTex, color: 0x2e4d28 });
    const midMat = new THREE.MeshLambertMaterial({ map: leafTex, color: 0x477136 });
    const topMat = new THREE.MeshLambertMaterial({ map: leafTex, color: 0x658f46 });

    const treeGroup = new THREE.Group();
    treeGroup.name = 'Open3DhkStreetTrees';

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    for (let v = 0; v < 3; v++) {
      const list = byVar[v];
      if (list.length === 0) continue;
      const arch = buildTreeArchetype(v);

      const imTrunk = new THREE.InstancedMesh(arch.trunk, barkMat, list.length);
      const imDark = new THREE.InstancedMesh(arch.dark, darkMat, list.length);
      const imMid = new THREE.InstancedMesh(arch.mid, midMat, list.length);
      const imTop = new THREE.InstancedMesh(arch.top, topMat, list.length);

      for (let i = 0; i < list.length; i++) {
        const [x, y, z, sc] = list[i];
        // Deterministic natural yaw, subtle lean & slight width/height proportion jitter
        const h1 = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(x * 39.346 + z * 11.135) * 24634.6345) % 1;
        const h3 = Math.abs(Math.sin(x * 73.156 + z * 52.235) * 19471.2134) % 1;

        dummy.position.set(x, y, z);
        dummy.rotation.set((h2 - 0.5) * 0.06, h1 * Math.PI * 2, (h3 - 0.5) * 0.06);
        const sxz = sc * (0.92 + h2 * 0.16);
        const sy = sc * (0.92 + h3 * 0.16);
        dummy.scale.set(sxz, sy, sxz);
        dummy.updateMatrix();

        imTrunk.setMatrixAt(i, dummy.matrix);
        imDark.setMatrixAt(i, dummy.matrix);
        imMid.setMatrixAt(i, dummy.matrix);
        imTop.setMatrixAt(i, dummy.matrix);

        // Subtle organic per-tree foliage hue/brightness variation (olive <-> deep jade)
        const shade = 0.88 + h3 * 0.24;
        const warm = (h2 - 0.5) * 0.10;
        col.setRGB(
          Math.min(1.15, Math.max(0.78, shade + warm)),
          Math.min(1.15, Math.max(0.82, shade + 0.02)),
          Math.min(1.10, Math.max(0.76, shade - warm * 0.7))
        );
        imDark.setColorAt(i, col);
        imMid.setColorAt(i, col);
        imTop.setColorAt(i, col);
      }

      [imTrunk, imDark, imMid, imTop].forEach((im) => {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = false;
        im.receiveShadow = false;
        im.frustumCulled = false; // world-wide instanced trees across Sha Tin
        im.matrixAutoUpdate = false;
        im.updateMatrix();
        treeGroup.add(im);
      });
    }

    treeGroup.updateMatrixWorld(true);
    parentGroup.add(treeGroup);
  }

  function attach(roadGroup, renderer, onStatus) {
    if (!hasBundledWorld() || typeof THREE === 'undefined' || typeof THREE.GLTFLoader !== 'function') {
      return false;
    }
    if (onStatus) {
      cache.listeners = [onStatus];
      if (cache.statusText) onStatus(cache.statusText);
    }

    if (!cache.worldGroup) {
      cache.worldGroup = new THREE.Group();
      cache.worldGroup.name = 'Open3DhkV22World';
    }
    if (cache.worldGroup.parent !== roadGroup) {
      roadGroup.add(cache.worldGroup);
    }
    if (cache.loaded || cache.loading) {
      return true;
    }

    cache.loading = true;
    const meta = window.OPEN3DHK_V22_WORLD;
    const maxAniso = (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy)
      ? renderer.capabilities.getMaxAnisotropy()
      : 8;

    (async () => {
      try {
        const loader = new THREE.GLTFLoader();
        const terrainItems = (meta.terrainChunks || []).map((c) => ({ file: c.file, kind: 'terrain' }));
        const infraItems = (meta.infraChunks || []).map((c) => ({ file: c.file, kind: 'infra' }));
        const bldgItems = (meta.buildingChunks || []).map((c) => ({ file: c.file, kind: 'building' }));
        const total = terrainItems.length + infraItems.length + bldgItems.length;
        let done = 0;

        emitStatus(` · Open3Dhk 載入中 0/${total}...`);

        const runOne = async (item) => {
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
                    cache.worldGroup.add(gltf.scene);
                  }
                  resolve();
                },
                (err) => reject(err)
              );
            });
          } catch (err) {
            console.warn('[Open3Dhk v2.2] Failed loading chunk', item.file, err);
          }
          done += 1;
          if (done < total) {
            emitStatus(` · Open3Dhk 全實景載入 ${done}/${total}...`);
          }
        };

        // Load terrain ground first, then build realistic 3D HK street trees, then infra + buildings
        for (let i = 0; i < terrainItems.length; i += 3) {
          await Promise.all(terrainItems.slice(i, i + 3).map(runOne));
        }
        if (Array.isArray(meta.trees) && meta.trees.length > 0) {
          buildHkStreetTrees(meta.trees, cache.worldGroup);
        }
        const others = infraItems.concat(bldgItems);
        for (let i = 0; i < others.length; i += 3) {
          await Promise.all(others.slice(i, i + 3).map(runOne));
        }

        cache.loaded = true;
        cache.loading = false;
        const st = meta.stats || {};
        const nTrees = (meta.trees || []).length || st.streetTrees || 0;
        const treeTag = nTrees > 0 ? `/${nTrees}實景樹` : '';
        emitStatus(` · Open3Dhk 全實景 ✓ (${st.terrainPatches || 0}地形/${st.infraStructures || 0}橋/${st.buildingTiles || 0}實景大廈${treeTag})`);
      } catch (err) {
        console.error('[Open3Dhk v2.2] Load error:', err);
        cache.loading = false;
        emitStatus(' · Open3Dhk 載入失敗');
      }
    })();

    return true;
  }

  window.Open3DhkV22Loader = {
    hasBundledWorld,
    attach,
    getStatusText: () => cache.statusText
  };
})();
