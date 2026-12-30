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
    const isText = (kind === 'SLOW' || kind === 'LOOK_L' || kind === 'LOOK_R');
    c.width = isText ? 384 : 256;
    c.height = 512;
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
      // Official HK TPDM 1135/1136 pedestrian crossing kerb warning (望左 LOOK LEFT / 望右 LOOK RIGHT)
      const isLeft = (kind === 'LOOK_L');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 84px "Microsoft JhengHei", "Noto Sans TC", Arial, sans-serif';
      ctx.fillText(isLeft ? '望左' : '望右', 192, 118);
      ctx.save();
      ctx.translate(192, 248);
      ctx.scale(0.76, 1.25);
      ctx.font = '900 72px Arial, sans-serif';
      ctx.fillText(isLeft ? 'LOOK LEFT' : 'LOOK RIGHT', 0, 0);
      ctx.restore();
      // Horizontal pointing arrow below text
      const dir = isLeft ? -1 : 1;
      ctx.fillRect(192 - 86, 372, 172, 24);
      ctx.beginPath();
      ctx.moveTo(192 + dir * 134, 384);
      ctx.lineTo(192 + dir * 74, 344);
      ctx.lineTo(192 + dir * 74, 424);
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

  function attach(roadGroup, renderer, cfg, opts) {
    const data = (typeof window !== 'undefined' && window.SHATIN_TD_MARKINGS) ? window.SHATIN_TD_MARKINGS : null;
    if (!data || !roadGroup) return;

    const distFn = opts && typeof opts.distToThisRoute === 'function' ? opts.distToThisRoute : null;
    const isNearRoute = (x, z, maxD) => {
      if (!distFn) return true;
      return distFn(x, z, maxD + 5) <= maxD;
    };

    const tdGroup = new THREE.Group();
    tdGroup.name = 'shatin-td-markings';

    // 1. Official HKSAR TD Turn Arrows, Give Way Triangles, SLOW/慢駛 & LOOK LEFT/RIGHT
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
      LOOK_L: 1.25,
      LOOK_R: 1.25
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

      const w = widthByKind[kind] || 1.55;
      const mat = getSymbolMaterial(kind, renderer);
      const mesh = new THREE.Mesh(getPlaneGeo(w, lenM), mat);
      mesh.rotation.x = -Math.PI / 2;
      // Verified dTAD ANGLE = CCW degrees from East (+X):
      // With Rx(-PI/2) * Rz(theta), local +Y maps to (-sin(theta), 0, -cos(theta)) == (cos(A), 0, -sin(A)) when theta = A - PI/2
      mesh.rotation.z = (angDeg - 90.0) * (Math.PI / 180.0);
      mesh.position.set(x, 0.032, z);
      tdGroup.add(mesh);
    }

    // 2. Official Yellow Box Junctions (exact surveyed polygons + clipped crisscross lattice),
    //    Transverse Yellow Speed-Reduction Bars & Official Yellow-Striped Pedestrian Crossings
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

      // Subtle translucent yellow wash inside the surveyed polygon
      pushPolyFan(yboxFillTris, ring, 0.017);

      // Crisp 0.22m yellow perimeter outline
      for (let k = 0; k < ring.length; k++) {
        const p0 = ring[k];
        const p1 = ring[(k + 1) % ring.length];
        pushStripQuad(yellowTris, p0[0], p0[1], p1[0], p1[1], 0.11, 0.023);
      }

      // Clipped diagonal crisscross lattice along official ANGLE1 & ANGLE2 (2.6m spacing)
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

    // 5. Official Surveyed HK TPDM Dashed Lane Dividers along Siu Lek Yuen Rd -> Tai Chung Kiu Rd
    //    (exact left bus-lane 4L->3L narrowing + right-side 3L->4L->5L lane splits!)
    const whiteLineTris = [];
    const laneDivs = (cfg && cfg.id === 'laiho' && data.laneDividers) ? data.laneDividers : [];
    for (let di = 0; di < laneDivs.length; di++) {
      const style = laneDivs[di][0];
      const pts = laneDivs[di][1];
      if (!pts || pts.length < 2) continue;
      // HK TPDM Vol 3 dash/gap patterns: 'B' (RM1107 bus-lane/taper), 'W' (RM1104 warning), 'N' (RM1101/1102 lane)
      const dashLen = style === 'B' ? 3.8 : (style === 'W' ? 3.2 : 2.4);
      const gapLen = style === 'B' ? 1.2 : (style === 'W' ? 1.6 : 3.6);
      const halfW = style === 'B' ? 0.095 : 0.072;
      const pitch = dashLen + gapLen;

      // Walk cumulative arc-length along polyline so dashes flow smoothly around curves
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
                whiteLineTris,
                ax + ux * localS, az + uz * localS,
                ax + ux * (localS + take), az + uz * (localS + take),
                halfW, 0.029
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
