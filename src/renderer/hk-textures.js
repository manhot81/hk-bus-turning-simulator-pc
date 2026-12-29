// Offline Procedural Hong Kong Road, Sidewalk, Kerb & Architectural Building Facade Textures
// 100% self-contained CanvasTexture generator (zero external assets, locked 60 FPS with mipmaps & anisotropy)
(function (global) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function finalizeTex(canvas, aniso) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = aniso || 4;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // 1. Weathered HK Bituminous Asphalt (fine granite aggregate + subtle lane tire polish + micro tar seams)
  function createAsphaltCanvas(baseHex, tireTint, isYard, seed) {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(seed || 101);

    ctx.fillStyle = baseHex || '#323c4a';
    ctx.fillRect(0, 0, W, H);

    // Soft large-scale weathered asphalt tone mottling (seamless via 3x3 wrap)
    for (let i = 0; i < 42; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = 34 + rnd() * 72;
      const dark = rnd() > 0.48;
      const alpha = 0.03 + rnd() * 0.045;
      const col = dark ? `rgba(12,18,28,${alpha})` : `rgba(170,184,204,${alpha * 0.7})`;
      for (let ox = -W; ox <= W; ox += W) {
        for (let oy = -H; oy <= H; oy += H) {
          const gx = x + ox, gy = y + oy;
          if (gx + r < 0 || gx - r > W || gy + r < 0 || gy - r > H) continue;
          const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
          grad.addColorStop(0, col);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(gx, gy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle longitudinal tire-wear polish tracks along V (driving direction)
    if (!isYard) {
      const tracks = [0.24, 0.74];
      tracks.forEach((tx) => {
        const cx = tx * W;
        const grad = ctx.createLinearGradient(cx - 56, 0, cx + 56, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, tireTint || 'rgba(15,23,42,0.13)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - 56, 0, 112, H);
      });
    } else {
      // HKSM training yard: faint concrete-slab expansion joints
      ctx.strokeStyle = 'rgba(15,23,42,0.22)';
      ctx.lineWidth = 2;
      [0, 256].forEach((pos) => {
        ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(W, pos); ctx.stroke();
      });
    }

    // Fine granite aggregate chips (pixel-level micro grain kept smooth to prevent mirror shimmer)
    const img = ctx.getImageData(0, 0, W, H);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (rnd() - 0.5) * 20;
      const spec = rnd() > 0.965 ? 14 : (rnd() < 0.035 ? -14 : 0);
      const d = n + spec;
      data[i] = Math.max(0, Math.min(255, data[i] + d));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + d));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + d));
    }
    ctx.putImageData(img, 0, 0);

    // Subtle tar-sealed hairline seam (wraps seamlessly)
    ctx.strokeStyle = 'rgba(15,20,28,0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let sy = 140;
    ctx.moveTo(0, sy);
    for (let x = 16; x <= W; x += 16) {
      sy += (rnd() - 0.5) * 4;
      ctx.lineTo(x, sy);
    }
    ctx.stroke();

    return c;
  }

  // 2. HK Pedestrian Concrete Paving Blocks (香港行人路混凝土方磚)
  function createSidewalkCanvas() {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(202);

    ctx.fillStyle = '#9aa5b4';
    ctx.fillRect(0, 0, W, H);

    const cols = 8, rows = 8;
    const tw = W / cols, th = H / rows;
    for (let r = 0; r < rows; r++) {
      const stagger = (r % 2) * (tw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * tw + stagger;
        const y = r * th;
        const v = 146 + Math.floor((rnd() - 0.5) * 18);
        ctx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
        ctx.fillRect(x + 1.5, y + 1.5, tw - 3, th - 3);
        // Subtle bevel highlight
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 2, y + 2, tw - 4, 2);
      }
    }
    // Mortar joint lines
    ctx.strokeStyle = 'rgba(51,65,85,0.42)';
    ctx.lineWidth = 2;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * th); ctx.lineTo(W, r * th); ctx.stroke();
    }
    // Fine concrete grain
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 14;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // 3. HK Terracotta Red-Brick Sidewalk Eco-Pavers (香港紅磚行人路)
  function createRedBrickCanvas() {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(303);

    ctx.fillStyle = '#5c4b44'; // Sand joints
    ctx.fillRect(0, 0, W, H);

    const cols = 8, rows = 16;
    const bw = W / cols, bh = H / rows;
    const palette = [
      [152, 74, 58], [164, 83, 64], [138, 66, 54], [170, 92, 72], [145, 72, 60]
    ];
    for (let r = 0; r < rows; r++) {
      const stag = (r % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const base = palette[Math.floor(rnd() * palette.length)];
        const jitter = (rnd() - 0.5) * 12;
        const R = Math.max(0, Math.min(255, base[0] + jitter));
        const G = Math.max(0, Math.min(255, base[1] + jitter * 0.7));
        const B = Math.max(0, Math.min(255, base[2] + jitter * 0.6));
        ctx.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
        ctx.fillRect(col * bw + stag + 2, r * bh + 1.5, bw - 4, bh - 3);
      }
    }
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 14;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // 4. Weathered Granite Kerbstone Blocks
  function createKerbCanvas() {
    const W = 256, H = 128;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(404);

    ctx.fillStyle = '#aeb8c6';
    ctx.fillRect(0, 0, W, H);

    // Subtle grime gradient from road bottom to top
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(30,41,59,0.22)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    grad.addColorStop(1, 'rgba(255,255,255,0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Vertical kerb block mortar joints (3 blocks per tile)
    ctx.fillStyle = 'rgba(30,41,59,0.45)';
    [0, 85, 170].forEach((x) => ctx.fillRect(x, 0, 3, H));

    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 16;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // 5. Shing Mun River (城門河) Calm Rippled Water
  function createRiverCanvas() {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(505);

    ctx.fillStyle = '#1e5c78';
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 240; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const rw = 22 + rnd() * 58;
      const rh = 2 + rnd() * 3.5;
      ctx.fillStyle = rnd() > 0.45 ? 'rgba(186,230,253,0.14)' : 'rgba(12,42,60,0.18)';
      ctx.fillRect(x, y, rw, rh);
      if (x + rw > W) ctx.fillRect(x - W, y, rw, rh);
    }
    return c;
  }

  // Helper: Draw a realistic HK recessed window with subtle sky gradient, mullions & optional split AC unit
  function drawHkWindow(ctx, x, y, w, h, opts) {
    const frame = (opts && opts.frame) || '#d4d8df';
    const glassTop = (opts && opts.glassTop) || '#1f3347';
    const glassBot = (opts && opts.glassBot) || '#355470';
    // Outer shadow recess
    ctx.fillStyle = 'rgba(15,23,42,0.38)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    // Aluminium frame
    ctx.fillStyle = frame;
    ctx.fillRect(x, y, w, h);
    // Glass gradient
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, glassTop);
    g.addColorStop(0.55, glassBot);
    g.addColorStop(1, '#1a2a3a');
    ctx.fillStyle = g;
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    // Subtle diagonal glass highlight
    ctx.fillStyle = 'rgba(224,242,254,0.12)';
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x + w * 0.55, y + 4);
    ctx.lineTo(x + 4, y + h * 0.65);
    ctx.closePath();
    ctx.fill();
    // Window mullions
    ctx.fillStyle = frame;
    ctx.fillRect(x + w * 0.5 - 1.2, y + 2, 2.4, h - 4);
    ctx.fillRect(x + 2, y + h * 0.34, w - 4, 2);
    // Concrete sill shadow below window
    ctx.fillStyle = 'rgba(15,23,42,0.25)';
    ctx.fillRect(x - 2, y + h + 2, w + 4, 3);
  }

  function drawAcUnit(ctx, x, y, w, h) {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, w, h);
    // Circular dark fan grille
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(x + w * 0.36, y + h * 0.52, Math.min(w, h) * 0.32, 0, Math.PI * 2);
    ctx.fill();
    // Side vents
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + w * 0.72, y + 3, w * 0.20, h - 6);
  }

  // 6. HK Private Residential Estate Tower (沙田第一城 / 河畔花園 / 乙明邨 — warm cream & terracotta tiles)
  function createEstateWarmFacade() {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(606);

    ctx.fillStyle = '#e5dac7';
    ctx.fillRect(0, 0, W, H);

    // Fine HK ceramic mosaic tile grid
    ctx.strokeStyle = 'rgba(130,112,92,0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 16) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    const floors = 4, bays = 4;
    const fw = W / bays, fh = H / floors;
    for (let fl = 0; fl < floors; fl++) {
      const fy = fl * fh;
      // Warm terracotta/ochre floor spandrel band
      ctx.fillStyle = fl % 2 === 0 ? '#c9936d' : '#d5b394';
      ctx.fillRect(0, fy + fh - 16, W, 12);
      ctx.fillStyle = 'rgba(60,40,25,0.16)';
      ctx.fillRect(0, fy + fh - 4, W, 4);

      for (let b = 0; b < bays; b++) {
        const bx = b * fw;
        // Concrete pilaster divider
        ctx.fillStyle = '#efe6d8';
        ctx.fillRect(bx, fy, 10, fh);
        // Main recessed bay window
        const lit = rnd() > 0.78;
        drawHkWindow(ctx, bx + 18, fy + 16, fw - 44, fh - 48, {
          frame: '#f1f5f9',
          glassTop: lit ? '#475569' : '#223548',
          glassBot: lit ? '#78716c' : '#3a5670'
        });
        // Split AC unit tucked beside window
        if (rnd() > 0.25) {
          drawAcUnit(ctx, bx + fw - 22, fy + fh - 52, 18, 16);
        }
      }
    }
    return c;
  }

  // 7. HK Public Housing / HOS Tower (沙角邨 / 新田圍邨 / 愉翠苑 — pale concrete + ochre-yellow accent stripes)
  function createPublicHosFacade() {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(707);

    ctx.fillStyle = '#dde4ec';
    ctx.fillRect(0, 0, W, H);

    // Iconic HK HOS vertical ochre-yellow accent stripe on bay 1 (matching tall tower in Photo 1!)
    ctx.fillStyle = '#d8b24c';
    ctx.fillRect(0, 0, 26, H);
    ctx.fillStyle = '#c59c38';
    ctx.fillRect(26, 0, 5, H);

    const floors = 4, bays = 4;
    const fw = W / bays, fh = H / floors;
    for (let fl = 0; fl < floors; fl++) {
      const fy = fl * fh;
      // Floor slab ledge
      ctx.fillStyle = '#c2ccd8';
      ctx.fillRect(0, fy + fh - 10, W, 10);
      ctx.fillStyle = 'rgba(30,41,59,0.20)';
      ctx.fillRect(0, fy + fh - 2, W, 2);

      for (let b = 0; b < bays; b++) {
        const bx = b * fw;
        if (b === 0) {
          // Recessed utility/corridor balcony slot
          ctx.fillStyle = '#475569';
          ctx.fillRect(bx + 36, fy + 14, fw - 48, fh - 34);
          // Balcony parapet wall
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(bx + 36, fy + fh - 44, fw - 48, 24);
          // Horizontal metal railing bars
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(bx + 36, fy + fh - 52, fw - 48, 3);
          ctx.fillRect(bx + 36, fy + fh - 60, fw - 48, 2);
        } else {
          drawHkWindow(ctx, bx + 14, fy + 18, fw - 38, fh - 48, {
            frame: '#e2e8f0',
            glassTop: '#1e2e40',
            glassBot: '#344c63'
          });
          if (rnd() > 0.22) {
            drawAcUnit(ctx, bx + fw - 21, fy + fh - 48, 17, 15);
          }
        }
      }
    }
    return c;
  }

  // 8. Modern HK Curtain-Wall Glass Tower (威爾斯親王醫院 / 麗豪酒店 / Commercial)
  function createGlassCommercialFacade() {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(808);

    ctx.fillStyle = '#dfe6ee';
    ctx.fillRect(0, 0, W, H);

    const floors = 3, cols = 6;
    const cw = W / cols, fh = H / floors;
    for (let fl = 0; fl < floors; fl++) {
      const fy = fl * fh;
      // Crisp white/silver architectural precast spandrel band
      ctx.fillStyle = '#e5ebf2';
      ctx.fillRect(0, fy, W, 38);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, fy + 38, W, 4);

      // Continuous reflective glass ribbon across all columns
      for (let col = 0; col < cols; col++) {
        const cx = col * cw;
        const g = ctx.createLinearGradient(cx, fy + 42, cx + cw, fy + fh);
        const shift = Math.floor((rnd() - 0.5) * 16);
        g.addColorStop(0, `rgb(${64 + shift},${98 + shift},${128 + shift})`);
        g.addColorStop(0.5, `rgb(${95 + shift},${134 + shift},${164 + shift})`);
        g.addColorStop(1, `rgb(${44 + shift},${68 + shift},${92 + shift})`);
        ctx.fillStyle = g;
        ctx.fillRect(cx + 3, fy + 42, cw - 6, fh - 46);
        // Brushed aluminium vertical mullion
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(cx, fy + 40, 3, fh - 40);
        ctx.fillRect(cx + cw - 3, fy + 40, 3, fh - 40);
      }
      // Horizontal transom bar
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, fy + 42 + (fh - 46) * 0.62, W, 3);
    }
    return c;
  }

  // 9. HK Industrial & KMB Bus Depot Facade (九巴沙田車廠 / 源順圍工業區)
  function createIndustrialDepotFacade() {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#cfd7e0';
    ctx.fillRect(0, 0, W, H);

    const floors = 3, bays = 3;
    const bw = W / bays, fh = H / floors;
    for (let fl = 0; fl < floors; fl++) {
      const fy = fl * fh;
      // Heavy structural concrete beam
      ctx.fillStyle = '#aeb8c6';
      ctx.fillRect(0, fy, W, 22);
      // Warm industrial HK red/terracotta accent band on top floor
      if (fl === 0) {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(0, fy + 22, W, 10);
      }
      for (let b = 0; b < bays; b++) {
        const bx = b * bw;
        // Concrete structural column
        ctx.fillStyle = '#b8c2cf';
        ctx.fillRect(bx, fy, 16, fh);
        // Wide industrial horizontal strip window with steel mullions
        const wy = fy + 44, wh = fh - 74;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx + 22, wy, bw - 30, wh);
        const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, '#334155');
        g.addColorStop(1, '#1e293b');
        ctx.fillStyle = g;
        ctx.fillRect(bx + 25, wy + 3, bw - 36, wh - 6);
        // Industrial steel window grid
        ctx.fillStyle = '#94a3b8';
        for (let m = 1; m <= 3; m++) {
          ctx.fillRect(bx + 22 + ((bw - 30) * m) / 4, wy, 2.5, wh);
        }
        ctx.fillRect(bx + 22, wy + wh * 0.5, bw - 30, 2.5);
        // Corrugated lower vent louver strip
        ctx.fillStyle = '#64748b';
        ctx.fillRect(bx + 22, fy + fh - 22, bw - 30, 14);
        ctx.fillStyle = '#475569';
        for (let lv = 2; lv < 14; lv += 4) {
          ctx.fillRect(bx + 22, fy + fh - 22 + lv, bw - 30, 2);
        }
      }
    }
    return c;
  }

  // 10. HK Street-Level Commercial Podium & Shopping Arcade (基座商場 / 地舖)
  function createPodiumCommercialFacade() {
    const W = 512, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(909);

    ctx.fillStyle = '#d4dce6';
    ctx.fillRect(0, 0, W, H);

    // Upper podium levels (top 60%): clean tiled facade + ribbon windows
    for (let fl = 0; fl < 2; fl++) {
      const fy = fl * 150;
      ctx.fillStyle = '#bcc6d4';
      ctx.fillRect(0, fy, W, 18);
      for (let b = 0; b < 4; b++) {
        drawHkWindow(ctx, b * 128 + 12, fy + 32, 104, 92, {
          frame: '#e2e8f0',
          glassTop: '#263c52',
          glassBot: '#3d5c78'
        });
      }
    }

    // Projecting concrete podium canopy overhang line
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 304, W, 16);
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.fillRect(0, 320, W, 10);

    // Ground-floor HK shopfront bays (bottom 38%)
    const shops = 3;
    const sw = W / shops;
    const signColors = ['#1e3a8a', '#991b1b', '#065f46'];
    for (let s = 0; s < shops; s++) {
      const sx = s * sw;
      // Shopfront signboard fascia
      ctx.fillStyle = signColors[s % signColors.length];
      ctx.fillRect(sx + 8, 334, sw - 16, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(sx + 24, 344, sw - 48, 8);
      // Shop glass window with subtle warm interior glow
      const g = ctx.createLinearGradient(sx, 370, sx, 496);
      g.addColorStop(0, '#1e293b');
      g.addColorStop(0.55, rnd() > 0.35 ? '#475569' : '#334155');
      g.addColorStop(1, '#293548');
      ctx.fillStyle = g;
      ctx.fillRect(sx + 10, 370, sw - 20, 126);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 10, 370, sw - 20, 126);
      // Center glass door divider
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx + sw * 0.5 - 1.5, 370, 3, 126);
    }
    return c;
  }

  // 11. HK Flat Concrete Rooftop (waterproof membrane, joints & HVAC housings)
  function createRooftopCanvas() {
    const W = 256, H = 256;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(1010);

    ctx.fillStyle = '#6c7686';
    ctx.fillRect(0, 0, W, H);

    // Concrete slab expansion grid
    ctx.strokeStyle = 'rgba(30,41,59,0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < W; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke();
    }
    // Subtle rooftop HVAC / stairwell mechanical footprints
    ctx.fillStyle = '#535d6d';
    ctx.fillRect(24, 28, 44, 32);
    ctx.fillStyle = '#8590a0';
    ctx.fillRect(28, 32, 36, 24);
    ctx.fillStyle = '#535d6d';
    ctx.fillRect(148, 132, 56, 38);
    ctx.fillStyle = '#7e8899';
    ctx.fillRect(152, 136, 48, 30);

    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 14;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  let _cached = null;

  function get(renderer) {
    if (_cached) return _cached;
    const maxAniso = (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy)
      ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
      : 4;

    const tex = {
      asphalt: finalizeTex(createAsphaltCanvas('#323c4a', 'rgba(15,23,42,0.14)', false, 101), maxAniso),
      asphaltDark: finalizeTex(createAsphaltCanvas('#26303d', 'rgba(10,16,26,0.16)', false, 102), maxAniso),
      asphaltYard: finalizeTex(createAsphaltCanvas('#374151', 'rgba(15,23,42,0.10)', true, 103), maxAniso),
      sidewalk: finalizeTex(createSidewalkCanvas(), maxAniso),
      redBrick: finalizeTex(createRedBrickCanvas(), maxAniso),
      kerbConcrete: finalizeTex(createKerbCanvas(), maxAniso),
      riverWater: finalizeTex(createRiverCanvas(), maxAniso),
      towerEstateWarm: finalizeTex(createEstateWarmFacade(), maxAniso),
      towerPublicHos: finalizeTex(createPublicHosFacade(), maxAniso),
      towerGlassCommercial: finalizeTex(createGlassCommercialFacade(), maxAniso),
      depotIndustrial: finalizeTex(createIndustrialDepotFacade(), maxAniso),
      podiumCommercial: finalizeTex(createPodiumCommercialFacade(), maxAniso),
      rooftopConcrete: finalizeTex(createRooftopCanvas(), maxAniso)
    };

    const mats = {
      asphaltRoad: new THREE.MeshLambertMaterial({ map: tex.asphalt, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      asphaltRoadDS: new THREE.MeshLambertMaterial({ map: tex.asphalt, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      asphaltApron: new THREE.MeshLambertMaterial({ map: tex.asphaltDark, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }),
      asphaltYard: new THREE.MeshLambertMaterial({ map: tex.asphaltYard, side: THREE.DoubleSide }),
      sidewalk: new THREE.MeshLambertMaterial({ map: tex.sidewalk, side: THREE.DoubleSide }),
      cityGround: new THREE.MeshLambertMaterial({ map: tex.sidewalk, color: 0xb8c2ce, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 }),
      redBrick: new THREE.MeshLambertMaterial({ map: tex.redBrick, side: THREE.DoubleSide }),
      kerbTop: new THREE.MeshLambertMaterial({ map: tex.kerbConcrete, color: 0xdbe3ed, side: THREE.DoubleSide }),
      kerbSide: new THREE.MeshLambertMaterial({ map: tex.kerbConcrete, color: 0x9aa6b8, side: THREE.DoubleSide }),
      riverWater: new THREE.MeshLambertMaterial({ map: tex.riverWater, side: THREE.DoubleSide }),
      estateWarm: new THREE.MeshLambertMaterial({ map: tex.towerEstateWarm, side: THREE.DoubleSide }),
      publicHos: new THREE.MeshLambertMaterial({ map: tex.towerPublicHos, side: THREE.DoubleSide }),
      glassComm: new THREE.MeshLambertMaterial({ map: tex.towerGlassCommercial, side: THREE.DoubleSide }),
      industrial: new THREE.MeshLambertMaterial({ map: tex.depotIndustrial, side: THREE.DoubleSide }),
      podium: new THREE.MeshLambertMaterial({ map: tex.podiumCommercial, side: THREE.DoubleSide }),
      roofTower: new THREE.MeshLambertMaterial({ map: tex.rooftopConcrete, color: 0xdbe2ec, side: THREE.DoubleSide }),
      roofPodium: new THREE.MeshLambertMaterial({ map: tex.rooftopConcrete, color: 0xb8c2d0, side: THREE.DoubleSide })
    };

    _cached = { tex, mats };
    return _cached;
  }

  // ===== HONG KONG TRANSPORT DEPARTMENT AUTHENTIC ROAD MARKINGS & STREET SIGNS =====

  function makeMarkingMat(canvas, aniso) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = aniso || 4;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
  }

  // Authentic HK elongated white "慢 SLOW" road paint stencil (viewed approaching from bottom -> top)
  function createSlowMarkingCanvas() {
    const W = 256, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(248,250,252,0.93)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Elongated vertically (real HK road markings are stretched ~2x along travel direction for low driver viewing angle!)
    ctx.save();
    ctx.translate(W / 2, 165);
    ctx.scale(1.0, 1.45);
    ctx.font = '900 132px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
    ctx.fillText('慢', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(W / 2, 378);
    ctx.scale(0.84, 1.55);
    ctx.font = '900 92px Arial, Helvetica, sans-serif';
    ctx.fillText('SLOW', 0, 0);
    ctx.restore();
    return c;
  }

  // Authentic HK Give Way road marking: inverted white triangle (▽) + "讓"
  function createGiveWayMarkingCanvas() {
    const W = 256, H = 512;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(248,250,252,0.94)';
    ctx.lineWidth = 22;
    ctx.lineJoin = 'miter';
    // Inverted hollow triangle pointing toward approaching driver (bottom apex)
    ctx.beginPath();
    ctx.moveTo(38, 42);
    ctx.lineTo(W - 38, 42);
    ctx.lineTo(W / 2, 300);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = 'rgba(248,250,252,0.94)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(W / 2, 412);
    ctx.scale(1.0, 1.30);
    ctx.font = '900 112px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
    ctx.fillText('讓', 0, 0);
    ctx.restore();
    return c;
  }

  // Authentic HK Yellow Bus Stop Box ("巴士站 BUS STOP" painted inside crisp yellow kerbside cage)
  function createBusStopBoxCanvas() {
    const W = 256, H = 1024;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    // Crisp HK yellow bus-stop cage perimeter (solid inner line + dashed outer edge)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 16, W - 24, H - 32);
    // Corner cross ticks
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Rotate text lengthwise along kerb edge OR upright along lane direction (HK standard reads upright along lane!)
    ctx.save();
    ctx.translate(W / 2, 290);
    ctx.scale(0.88, 1.35);
    ctx.font = '900 76px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
    ctx.fillText('巴士站', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(W / 2, 495);
    ctx.scale(0.76, 1.45);
    ctx.font = '900 66px Arial, Helvetica, sans-serif';
    ctx.fillText('BUS', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(W / 2, 665);
    ctx.scale(0.76, 1.45);
    ctx.font = '900 66px Arial, Helvetica, sans-serif';
    ctx.fillText('STOP', 0, 0);
    ctx.restore();
    return c;
  }

  // Authentic HK Pedestrian Crossing kerbside "望右 LOOK RIGHT" / "望左 LOOK LEFT" stencil
  function createLookMarkingCanvas(dir) {
    const W = 512, H = 160;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(248,250,252,0.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const zh = dir === 'left' ? '◀ 望左' : '望右 ▶';
    const en = dir === 'left' ? 'LOOK LEFT' : 'LOOK RIGHT';
    ctx.font = '900 54px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
    ctx.fillText(zh, W / 2, 54);
    ctx.font = '900 44px Arial, Helvetica, sans-serif';
    ctx.fillText(en, W / 2, 118);
    return c;
  }

  // Realistic HK Cast-Iron Kerbside Drainage Gully Grate (路邊雨水渠蓋)
  function createGullyGrateCanvas() {
    const W = 128, H = 192;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1e242c';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    // Cast-iron slotted bars
    ctx.fillStyle = '#0b0f14';
    for (let y = 20; y < H - 20; y += 18) {
      ctx.fillRect(18, y, W - 36, 9);
    }
    ctx.fillStyle = '#334155';
    ctx.fillRect(W / 2 - 4, 14, 8, H - 28);
    return c;
  }

  // Authentic HK Circular Red-Border "50" Speed Limit Sign
  function createSpeed50SignCanvas() {
    const S = 256;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 112px Arial, Helvetica, sans-serif';
    ctx.fillText('50', S / 2, S / 2 + 5);
    return c;
  }

  // Authentic HK White-on-Black-Border Street Name Plate (香港白底黑框街名牌)
  const _signMatCache = {};
  function makeStreetNameMat(zh, en) {
    const key = `st|${zh}|${en}`;
    if (_signMatCache[key]) return _signMatCache[key];
    const W = 512, H = 148;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, W - 16, H - 16);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 50px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
    ctx.fillText(zh, W / 2, 54);
    ctx.font = '800 28px Arial, Helvetica, sans-serif';
    ctx.fillText(en.toUpperCase(), W / 2, 108);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    _signMatCache[key] = mat;
    return mat;
  }

  // Authentic HK Directional Road Sign (white urban with black border, or green expressway/trunk road style)
  function makeDirectionSignMat(arrow, zh, en, isGreen) {
    const key = `dir|${arrow}|${zh}|${en}|${isGreen ? 1 : 0}`;
    if (_signMatCache[key]) return _signMatCache[key];
    const W = 640, H = 200;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const bg = isGreen ? '#065f46' : '#f8fafc';
    const fg = isGreen ? '#ffffff' : '#0f172a';
    const border = isGreen ? '#f8fafc' : '#0f172a';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = border;
    ctx.lineWidth = 12;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    // Left directional arrow badge
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 92px Arial, sans-serif';
    ctx.fillText(arrow, 82, H / 2);
    // Destination text
    ctx.textAlign = 'left';
    ctx.font = '900 44px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
    ctx.fillText(zh, 148, 72);
    ctx.font = '800 30px Arial, Helvetica, sans-serif';
    ctx.fillText(en.toUpperCase(), 148, 134);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    _signMatCache[key] = mat;
    return mat;
  }

  let _markingMats = null;
  function getRoadMarkings(renderer) {
    if (_markingMats) return _markingMats;
    const maxAniso = (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy)
      ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
      : 4;
    const speedTex = new THREE.CanvasTexture(createSpeed50SignCanvas());
    speedTex.anisotropy = maxAniso;
    _markingMats = {
      slow: makeMarkingMat(createSlowMarkingCanvas(), maxAniso),
      giveWay: makeMarkingMat(createGiveWayMarkingCanvas(), maxAniso),
      busStopBox: makeMarkingMat(createBusStopBoxCanvas(), maxAniso),
      lookRight: makeMarkingMat(createLookMarkingCanvas('right'), maxAniso),
      lookLeft: makeMarkingMat(createLookMarkingCanvas('left'), maxAniso),
      gullyGrate: makeMarkingMat(createGullyGrateCanvas(), maxAniso),
      speed50Sign: new THREE.MeshBasicMaterial({ map: speedTex, transparent: true, side: THREE.DoubleSide })
    };
    return _markingMats;
  }

  // Classify each real CSDI 1:1000 Sha Tin building footprint into its authentic neighbourhood style
  function classifyShatinBuilding(cx, cz, h, type, idx) {
    // Low-rise podiums, schools & street-level shopping arcades
    if (type !== 'T' && (h || 0) < 15) return 'podium';
    // Prince of Wales Hospital (威爾斯親王醫院) & Regal Riverside Hotel (麗豪酒店) -> modern curtain-wall glass
    if (Math.hypot(cx - (-855), cz - 385) < 210) return 'glass';
    if (Math.hypot(cx - (-1315), cz - 125) < 125) return 'glass';
    // KMB Sha Tin Bus Depot & Yuen Shun Circuit / Siu Lek Yuen industrial area -> industrial bays
    if (cx >= -460 && cx <= -90 && cz >= -180 && cz <= 280) return 'industrial';
    // City One (沙田第一城), Garden Rivera (河畔花園), Jat Min (乙明邨) -> warm HK estate mosaic tiles
    if (Math.hypot(cx - (-640), cz - (-315)) < 260) return 'estateWarm';
    if (Math.hypot(cx - (-1495), cz - 270) < 160) return 'estateWarm';
    if (Math.hypot(cx - (-2022), cz - 996) < 190) return 'estateWarm';
    // Sha Kok (沙角邨), Sun Tin Wai (新田圍邨), Yu Chui / Kwong Yuen -> HK public housing / HOS with accent stripes
    if (Math.hypot(cx - (-1570), cz - 629) < 220) return 'publicHos';
    if (Math.hypot(cx - (-2352), cz - 1330) < 260) return 'publicHos';
    // Realistic Sha Tin urban mix for remaining towers
    return ((idx || 0) % 3 === 0) ? 'estateWarm' : 'publicHos';
  }

  // Helper: create a properly tiled PlaneGeometry or BoxGeometry material clone for standalone ground/road/yard planes
  function makeTiledMat(baseTex, repeatX, repeatY, extraOpts) {
    const t = baseTex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(1, repeatX), Math.max(1, repeatY));
    t.needsUpdate = true;
    return new THREE.MeshLambertMaterial(Object.assign({ map: t }, extraOpts || {}));
  }

  global.HKTextures = {
    get,
    getRoadMarkings,
    makeStreetNameMat,
    makeDirectionSignMat,
    classifyShatinBuilding,
    makeTiledMat
  };
})(window);

