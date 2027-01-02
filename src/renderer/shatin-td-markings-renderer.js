// Official HKSAR Transport Department dTAD (2nd Gen) Road Markings Renderer
// Renders surveyed Sha Tin HKSM exam-route turn arrows, Give-Way triangles, SLOW/慢駛,
// LOOK LEFT/RIGHT, Yellow Box Junctions (clipped lattice), Transverse Yellow Bars & Crossings.
// Data attribution: Transport Department, HKSAR Government (DATA.GOV.HK / CSDI, EPSG:2326).
(function () {
  'use strict';

  const symbolMatCache = {};

  // Subtle asphalt micro-wear so thermoplastic paint feels bonded onto the tarmac
  function applyMicroWear(ctx, w, h, seedInit) {
    let seed = seedInit || 13371;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    const n = Math.floor((w * h) / 260);
    for (let i = 0; i < n; i++) {
      const px = rand() * w;
      const py = rand() * h;
      ctx.fillRect(px, py, 1.6, 1.6);
    }
    ctx.restore();
  }

  function getSymbolMaterial(kind, renderer) {
    if (symbolMatCache[kind]) return symbolMatCache[kind];

    const c = document.createElement('canvas');
    const isLook = (kind === 'LOOK_L' || kind === 'LOOK_R');
    const isSlow = (kind === 'SLOW');
    c.width = isLook ? 512 : (isSlow ? 384 : 256);
    c.height = isLook ? 256 : 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);

    const paintWhite = '#f4f7fa';
    ctx.fillStyle = paintWhite;
    ctx.strokeStyle = paintWhite;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    // Authentic HK TPDM Vol 3 elongated thermoplastic straight arrow (tip toward top y=0 = forward)
    const drawStraight = (cx, stemW) => {
      const hw = (stemW || 38) / 2;
      // Slightly tapered HK stem
      ctx.beginPath();
      ctx.moveTo(cx - hw * 0.88, 152);
      ctx.lineTo(cx + hw * 0.88, 152);
      ctx.lineTo(cx + hw, 490);
      ctx.lineTo(cx - hw, 490);
      ctx.closePath();
      ctx.fill();
      // Long pointed HK TPDM arrowhead
      ctx.beginPath();
      ctx.moveTo(cx, 18);
      ctx.lineTo(cx - 66, 178);
      ctx.lineTo(cx - hw * 0.82, 164);
      ctx.lineTo(cx + hw * 0.82, 164);
      ctx.lineTo(cx + 66, 178);
      ctx.closePath();
      ctx.fill();
    };

    // Authentic HK TPDM sweeping turn branch (dir: -1 = left, +1 = right)
    const drawTurn = (cx, dir, hasStem) => {
      const hw = 19;
      if (hasStem) {
        ctx.fillRect(cx - hw, 240, hw * 2, 250);
      }
      ctx.beginPath();
      ctx.lineWidth = 36;
      ctx.moveTo(cx, 286);
      ctx.quadraticCurveTo(cx, 168, cx + dir * 58, 168);
      ctx.stroke();

      const tipX = cx + dir * 112;
      ctx.beginPath();
      ctx.moveTo(tipX, 168);
      ctx.lineTo(tipX - dir * 64, 112);
      ctx.lineTo(tipX - dir * 50, 168);
      ctx.lineTo(tipX - dir * 64, 224);
      ctx.closePath();
      ctx.fill();
    };

    // Sweeping lane-merge / deflection arrow (TPDM 1118 / 1119)
    const drawDeflect = (dir) => {
      const startX = 128 - dir * 42;
      const tipX = 128 + dir * 48;
      ctx.beginPath();
      ctx.lineWidth = 30;
      ctx.moveTo(startX, 476);
      ctx.quadraticCurveTo(startX + dir * 6, 260, tipX - dir * 16, 134);
      ctx.stroke();
      ctx.save();
      ctx.translate(tipX, 62);
      ctx.rotate(dir * 0.44);
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(-46, 86);
      ctx.lineTo(0, 68);
      ctx.lineTo(46, 86);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    if (kind === 'S') {
      drawStraight(128, 34);
    } else if (kind === 'L') {
      drawTurn(156, -1, true);
    } else if (kind === 'R') {
      drawTurn(100, 1, true);
    } else if (kind === 'SL') {
      drawStraight(156, 30);
      drawTurn(156, -1, false);
    } else if (kind === 'SR') {
      drawStraight(100, 30);
      drawTurn(100, 1, false);
    } else if (kind === 'LR') {
      drawTurn(128, -1, true);
      drawTurn(128, 1, false);
    } else if (kind === 'SLR') {
      drawStraight(128, 28);
      drawTurn(128, -1, false);
      drawTurn(128, 1, false);
    } else if (kind === 'ML') {
      drawDeflect(-1);
    } else if (kind === 'MR') {
      drawDeflect(1);
    } else if (kind === 'GW') {
      // Official HK TPDM 1115 Give Way hollow inverted white triangle
      // Flat base at top (toward Give Way line), pointed tip at bottom (facing approaching driver)
      ctx.beginPath();
      ctx.moveTo(22, 26);
      ctx.lineTo(234, 26);
      ctx.lineTo(128, 488);
      ctx.closePath();
      ctx.moveTo(64, 72);
      ctx.lineTo(128, 370);
      ctx.lineTo(192, 72);
      ctx.closePath();
      ctx.fill('evenodd');
    } else if (kind === 'SLOW') {
      // Official HK TPDM 1141 bilingual road marking: 慢駛 (top) + SLOW (bottom), vertically elongated
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.translate(192, 146);
      ctx.scale(1.0, 1.48);
      ctx.font = '900 132px "Microsoft JhengHei", "Noto Sans TC", "PingFang HK", sans-serif';
      ctx.fillText('慢駛', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(192, 374);
      ctx.scale(0.84, 1.68);
      ctx.font = '900 116px "Arial Narrow", "Helvetica Condensed", Arial, sans-serif';
      ctx.fillText('SLOW', 0, 0);
      ctx.restore();
    } else if (kind === 'LOOK_L' || kind === 'LOOK_R') {
      // Official HK TPDM 1136 (望左 LOOK LEFT) / 1135 (望右 LOOK RIGHT) kerbside pedestrian warning
      // Wide landscape layout parallel to kerb: text reads upright from kerb/island looking across carriageway
      const isLeft = (kind === 'LOOK_L');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 72px "Microsoft JhengHei", "Noto Sans TC", "PingFang HK", Arial, sans-serif';
      ctx.fillText(isLeft ? '望左' : '望右', 256, 56);
      ctx.save();
      ctx.translate(256, 134);
      ctx.scale(0.92, 1.05);
      ctx.font = '900 62px Arial, sans-serif';
      ctx.fillText(isLeft ? 'LOOK LEFT' : 'LOOK RIGHT', 0, 0);
      ctx.restore();
      // Crisp horizontal pointing arrow below text (left = -1, right = +1)
      const dir = isLeft ? -1 : 1;
      ctx.fillRect(256 - 118, 198, 236, 18);
      ctx.beginPath();
      ctx.moveTo(256 + dir * 168, 207);
      ctx.lineTo(256 + dir * 102, 178);
      ctx.lineTo(256 + dir * 102, 236);
      ctx.closePath();
      ctx.fill();
    } else {
      drawStraight(128, 32);
    }

    applyMicroWear(ctx, c.width, c.height, kind.charCodeAt(0) * 997 + c.width);

    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (renderer && renderer.capabilities) {
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    tex.needsUpdate = true;

    symbolMatCache[kind] = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
    return symbolMatCache[kind];
  }

  // Exact 2D line-vs-polygon clipping for diagonal yellow box lattice bars
  function clipLineToPolygon(px, pz, dx, dz, ring) {
    const hits = [];
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % n];
      const ex = b[0] - a[0];
      const ez = b[1] - a[1];
      const denom = dx * ez - dz * ex;
      if (Math.abs(denom) < 1e-8) continue;
      const rx = a[0] - px;
      const rz = a[1] - pz;
      const t = (rx * ez - rz * ex) / denom;
      const u = (rx * dz - rz * dx) / denom;
      if (u >= -1e-6 && u <= 1 + 1e-6) {
        hits.push(t);
      }
    }
    if (hits.length < 2) return [];
    hits.sort((a, b) => a - b);
    // Deduplicate near-identical vertex hits
    const uniq = [hits[0]];
    for (let i = 1; i < hits.length; i++) {
      if (hits[i] - uniq[uniq.length - 1] > 0.05) uniq.push(hits[i]);
    }
    const segs = [];
    for (let i = 0; i + 1 < uniq.length; i += 2) {
      const t0 = uniq[i];
      const t1 = uniq[i + 1];
      if (t1 - t0 > 0.25) {
        segs.push([
          px + dx * t0, pz + dz * t0,
          px + dx * t1, pz + dz * t1
        ]);
      }
    }
    return segs;
  }

  function pushStripQuad(posArr, x0, z0, x1, z1, halfW, y) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const l = Math.hypot(dx, dz);
    if (l < 0.05) return;
    const nx = (-dz / l) * halfW;
    const nz = (dx / l) * halfW;
    // Two triangles facing +Y
    const ax = x0 - nx, az = z0 - nz;
    const bx = x0 + nx, bz = z0 + nz;
    const cx = x1 + nx, cz = z1 + nz;
    const ex = x1 - nx, ez = z1 - nz;
    posArr.push(
      ax, y, az,  ex, y, ez,  bx, y, bz,
      bx, y, bz,  ex, y, ez,  cx, y, cz
    );
  }

  function pushPolyFan(posArr, ring, y) {
    if (!ring || ring.length < 3) return;
    const p0 = ring[0];
    for (let i = 1; i < ring.length - 1; i++) {
      const p1 = ring[i];
      const p2 = ring[i + 1];
      // Ensure +Y upward normal
      const cross = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
      if (cross < 0) {
        posArr.push(p0[0], y, p0[1], p1[0], y, p1[1], p2[0], y, p2[1]);
      } else {
        posArr.push(p0[0], y, p0[1], p2[0], y, p2[1], p1[0], y, p1[1]);
      }
    }
  }

  // Known hand-crafted Street-View yellow crossing locations in simulator.js (avoid double-striping)
  const MANUAL_CROSSING_CENTERS = [
    [-245.5, -36.5],
    [-205.0, -76.5],
    [-198.0, -83.5],
    [-778.0, -640.0],
    [-688.0, 290.0]
  ];
  function isNearManualCrossing(x, z) {
    for (let i = 0; i < MANUAL_CROSSING_CENTERS.length; i++) {
      if (Math.hypot(x - MANUAL_CROSSING_CENTERS[i][0], z - MANUAL_CROSSING_CENTERS[i][1]) < 9.5) {
        return true;
      }
    }
    return false;
  }

  function pushTwinStripQuad(posArr, x0, z0, x1, z1, sepHalf, lineHalfW, y) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const l = Math.hypot(dx, dz);
    if (l < 0.05) return;
    const nx = -dz / l;
    const nz = dx / l;
    pushStripQuad(posArr, x0 - nx * sepHalf, z0 - nz * sepHalf, x1 - nx * sepHalf, z1 - nz * sepHalf, lineHalfW, y);
    pushStripQuad(posArr, x0 + nx * sepHalf, z0 + nz * sepHalf, x1 + nx * sepHalf, z1 + nz * sepHalf, lineHalfW, y);
  }

  // Seamless mitered ribbon along a polyline (eliminates facet gaps and notches on tight curves)
  function pushContinuousStrip(posArr, pts, halfW, y, lateralOffset) {
    const n = pts.length;
    if (n < 2) return;
    const off = lateralOffset || 0;
    const leftPts = new Array(n);
    const rightPts = new Array(n);
    for (let i = 0; i < n; i++) {
      let nx = 0, nz = 0;
      if (i > 0) {
        const dx = pts[i][0] - pts[i - 1][0];
        const dz = pts[i][1] - pts[i - 1][1];
        const l = Math.hypot(dx, dz);
        if (l > 1e-4) { nx += -dz / l; nz += dx / l; }
      }
      if (i < n - 1) {
        const dx = pts[i + 1][0] - pts[i][0];
        const dz = pts[i + 1][1] - pts[i][1];
        const l = Math.hypot(dx, dz);
        if (l > 1e-4) { nx += -dz / l; nz += dx / l; }
      }
      const nl = Math.hypot(nx, nz);
      if (nl < 1e-4) {
        nx = 0; nz = 1;
      } else {
        // Gentle miter compensation clamped to 1.25x so tight bends keep constant paint thickness
        const scale = (i > 0 && i < n - 1) ? Math.min(1.25, 2.0 / Math.max(0.8, nl * nl * 0.5 + 1.0)) : 1.0;
        nx = (nx / nl) * scale;
        nz = (nz / nl) * scale;
      }
      const cx = pts[i][0] + nx * off;
      const cz = pts[i][1] + nz * off;
      leftPts[i] = [cx - nx * halfW, cz - nz * halfW];
      rightPts[i] = [cx + nx * halfW, cz + nz * halfW];
    }
    for (let i = 0; i < n - 1; i++) {
      const al = leftPts[i], ar = rightPts[i];
      const bl = leftPts[i + 1], br = rightPts[i + 1];
      posArr.push(
        al[0], y, al[1],  bl[0], y, bl[1],  ar[0], y, ar[1],
        ar[0], y, ar[1],  bl[0], y, bl[1],  br[0], y, br[1]
      );
    }
  }

  function pushContinuousTwinStrip(posArr, pts, sepHalf, lineHalfW, y) {
    pushContinuousStrip(posArr, pts, lineHalfW, y, -sepHalf);
    pushContinuousStrip(posArr, pts, lineHalfW, y, sepHalf);
  }

  // Spatial grid over all actual rendered road-side kerb polylines for continuous kerb-hugging snapping
  function buildKerbFinder(kerbPolylines) {
    if (!kerbPolylines || kerbPolylines.length === 0) return null;
    const cell = 16.0;
    const grid = new Map();
    for (let pi = 0; pi < kerbPolylines.length; pi++) {
      const poly = kerbPolylines[pi];
      if (!poly || poly.length < 2) continue;
      for (let i = 0; i < poly.length - 1; i++) {
        const a = poly[i];
        const b = poly[i + 1];
        const ax = Array.isArray(a) ? a[0] : a.x;
        const az = Array.isArray(a) ? a[1] : a.z;
        const bx = Array.isArray(b) ? b[0] : b.x;
        const bz = Array.isArray(b) ? b[1] : b.z;
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.08) continue;
        const seg = [ax, az, dx, dz, len * len, dx / len, dz / len];
        const gx0 = Math.floor(Math.min(ax, bx) / cell);
        const gx1 = Math.floor(Math.max(ax, bx) / cell);
        const gz0 = Math.floor(Math.min(az, bz) / cell);
        const gz1 = Math.floor(Math.max(az, bz) / cell);
        for (let gx = gx0; gx <= gx1; gx++) {
          for (let gz = gz0; gz <= gz1; gz++) {
            const key = gx + ',' + gz;
            let bucket = grid.get(key);
            if (!bucket) { bucket = []; grid.set(key, bucket); }
            bucket.push(seg);
          }
        }
      }
    }
    const nearest = (x, z, maxDist) => {
      const gx = Math.floor(x / cell);
      const gz = Math.floor(z / cell);
      let bestD2 = maxDist * maxDist;
      let best = null;
      for (let ix = gx - 1; ix <= gx + 1; ix++) {
        for (let iz = gz - 1; iz <= gz + 1; iz++) {
          const bucket = grid.get(ix + ',' + iz);
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const s = bucket[k];
            let t = ((x - s[0]) * s[2] + (z - s[1]) * s[3]) / s[4];
            if (t < 0) t = 0;
            else if (t > 1) t = 1;
            const qx = s[0] + s[2] * t;
            const qz = s[1] + s[3] * t;
            const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
            if (d2 < bestD2) {
              bestD2 = d2;
              best = { qx, qz, dist: Math.sqrt(d2), ux: s[5], uz: s[6] };
            }
          }
        }
      }
      return best;
    };
    return { nearest };
  }

  function buildAsphaltClassifier(samples, isInsideRoundabout, isInsideCutout) {
    if (!samples || samples.length === 0) return null;
    const cell = 24.0;
    const grid = new Map();
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const gx = Math.floor(s.x / cell);
      const gz = Math.floor(s.z / cell);
      const k = gx + ',' + gz;
      let arr = grid.get(k);
      if (!arr) { arr = []; grid.set(k, arr); }
      arr.push({ s, idx: i });
    }

    // Two-way split offset helper (matches simulator.js getYuenHongLaneSplit / fwdLanes ratio)
    const getTwoWaySplitLat = (s) => {
      const l = (s.laneLeft !== undefined) ? s.laneLeft : s.csdiLeft;
      const r = (s.laneRight !== undefined) ? s.laneRight : s.csdiRight;
      if ((s.nm || '').includes('源康街') && (s.fwdLanes || 0) === 3 && (s.oppLanes || 0) === 2) {
        const w = Math.max(2.8, r - l);
        const islandW = Math.min(1.40, Math.max(0.60, w - 15.6));
        const fwdSpan = Math.max(8.7, (w - islandW) * (3 / 5));
        return l + fwdSpan + islandW * 0.5;
      }
      const fwd = s.fwdLanes || 1;
      const tot = Math.max(2, s.nLanes || (fwd + (s.oppLanes || 1)));
      return l + (r - l) * (fwd / tot);
    };

    // Classify a point against THIS route's exact rendered asphalt.
    const classify = (x, z, dx, dz, mode) => {
      // mode: 'arrow' | 'white' | 'yellow' | 'look'
      const gx = Math.floor(x / cell);
      const gz = Math.floor(z / cell);
      const hasDir = (dx !== null && dz !== null);

      let bestFwd = null;
      let bestOpp = null;
      let bestFwdDist = Infinity;
      let bestOppDist = Infinity;

      for (let ix = gx - 1; ix <= gx + 1; ix++) {
        for (let iz = gz - 1; iz <= gz + 1; iz++) {
          const bucket = grid.get(ix + ',' + iz);
          if (!bucket) continue;
          for (let bi = 0; bi < bucket.length; bi++) {
            const entry = bucket[bi];
            const s = entry.s;
            const vx = x - s.x;
            const vz = z - s.z;
            const along = vx * s.tx + vz * s.tz;
            if (Math.abs(along) > 5.5) continue;
            const lat = vx * s.rx + vz * s.rz;

            // 1. Check forward carriageway [csdiLeft, csdiRight]
            const cL = (s.csdiLeft !== undefined) ? s.csdiLeft : -s.halfW;
            const cR = (s.csdiRight !== undefined) ? s.csdiRight : s.halfW;
            const padL = mode === 'yellow' ? 0.65 : (mode === 'look' ? 1.45 : (mode === 'white' ? 0.02 : -0.10));
            const padR = padL;
            if (lat >= cL - padL && lat <= cR + padR) {
              if (mode === 'yellow') {
                const distL = Math.abs(lat - cL);
                const distR = Math.abs(lat - cR);
                const nearLeft = distL <= distR;
                const dEdge = nearLeft ? distL : distR;
                // Yellow kerbside no-stopping lines MUST belong to an actual kerbside (within 1.20 m of edge;
                // skip open un-kerbed junction mouths so lines never float in mid-intersection!)
                if (dEdge > 1.20) continue;
                if (s.inJunctionBox && !(nearLeft ? s.csdiHitL : s.csdiHitR)) continue;
                if (hasDir && Math.abs(dx * s.tx + dz * s.tz) < 0.35 && dEdge > 0.65) continue;
              }
              let dirOk = true;
              if (mode === 'arrow' && hasDir) {
                const dot = dx * s.tx + dz * s.tz;
                if ((s.oppLanes || 0) > 0) {
                  const split = getTwoWaySplitLat(s);
                  if (lat < split - 0.55) dirOk = (dot >= 0.42);
                  else if (lat > split + 0.55) dirOk = (dot <= -0.42);
                  else dirOk = (Math.abs(dot) >= 0.42);
                } else {
                  dirOk = (dot >= 0.42);
                }
              }
              const d2 = along * along + Math.max(0, cL - lat, lat - cR) * 20;
              if (dirOk && d2 < bestFwdDist) {
                bestFwdDist = d2;
                bestFwd = { zone: 'fwd', s, idx: entry.idx, along, lat, cL, cR };
              }
            }

            // 2. Check rendered opposite carriageway [oppAsphL, oppAsphR] (if drawn by simulator.js)
            if (s.oppAsphL !== null && s.oppAsphL !== undefined && s.oppAsphR !== null && s.oppAsphR !== undefined) {
              const oL = s.oppAsphL;
              const oR = s.oppAsphR;
              const oPad = mode === 'yellow' ? 0.65 : (mode === 'look' ? 1.45 : (mode === 'white' ? 0.02 : -0.10));
              if (lat >= oL - oPad && lat <= oR + oPad) {
                if (mode === 'yellow') {
                  const dEdgeOpp = Math.min(Math.abs(lat - oL), Math.abs(lat - oR));
                  if (dEdgeOpp > 1.20) continue;
                  if (s.inJunctionBox) continue;
                  if (hasDir && Math.abs(dx * s.tx + dz * s.tz) < 0.35 && dEdgeOpp > 0.65) continue;
                }
                let dirOk = true;
                if (mode === 'arrow' && hasDir) {
                  const dotOpp = dx * (-s.tx) + dz * (-s.tz);
                  dirOk = (dotOpp >= 0.42);
                }
                const d2 = along * along + Math.max(0, oL - lat, lat - oR) * 20;
                if (dirOk && d2 < bestOppDist) {
                  bestOppDist = d2;
                  bestOpp = { zone: 'opp', s, idx: entry.idx, along, lat, cL: oL, cR: oR };
                }
              }
            }
          }
        }
      }

      if (bestFwd) return bestFwd;
      if (bestOpp) return bestOpp;

      // 3. Roundabout apron fallback (roundabout curves have wide circular asphalt; yellow lines never go on roundabout)
      if (mode !== 'yellow' && typeof isInsideRoundabout === 'function' && isInsideRoundabout(x, z, 2.2)) {
        return { zone: 'rb', s: null, idx: -1, along: 0, lat: 0, cL: -10, cR: 10 };
      }
      // 4. Open crossroads apron (white junction guide lines only, not yellow lines or stray side arrows)
      if (mode === 'white' && typeof isInsideCutout === 'function' && isInsideCutout(x, z, 1.5)) {
        return { zone: 'jct', s: null, idx: -1, along: 0, lat: 0, cL: -10, cR: 10 };
      }
      return null;
    };

    // Smoothly interpolate kerb edge & road frame between adjacent samples (eliminates discrete sample jumps)
    const interpEdge = (x, z, hit, isLeft) => {
      const s0 = hit.s;
      const i0 = hit.idx;
      let s1 = s0;
      let t = 0;
      if (i0 >= 0 && samples.length >= 2) {
        const i1 = hit.along >= 0 ? Math.min(samples.length - 1, i0 + 1) : Math.max(0, i0 - 1);
        const cand = samples[i1];
        if (cand && cand !== s0 && (cand.nm || '') === (s0.nm || '')) {
          const segLen = Math.hypot(cand.x - s0.x, cand.z - s0.z);
          if (segLen > 0.25 && segLen < 12.0) {
            const rawT = ((x - s0.x) * (cand.x - s0.x) + (z - s0.z) * (cand.z - s0.z)) / (segLen * segLen);
            if (rawT > 0 && rawT < 1) {
              s1 = cand;
              t = rawT;
            }
          }
        }
      }
      const cx = s0.x + (s1.x - s0.x) * t;
      const cz = s0.z + (s1.z - s0.z) * t;
      let rx = s0.rx + (s1.rx - s0.rx) * t;
      let rz = s0.rz + (s1.rz - s0.rz) * t;
      const rl = Math.hypot(rx, rz) || 1.0;
      rx /= rl; rz /= rl;
      const lat = (x - cx) * rx + (z - cz) * rz;
      const edge0 = (hit.zone === 'opp')
        ? (isLeft ? (s0.oppAsphL ?? hit.cL) : (s0.oppAsphR ?? hit.cR))
        : (isLeft ? (s0.csdiLeft ?? -s0.halfW) : (s0.csdiRight ?? s0.halfW));
      const edge1 = (hit.zone === 'opp')
        ? (isLeft ? (s1.oppAsphL ?? edge0) : (s1.oppAsphR ?? edge0))
        : (isLeft ? (s1.csdiLeft ?? -s1.halfW) : (s1.csdiRight ?? s1.halfW));
      const edge = (Math.abs(edge1 - edge0) < 3.5) ? (edge0 + (edge1 - edge0) * t) : edge0;
      return { lat, edge, rx, rz };
    };

    return { classify, interpEdge };
  }

  // Subdivide a polyline so no segment exceeds maxStep meters, then clip to contiguous runs on asphalt.
  // For official TD yellow kerbside lines (DTAD_RST_ZONE_LINE, drafted cartographically ~0.55m inward on 1:1000 drawings),
  // continuously hug the actual rendered HK kerbstone polylines (TPDM Vol 3 RM1040/RM1041: ~0.13-0.19m clear of granite kerb)
  // and smooth curves so bends render as silky-smooth arcs with zero staircase steps.
  function clipPolylineToAsphalt(pts, classifier, mode, style, kerbFinder) {
    if (!pts || pts.length < 2) return [];
    if (!classifier) return [pts];
    const maxStep = (mode === 'yellow') ? 0.85 : 2.6;
    const dense = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz);
      if (l < 0.04) continue;
      const n = Math.max(1, Math.ceil(l / maxStep));
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        dense.push([a[0] + dx * t, a[1] + dz * t]);
      }
    }
    const runs = [];
    let cur = [];
    let curZone = null;
    let curSide = null;
    const isDouble = (style === 'Y2');
    const kerbClear = isDouble ? 0.27 : 0.21; // Measured from kerb centerline (granite inner face at 0.08m)
    const minClear = isDouble ? 0.22 : 0.16;

    for (let i = 0; i < dense.length; i++) {
      const p = dense[i];
      let sdx = null, sdz = null;
      if (mode === 'yellow' && dense.length >= 2) {
        const pPrev = dense[Math.max(0, i - 1)];
        const pNext = dense[Math.min(dense.length - 1, i + 1)];
        const tx = pNext[0] - pPrev[0], tz = pNext[1] - pPrev[1];
        const tl = Math.hypot(tx, tz);
        if (tl > 0.05) { sdx = tx / tl; sdz = tz / tl; }
      }
      const hit = classifier.classify(p[0], p[1], sdx, sdz, mode);
      if (hit) {
        let px = p[0], pz = p[1];
        let sideTag = null;
        if (mode === 'yellow' && hit.s) {
          const distL = Math.abs(hit.lat - hit.cL);
          const distR = Math.abs(hit.lat - hit.cR);
          const isLeft = distL <= distR;
          sideTag = isLeft ? 'L' : 'R';
          const inwardX = isLeft ? hit.s.rx : -hit.s.rx;
          const inwardZ = isLeft ? hit.s.rz : -hit.s.rz;

          let snappedToKerb = false;
          if (kerbFinder) {
            const q = kerbFinder.nearest(p[0], p[1], 1.45);
            if (q) {
              let nx, nz;
              if (q.dist >= 0.04) {
                nx = (p[0] - q.qx) / q.dist;
                nz = (p[1] - q.qz) / q.dist;
              } else {
                // Right on kerb centerline: project asphalt inward normal perpendicular to kerb tangent
                const dotT = inwardX * q.ux + inwardZ * q.uz;
                nx = inwardX - q.ux * dotT;
                nz = inwardZ - q.uz * dotT;
                const nl = Math.hypot(nx, nz) || 1.0;
                nx /= nl; nz /= nl;
              }
              // Accept kerb snap when normal faces the asphalt side (allows full 90°+ left/right corner turns)
              if (nx * inwardX + nz * inwardZ > -0.35) {
                px = q.qx + nx * kerbClear;
                pz = q.qz + nz * kerbClear;
                snappedToKerb = true;
              }
            }
          }

          if (!snappedToKerb) {
            // Smooth continuous sample-interpolated fallback (zero discrete sample-boundary steps)
            const ie = classifier.interpEdge(p[0], p[1], hit, isLeft);
            const hasRealKerb = (hit.zone === 'opp') ? true : (isLeft ? !!hit.s.csdiHitL : !!hit.s.csdiHitR);
            const edgeOff = hasRealKerb ? (isDouble ? 0.36 : 0.30) : (isDouble ? 0.25 : 0.19);
            const targetLat = isLeft ? (ie.edge + edgeOff) : (ie.edge - edgeOff);
            const alignDot = (sdx !== null) ? Math.abs(sdx * hit.s.tx + sdz * hit.s.tz) : 1.0;
            const blend = Math.min(1.0, Math.max(0.0, (alignDot - 0.30) / 0.45));
            const shift = (targetLat - ie.lat) * blend;
            px += ie.rx * shift;
            pz += ie.rz * shift;
          }
        }
        const jumpTooBig = (cur.length > 0 && Math.hypot(px - cur[cur.length - 1][0], pz - cur[cur.length - 1][1]) > 3.2);
        const sideSwitched = (mode === 'yellow' && curSide !== null && sideTag !== null && sideTag !== curSide);
        if (cur.length > 0 && (jumpTooBig || sideSwitched || (curZone !== null && hit.zone !== curZone && hit.zone !== 'rb' && curZone !== 'rb'))) {
          if (cur.length >= 2) runs.push({ pts: cur, zone: curZone });
          cur = [[px, pz]];
          curZone = hit.zone;
          curSide = sideTag;
        } else {
          cur.push([px, pz]);
          if (curZone === null) curZone = hit.zone;
          if (curSide === null) curSide = sideTag;
        }
      } else {
        if (cur.length >= 2) runs.push({ pts: cur, zone: curZone });
        cur = [];
        curZone = null;
        curSide = null;
      }
    }
    if (cur.length >= 2) runs.push({ pts: cur, zone: curZone });

    // Smooth yellow runs with 3 endpoint-preserving Laplacian passes & re-enforce kerb clearance so bends are pure curves
    if (mode === 'yellow') {
      for (let ri = 0; ri < runs.length; ri++) {
        const rp = runs[ri].pts;
        if (rp.length < 4) continue;
        for (let pass = 0; pass < 3; pass++) {
          const next = rp.map((pt) => [pt[0], pt[1]]);
          for (let k = 1; k < rp.length - 1; k++) {
            next[k][0] = rp[k - 1][0] * 0.22 + rp[k][0] * 0.56 + rp[k + 1][0] * 0.22;
            next[k][1] = rp[k - 1][1] * 0.22 + rp[k][1] * 0.56 + rp[k + 1][1] * 0.22;
          }
          for (let k = 1; k < rp.length - 1; k++) {
            rp[k][0] = next[k][0];
            rp[k][1] = next[k][1];
          }
        }
        if (kerbFinder) {
          for (let k = 1; k < rp.length - 1; k++) {
            const q = kerbFinder.nearest(rp[k][0], rp[k][1], minClear);
            if (q && q.dist > 0.01 && q.dist < minClear) {
              const sc = minClear / q.dist;
              rp[k][0] = q.qx + (rp[k][0] - q.qx) * sc;
              rp[k][1] = q.qz + (rp[k][1] - q.qz) * sc;
            }
          }
        }
      }
    }
    return runs;
  }

  function pushDashedPolyline(posArr, pts, dashLen, gapLen, halfW, y) {
    const pitch = dashLen + gapLen;
    let cum = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const ax = pts[k][0], az = pts[k][1];
      const bx = pts[k + 1][0], bz = pts[k + 1][1];
      const dx = bx - ax, dz = bz - az;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.05) continue;
      const ux = dx / segLen, uz = dz / segLen;
      let localS = 0;
      let guard = 0;
      while (localS < segLen - 0.02 && ++guard < 2000) {
        const phase = ((cum + localS) % pitch + pitch) % pitch;
        if (phase < dashLen - 1e-4) {
          const take = Math.min(segLen - localS, dashLen - phase);
          if (take > 0.10) {
            pushStripQuad(
              posArr,
              ax + ux * localS, az + uz * localS,
              ax + ux * (localS + take), az + uz * (localS + take),
              halfW, y
            );
          }
          localS += Math.max(0.05, take);
        } else {
          const skip = Math.min(segLen - localS, pitch - phase);
          localS += Math.max(0.05, skip);
        }
      }
      cum += segLen;
    }
  }

  function attach(roadGroup, renderer, cfg, opts) {
    const data = (typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS) ? window.SHATIN_TD_MARKINGS : null;
    if (!data || !roadGroup) return;

    const distFn = opts && typeof opts.distToThisRoute === 'function' ? opts.distToThisRoute : null;
    const isNearRoute = (x, z, maxD) => {
      if (!distFn) return true;
      return distFn(x, z, maxD + 5) <= maxD;
    };
    const classifier = (opts && opts.samples)
      ? buildAsphaltClassifier(opts.samples, opts.isInsideRoundabout, opts.isInsideCutout)
      : null;
    const kerbFinder = (opts && opts.kerbPolylines) ? buildKerbFinder(opts.kerbPolylines) : null;

    const tdGroup = new THREE.Group();
    tdGroup.name = 'shatin-td-markings';

    // 1. Official HKSAR TD Turn Arrows, Give Way Triangles, SLOW/慢駛 & LOOK LEFT/RIGHT
    //    Strictly filtered to THIS route's exact rendered asphalt & matching traffic direction!
    const arrows = data.arrows || [];
    const widthByKind = {
      S: 1.42,
      L: 1.65,
      R: 1.65,
      SL: 2.02,
      SR: 2.02,
      LR: 2.20,
      SLR: 2.38,
      ML: 1.55,
      MR: 1.55,
      GW: 1.55,
      SLOW: 2.15,
      LOOK_L: 2.35,
      LOOK_R: 2.35
    };
    const geoCache = {};
    const getPlaneGeo = (w, h) => {
      const k = w.toFixed(2) + 'x' + h.toFixed(2);
      if (!geoCache[k]) geoCache[k] = new THREE.PlaneGeometry(w, h);
      return geoCache[k];
    };

    for (let i = 0; i < arrows.length; i++) {
      const a = arrows[i];
      const x = a[0];
      const z = a[1];
      const kind = a[2];
      const angDeg = a[3];
      const lenM = a[4] || 4.2;
      if (!isNearRoute(x, z, 24.0)) continue;

      const isLook = (kind === 'LOOK_L' || kind === 'LOOK_R');
      if (classifier) {
        const rad = angDeg * (Math.PI / 180.0);
        const adx = Math.cos(rad);
        const adz = -Math.sin(rad);
        const hit = classifier.classify(x, z, isLook ? null : adx, isLook ? null : adz, isLook ? 'look' : 'arrow');
        if (!hit) continue;
      }

      const w = widthByKind[kind] || 1.55;
      const h = isLook ? 1.15 : lenM;
      const mat = getSymbolMaterial(kind, renderer);
      const mesh = new THREE.Mesh(getPlaneGeo(w, h), mat);
      mesh.rotation.x = -Math.PI / 2;
      // Verified dTAD ANGLE = CCW degrees from East (+X):
      // - For directional arrows/SLOW/GW, local +Y (forward arrow tip) aligns to (cos A, -sin A) -> theta = A - 90 deg.
      // - For kerbside LOOK_L/LOOK_R (TPDM 1135/1136), ANGLE is the text baseline (+X) parallel to the kerb
      //   so pedestrians standing on the kerb/island read the text upright looking across the road -> theta = A.
      mesh.rotation.z = (isLook ? angDeg : (angDeg - 90.0)) * (Math.PI / 180.0);
      mesh.position.set(x, 0.032, z);
      tdGroup.add(mesh);
    }

    // 2. Official Yellow Box Junctions (exact surveyed polygons + clipped crisscross lattice),
    //    Transverse Yellow Speed-Reduction Bars, Official Yellow-Striped Crossings & Official Yellow No-Stopping Lines
    const yellowTris = [];
    const yboxFillTris = [];

    const yboxes = data.yboxes || [];
    for (let bi = 0; bi < yboxes.length; bi++) {
      const yb = yboxes[bi];
      const ring = yb.p;
      if (!ring || ring.length < 3) continue;
      let cx = 0, cz = 0;
      for (let k = 0; k < ring.length; k++) { cx += ring[k][0]; cz += ring[k][1]; }
      cx /= ring.length; cz /= ring.length;
      if (!isNearRoute(cx, cz, 38.0)) continue;

      pushPolyFan(yboxFillTris, ring, 0.017);

      for (let k = 0; k < ring.length; k++) {
        const p0 = ring[k];
        const p1 = ring[(k + 1) % ring.length];
        pushStripQuad(yellowTris, p0[0], p0[1], p1[0], p1[1], 0.11, 0.023);
      }

      const angles = [yb.a1 != null ? yb.a1 : 45, yb.a2 != null ? yb.a2 : 135];
      const pitch = 2.65;
      for (let ai = 0; ai < angles.length; ai++) {
        const rad = angles[ai] * (Math.PI / 180.0);
        const dx = Math.cos(rad);
        const dz = -Math.sin(rad);
        const nx = -dz;
        const nz = dx;
        let minS = Infinity, maxS = -Infinity;
        for (let k = 0; k < ring.length; k++) {
          const s = (ring[k][0] - cx) * nx + (ring[k][1] - cz) * nz;
          if (s < minS) minS = s;
          if (s > maxS) maxS = s;
        }
        for (let s = Math.floor(minS / pitch) * pitch; s <= maxS; s += pitch) {
          const segs = clipLineToPolygon(cx + nx * s, cz + nz * s, dx, dz, ring);
          for (let si = 0; si < segs.length; si++) {
            const sg = segs[si];
            pushStripQuad(yellowTris, sg[0], sg[1], sg[2], sg[3], 0.08, 0.023);
          }
        }
      }
    }

    // 3. Official Transverse Yellow Speed-Reduction Bars (減速黃條)
    const tybars = data.tybars || [];
    for (let i = 0; i < tybars.length; i++) {
      const seg = tybars[i];
      if (!seg || seg.length < 2) continue;
      if (!isNearRoute(seg[0][0], seg[0][1], 24.0)) continue;
      for (let k = 0; k < seg.length - 1; k++) {
        pushStripQuad(yellowTris, seg[k][0], seg[k][1], seg[k + 1][0], seg[k + 1][1], 0.17, 0.029);
      }
    }

    // 4. Official Yellow-Striped Pedestrian Crossings (黃間行人過路處)
    const crossings = data.crossings || [];
    for (let i = 0; i < crossings.length; i++) {
      const ring = crossings[i];
      if (!ring || ring.length < 3) continue;
      let cx = 0, cz = 0;
      for (let k = 0; k < ring.length; k++) { cx += ring[k][0]; cz += ring[k][1]; }
      cx /= ring.length; cz /= ring.length;
      if (!isNearRoute(cx, cz, 24.0)) continue;
      if (isNearManualCrossing(cx, cz)) continue;
      pushPolyFan(yellowTris, ring, 0.029);
    }

    // 5. Full-Route Official Yellow No-Stopping Kerbside Lines (DTAD_RST_ZONE_LINE: RM1041 double / RM1040 single)
    const yellowLines = data.yellowLines || [];
    const yellowScoringOut = (opts && Array.isArray(opts.csdiYellowLinesOut)) ? opts.csdiYellowLinesOut : null;
    for (let yi = 0; yi < yellowLines.length; yi++) {
      const style = yellowLines[yi][0];
      const rawPts = yellowLines[yi][1];
      if (!rawPts || rawPts.length < 2) continue;
      if (!isNearRoute(rawPts[0][0], rawPts[0][1], 28.0) && !isNearRoute(rawPts[rawPts.length - 1][0], rawPts[rawPts.length - 1][1], 28.0)) continue;

      const runs = clipPolylineToAsphalt(rawPts, classifier, 'yellow', style, kerbFinder);
      for (let ri = 0; ri < runs.length; ri++) {
        const runPts = runs[ri].pts;
        const zone = runs[ri].zone;
        if (style === 'Y2') {
          pushContinuousTwinStrip(yellowTris, runPts, 0.095, 0.048, 0.027);
        } else {
          pushContinuousStrip(yellowTris, runPts, 0.056, 0.027, 0);
        }
        if (yellowScoringOut && zone === 'fwd' && runPts.length >= 2) {
          yellowScoringOut.push(runPts.map((p) => ({ x: p[0], z: p[1] })));
        }
      }
    }

    if (yboxFillTris.length >= 9) {
      const fillGeo = new THREE.BufferGeometry();
      fillGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(yboxFillTris), 3));
      fillGeo.computeVertexNormals();
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xf0bc18,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      tdGroup.add(new THREE.Mesh(fillGeo, fillMat));
    }

    if (yellowTris.length >= 9) {
      const yGeo = new THREE.BufferGeometry();
      yGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(yellowTris), 3));
      yGeo.computeVertexNormals();
      const yMat = new THREE.MeshBasicMaterial({
        color: 0xf0bc18,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      tdGroup.add(new THREE.Mesh(yGeo, yMat));
    }

    // 6. Full-Route Official HKSAR TD White Road Lines (DTAD_RD_MARK_LINE_C + DTAD_RD_MARK_LINE)
    //    Replaces ALL procedural white lane dividers, double-white lines & bus-bay lines on BOTH exam routes!
    const whiteLineTris = [];
    const dwOut = (opts && Array.isArray(opts.examDoubleWhiteLines)) ? opts.examDoubleWhiteLines : null;
    const whiteLines = data.whiteLines || data.laneDividers || [];

    // HK TPDM Vol 3 dash/gap patterns: [dashM, gapM, halfWidthM] (null dash = solid)
    const WHITE_PATTERNS = {
      N:   [2.0, 4.0, 0.070],  // RM1101 urban lane divider
      N2:  [2.4, 3.6, 0.072],  // RM1102 arterial lane divider
      W:   [3.2, 1.6, 0.072],  // RM1104/1105 junction-approach warning
      B:   [3.8, 1.2, 0.092],  // RM1107 bus-lane / lane-drop thick dash
      G2:  [2.0, 2.0, 0.070],  // RM1103 short center/lane dash
      G:   [1.2, 1.2, 0.068],  // RM1106 turning guide / continuity dash
      BAY: [1.0, 1.0, 0.068]   // RM1007 bus-bay / lay-by dashed outline
    };

    for (let wi = 0; wi < whiteLines.length; wi++) {
      const style = whiteLines[wi][0];
      const rawPts = whiteLines[wi][1];
      if (!rawPts || rawPts.length < 2) continue;
      if (!isNearRoute(rawPts[0][0], rawPts[0][1], 28.0) && !isNearRoute(rawPts[rawPts.length - 1][0], rawPts[rawPts.length - 1][1], 28.0)) continue;

      const runs = clipPolylineToAsphalt(rawPts, classifier, 'white');
      for (let ri = 0; ri < runs.length; ri++) {
        const runPts = runs[ri].pts;
        const zone = runs[ri].zone;
        if (style === 'DW') {
          for (let k = 0; k < runPts.length - 1; k++) {
            pushTwinStripQuad(whiteLineTris, runPts[k][0], runPts[k][1], runPts[k + 1][0], runPts[k + 1][1], 0.105, 0.050, 0.029);
          }
          if (dwOut && zone === 'fwd' && runPts.length >= 2) {
            dwOut.push(runPts.map((p) => ({ x: p[0], z: p[1] })));
          }
        } else if (style === 'S') {
          for (let k = 0; k < runPts.length - 1; k++) {
            pushStripQuad(whiteLineTris, runPts[k][0], runPts[k][1], runPts[k + 1][0], runPts[k + 1][1], 0.075, 0.029);
          }
        } else {
          const pat = WHITE_PATTERNS[style] || WHITE_PATTERNS.N;
          pushDashedPolyline(whiteLineTris, runPts, pat[0], pat[1], pat[2], 0.029);
        }
      }
    }

    if (whiteLineTris.length >= 9) {
      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(whiteLineTris), 3));
      wGeo.computeVertexNormals();
      const wMat = new THREE.MeshBasicMaterial({
        color: 0xeef2f6,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      tdGroup.add(new THREE.Mesh(wGeo, wMat));
    }

    roadGroup.add(tdGroup);
  }

  window.ShatinTdMarkingsRenderer = {
    attach: attach
  };
})();

