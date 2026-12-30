#!/usr/bin/env python3
"""
Build the complete Hong Kong Lands Department Open3Dhk 3D World calibrated directly
into v2.2 Stable's exact Sha Tin coordinate frame (<0.07m residual across 3km x 2.5km):
  - Keeps 100% of v2.2's proven HKSM start positions, wide drivable bus lanes,
    street-view-calibrated junctions, kerbs, traffic lights & physics!
  - Constructs ALL surrounding 3D Sha Tin scenery purely from Open3Dhk:
      1. TERRAIN(TB)     — Fixed-UV exact orthographic 14.6cm/px true-ortho ground,
                           parks, Shing Mun River & real 3D Sha Tin mountains
                           (depressed cleanly at y=-0.18m under v2.2 roads!)
      2. INFRASTRUCTURE  — Real 3D Tuen Ma Line MTR viaduct/stations, Regal Riverside
                           pedestrian footbridge & bridges (strict >=4.6m bus headroom!)
      3. F2 Photogrammetry (L18/L17/L16) — 100% real-photo Hong Kong buildings masked
                           strictly to 1,331 LandsD 1:1000 surveyed footprints & cleared
                           outside v2.2's driving carriageways (ZERO procedural grey boxes!)

Attribution: © Map from Lands Department, HKSAR Government (Open3Dhk / CSDI).
"""
import array
import gc
import http.client
import io
import json
import math
import os
import pickle
import re
import ssl
import struct
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor, as_completed

PIL_SEM = threading.Semaphore(4)

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

try:
    from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter
    Image.MAX_IMAGE_PIXELS = 120_000_000
except ImportError:
    print("Warning: Pillow (PIL) not installed; skipping Open3Dhk v2.2 world fetch.", flush=True)
    sys.exit(0)

REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(REPO_DIR, "src", "renderer", "assets")
OSM_ROUTES_JS = os.path.join(REPO_DIR, "src", "renderer", "shatin-osm-routes.js")
FOOTPRINTS_JSON = os.path.join(REPO_DIR, "scripts", "open3dhk-building-footprints.json")
OUT_MANIFEST_JS = os.path.join(ASSETS_DIR, "open3dhk-v22-world.js")

# Exact v2.2 Stable affine calibration from HK1980 (EPSG:2326) -> v2.2 local (x, z) (<0.07m residual!)
E0_V22 = 839683.45
N0_V22 = 827101.372
AX = (0.9995159, 0.0000970, -1.0694592)
AZ = (0.0001246, -1.0052700, 2.3155539)

# v3.0 cache origin (only used if --v3-cache-dir is provided for fast local rebuilds)
E0_V3 = 839000.0
N0_V3 = 827000.0

# Direct measurement against Open3Dhk TERRAIN(TB) confirms F2 Cesium 3D Tiles already encode
# H_mPD height directly (adding +2.719m previously floated all buildings +2.7m above ground!).
WGS84_TO_HKPD_M = 0.0

# Local ground elevation grid bounds covering full v2.2 麗豪線 + 新田圍線 + 240m margin
G_STEP = 4.0
G_MIN_X = -2800.0
G_MAX_X = 280.0
G_MIN_Z = -900.0
G_MAX_Z = 1480.0
G_W = int(round((G_MAX_X - G_MIN_X) / G_STEP)) + 1
G_H = int(round((G_MAX_Z - G_MIN_Z) / G_STEP)) + 1

# LOD & texture budgets (tuned for crisp driving scenery + compact offline bundle)
TERRAIN_PATCH_NX = 5
TERRAIN_PATCH_NZ = 4
TERRAIN_CLOSE_M = 115.0
TERRAIN_MAX_M = 215.0
TERRAIN_TEX_CLOSE = 1024
TERRAIN_TEX_FAR = 512
TERRAIN_Q_CLOSE = 78
TERRAIN_Q_FAR = 68

INFRA_MAX_DIST_M = 95.0
INFRA_MIN_BIN_BYTES = 10000
INFRA_MAX_BIN_BYTES = 3500000
INFRA_MAX_IMG_BYTES = 4000000
INFRA_TEX_MAX = 512
INFRA_Q = 72

# Open3Dhk F1 Individualised CAD Buildings (clean watertight 3D architecture, zero melted trees!)
F1_BLDG_CLOSE_M = 95.0
F1_BLDG_MID_M = 175.0
F1_BLDG_MAX_DIST_M = 240.0
F1_BLDG_TEX_CLOSE = 1024
F1_BLDG_TEX_MID = 512
F1_BLDG_TEX_FAR = 256
F1_BLDG_Q_CLOSE = 80
F1_BLDG_Q_MID = 74
F1_BLDG_Q_FAR = 68
F1_BLDG_MAX_BIN_BYTES = 4500000
F1_BLDG_MAX_IMG_BYTES = 18000000

L18_DIST_M = 65.0
L17_DIST_M = 135.0
L16_DIST_M = 195.0
L18_TARGET_GE = 4.0
L17_TARGET_GE = 8.0
L16_TARGET_GE = 16.0
TEX_MAX_L18 = 768
TEX_MAX_L17 = 576
TEX_MAX_L16 = 448
JPEG_Q_L18 = 74
JPEG_Q_L17 = 68
JPEG_Q_L16 = 62
MIN_TILE_BLDG_TRIS = 24
TARGET_CHUNK_MB = 8.0

F1_QUERY_URL = (
    "https://portal.csdi.gov.hk/server/rest/services/common/"
    "landsd_rcd_1671676915450_88604/FeatureServer/0/query"
)
F2_QUERY_URL = (
    "https://portal.csdi.gov.hk/server/rest/services/common/"
    "landsd_rcd_1671677054006_62261/FeatureServer/0/query"
)


def hk_to_v22(e, n):
    u = e - E0_V22
    v = n - N0_V22
    return (AX[0] * u + AX[1] * v + AX[2], AZ[0] * u + AZ[1] * v + AZ[2])


# ---------------------------------------------------------------------------
# Exact 1mm-verified WGS84 ECEF -> HK1980 (E, N) -> v2.2 local (lx, wy_mPD, lz)
# ---------------------------------------------------------------------------
_A_H = 6378388.0
_F_H = 1.0 / 297.0
_E2_H = 2.0 * _F_H - _F_H * _F_H
_LAT0_H = math.radians(22.0 + 18.0 / 60.0 + 43.68 / 3600.0)
_LON0_H = math.radians(114.0 + 10.0 / 60.0 + 42.80 / 3600.0)
_E0_TM = 836694.05
_N0_TM = 819069.80
_A0_M = 1.0 - _E2_H / 4.0 - 3.0 * _E2_H**2 / 64.0 - 5.0 * _E2_H**3 / 256.0
_A2_M = 3.0 / 8.0 * (_E2_H + _E2_H**2 / 4.0 + 15.0 * _E2_H**3 / 128.0)
_A4_M = 15.0 / 256.0 * (_E2_H**2 + 3.0 * _E2_H**3 / 4.0)
_A6_M = 35.0 * _E2_H**3 / 3072.0
_M0_H = _A_H * (_A0_M * _LAT0_H - _A2_M * math.sin(2 * _LAT0_H) + _A4_M * math.sin(4 * _LAT0_H) - _A6_M * math.sin(6 * _LAT0_H))
_H_S = 1.0 + 1.094246e-6
_H_RX = math.radians(0.067753 / 3600.0)
_H_RY = math.radians(-2.243649 / 3600.0)
_H_RZ = math.radians(-1.158827 / 3600.0)
_A_W = 6378137.0
_F_W = 1.0 / 298.257223563
_E2_W = 2.0 * _F_W - _F_W * _F_W


def ecef_to_v22(X, Y, Z):
    """Exact WGS84 ECEF (meters) -> v2.2 local (lx, wy_mPD, lz)."""
    p_w = math.hypot(X, Y)
    lat_w = math.atan2(Z, p_w * (1.0 - _E2_W))
    for _ in range(3):
        sw = math.sin(lat_w)
        Nw = _A_W / math.sqrt(1.0 - _E2_W * sw * sw)
        lat_w = math.atan2(Z + _E2_W * Nw * sw, p_w)
    sw = math.sin(lat_w)
    cw = math.cos(lat_w)
    Nw = _A_W / math.sqrt(1.0 - _E2_W * sw * sw)
    h_wgs84 = (p_w / cw) - Nw
    wy_mpd = h_wgs84 + WGS84_TO_HKPD_M

    Xh = 162.619 + _H_S * (X + _H_RZ * Y - _H_RY * Z)
    Yh = 276.959 + _H_S * (-_H_RZ * X + Y + _H_RX * Z)
    Zh = 161.764 + _H_S * (_H_RY * X - _H_RX * Y + Z)
    lon_h = math.atan2(Yh, Xh)
    p_h = math.hypot(Xh, Yh)
    lat_h = math.atan2(Zh, p_h * (1.0 - _E2_H))
    for _ in range(4):
        sh = math.sin(lat_h)
        Nh = _A_H / math.sqrt(1.0 - _E2_H * sh * sh)
        lat_h = math.atan2(Zh + _E2_H * Nh * sh, p_h)
    M = _A_H * (_A0_M * lat_h - _A2_M * math.sin(2 * lat_h) + _A4_M * math.sin(4 * lat_h) - _A6_M * math.sin(6 * lat_h))
    sh, ch, th = math.sin(lat_h), math.cos(lat_h), math.tan(lat_h)
    nu = _A_H / math.sqrt(1.0 - _E2_H * sh * sh)
    rho = _A_H * (1.0 - _E2_H) / (1.0 - _E2_H * sh * sh) ** 1.5
    psi = nu / rho
    dl = lon_h - _LON0_H
    dl2 = dl * dl
    E = _E0_TM + nu * (dl * ch + dl * dl2 * ch**3 * (psi - th * th) / 6.0)
    N = _N0_TM + (M - _M0_H) + nu * sh * ch * dl2 * 0.5
    lx, lz = hk_to_v22(E, N)
    return (lx, wy_mpd, lz)


# ---------------------------------------------------------------------------
# Persistent HTTPS Range-Request ZIP Client
# ---------------------------------------------------------------------------
class RangeHttpClient:
    def __init__(self, url):
        p = urllib.parse.urlsplit(url)
        self.scheme = p.scheme
        self.host = p.netloc
        self.path = p.path + (("?" + p.query) if p.query else "")
        self.conn = None

    def _connect(self):
        if self.conn is not None:
            try:
                self.conn.close()
            except Exception:
                pass
        if self.scheme == "https":
            self.conn = http.client.HTTPSConnection(self.host, timeout=45, context=ssl.create_default_context())
        else:
            self.conn = http.client.HTTPConnection(self.host, timeout=45)

    def head_size(self):
        for attempt in range(4):
            try:
                if self.conn is None:
                    self._connect()
                self.conn.request("HEAD", self.path, headers={"User-Agent": "HKBusSim-Open3Dhk/2.4"})
                resp = self.conn.getresponse()
                resp.read()
                if resp.status == 200:
                    return int(resp.getheader("Content-Length", "0"))
                raise RuntimeError(f"HEAD HTTP {resp.status}")
            except Exception:
                self._connect()
                if attempt == 3:
                    raise
                time.sleep(0.5 * (attempt + 1))

    def fetch_range(self, start, end):
        for attempt in range(4):
            try:
                if self.conn is None:
                    self._connect()
                self.conn.request(
                    "GET",
                    self.path,
                    headers={"Range": f"bytes={start}-{end}", "User-Agent": "HKBusSim-Open3Dhk/2.4"},
                )
                resp = self.conn.getresponse()
                body = resp.read()
                if resp.status in (200, 206):
                    return body
                raise RuntimeError(f"Range HTTP {resp.status}")
            except Exception:
                self._connect()
                if attempt == 3:
                    raise
                time.sleep(0.6 * (attempt + 1))

    def close(self):
        if self.conn is not None:
            try:
                self.conn.close()
            except Exception:
                pass
            self.conn = None


def read_zip_directory(url):
    client = RangeHttpClient(url)
    try:
        total = client.head_size()
        tail_sz = min(65536, total)
        tail = client.fetch_range(total - tail_sz, total - 1)
        eocd = tail.rfind(b"PK\x05\x06")
        if eocd < 0:
            raise RuntimeError("No ZIP EOCD found")
        cd_size, cd_off = struct.unpack_from("<II", tail, eocd + 12)
        if cd_off == 0xFFFFFFFF or cd_size == 0xFFFFFFFF:
            loc64 = tail.rfind(b"PK\x06\x07")
            eocd64_off = struct.unpack_from("<Q", tail, loc64 + 8)[0]
            e64 = client.fetch_range(eocd64_off, eocd64_off + 56)
            cd_size, cd_off = struct.unpack_from("<QQ", e64, 40)
        cd = client.fetch_range(cd_off, cd_off + cd_size - 1)
        entries = {}
        pos = 0
        while pos + 46 <= len(cd) and cd[pos : pos + 4] == b"PK\x01\x02":
            comp_m = struct.unpack_from("<H", cd, pos + 10)[0]
            comp_sz, uncomp_sz = struct.unpack_from("<II", cd, pos + 20)
            nlen, xlen, clen = struct.unpack_from("<HHH", cd, pos + 28)
            lh_off = struct.unpack_from("<I", cd, pos + 42)[0]
            name = cd[pos + 46 : pos + 46 + nlen].decode("utf-8", errors="ignore")
            if comp_sz == 0xFFFFFFFF or uncomp_sz == 0xFFFFFFFF or lh_off == 0xFFFFFFFF:
                ex = cd[pos + 46 + nlen : pos + 46 + nlen + xlen]
                ep = 0
                while ep + 4 <= len(ex):
                    hid, hsz = struct.unpack_from("<HH", ex, ep)
                    if hid == 0x0001:
                        off64 = ep + 4
                        if uncomp_sz == 0xFFFFFFFF:
                            uncomp_sz = struct.unpack_from("<Q", ex, off64)[0]
                            off64 += 8
                        if comp_sz == 0xFFFFFFFF:
                            comp_sz = struct.unpack_from("<Q", ex, off64)[0]
                            off64 += 8
                        if lh_off == 0xFFFFFFFF:
                            lh_off = struct.unpack_from("<Q", ex, off64)[0]
                        break
                    ep += 4 + hsz
            entries[name] = (lh_off, comp_m, comp_sz, uncomp_sz)
            pos += 46 + nlen + xlen + clen
        return total, entries
    finally:
        client.close()


def extract_zip_entry(client, entries, name):
    lh_off, comp_m, comp_sz, _ = entries[name]
    raw = client.fetch_range(lh_off, lh_off + 30 + len(name) + 256 + comp_sz)
    ln, lx = struct.unpack_from("<HH", raw, 26)
    data = raw[30 + ln + lx : 30 + ln + lx + comp_sz]
    return zlib.decompress(data, -15) if comp_m == 8 else data


# ---------------------------------------------------------------------------
# Load v2.2 Exact OSM Exam Routes (with real carriageway half-widths) & Footprints
# ---------------------------------------------------------------------------
def get_v22_lane_w(way):
    fl = way.get("fl") or 2
    ol = way.get("ol") or 0
    tot = fl + ol
    hw = way.get("hw", "")
    j = way.get("j", "")
    if hw == "primary_link" and fl == 1:
        return 4.20
    if j == "roundabout" or (hw == "primary_link" and fl == 2):
        return 3.55
    if ol > 0 and tot >= 4:
        return 3.20
    if tot >= 4:
        return 3.15
    return 3.30


def load_v22_routes_and_footprints():
    node_code = (
        'const fs=require("fs"),vm=require("vm"),sb={window:{}};vm.createContext(sb);'
        'vm.runInContext(fs.readFileSync("src/renderer/shatin-osm-routes.js","utf8"),sb);'
        'console.log(JSON.stringify(sb.window.SHATIN_OSM_ROUTES));'
    )
    osm = json.loads(subprocess.check_output(["node", "-e", node_code], cwd=REPO_DIR).decode("utf-8"))

    # Sample every 3.5m along v2.2 laiho + suntinwai ways, carrying each way's exact halfW!
    rpts = []  # (lx, lz, halfW)
    for rkey in ("laiho", "suntinwai"):
        for w in osm.get(rkey, []):
            fl = w.get("fl") or 2
            ol = w.get("ol") or 0
            hw = max(4.2, ((fl + ol) * get_v22_lane_w(w)) * 0.5)
            pts = w["pts"]
            for i in range(len(pts) - 1):
                x1, z1 = pts[i]
                x2, z2 = pts[i + 1]
                seg_l = math.hypot(x2 - x1, z2 - z1)
                steps = max(1, int(math.ceil(seg_l / 3.5)))
                for s in range(steps + 1):
                    t = s / steps
                    rpts.append((x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, hw))

    # Also add Sun Tin Wai roundabout circle samples so roundabout clearance is exact
    rb_x, rb_z, rb_r = -2344.0, 1143.0, 16.0
    for k in range(36):
        ang = (2.0 * math.pi * k) / 36.0
        rpts.append((rb_x + math.cos(ang) * rb_r, rb_z + math.sin(ang) * rb_r, 8.0))

    cell = 30.0
    rgrid = {}
    for rx, rz, hw in rpts:
        rgrid.setdefault((int(rx // cell), int(rz // cell)), []).append((rx, rz, hw))

    def dist_to_route(x, z, max_r):
        rad = int(math.ceil(max_r / cell))
        cx, cz = int(x // cell), int(z // cell)
        best2 = max_r * max_r
        for dx in range(-rad, rad + 1):
            for dz in range(-rad, rad + 1):
                for rx, rz, _ in rgrid.get((cx + dx, cz + dz), ()):
                    d2 = (x - rx) ** 2 + (z - rz) ** 2
                    if d2 < best2:
                        best2 = d2
        return math.sqrt(best2)

    def dist_beyond_road_edge(x, z, max_r=60.0):
        rad = int(math.ceil((max_r + 14.0) / cell))
        cx, cz = int(x // cell), int(z // cell)
        best = max_r
        for dx in range(-rad, rad + 1):
            for dz in range(-rad, rad + 1):
                for rx, rz, hw in rgrid.get((cx + dx, cz + dz), ()):
                    d = math.hypot(x - rx, z - rz) - hw
                    if d < best:
                        best = d
                        if best <= 0.0:
                            return 0.0
        return max(0.0, best)

    # Transform all 1,331 native HK1980 1:1000 surveyed building footprints into v2.2 local coords
    fp_data = json.load(open(FOOTPRINTS_JSON, encoding="utf-8"))
    polys_v22 = [
        [hk_to_v22(p[0] + E0_V3, N0_V3 - p[1]) for p in poly]
        for poly in fp_data["polys"]
    ]
    return rpts, dist_to_route, dist_beyond_road_edge, polys_v22


# ---------------------------------------------------------------------------
# Fast 1.0m Rasterized Building, Core, Tree-Exclusion & Road Clearance Mask
# ---------------------------------------------------------------------------
def build_v22_mask(rpts, polys_v22):
    step = 1.0
    min_x, max_x = G_MIN_X, G_MAX_X
    min_z, max_z = G_MIN_Z, G_MAX_Z
    mw = int(math.ceil((max_x - min_x) / step)) + 1
    mh = int(math.ceil((max_z - min_z) / step)) + 1
    mask = bytearray(mw * mh)

    # Bit 2 = v2.2 physical asphalt carriageway + 0.8m kerb clearance
    for rx, rz, hw in rpts:
        clr = hw + 0.8
        rad = int(math.ceil(clr / step))
        r2 = clr * clr
        gx0 = int((rx - min_x) / step)
        gz0 = int((rz - min_z) / step)
        for dz in range(-rad, rad + 1):
            gz = gz0 + dz
            if not (0 <= gz < mh):
                continue
            row = gz * mw
            for dx in range(-rad, rad + 1):
                gx = gx0 + dx
                if 0 <= gx < mw and (dx * step) ** 2 + (dz * step) ** 2 <= r2:
                    mask[row + gx] |= 2

    # Classify polygons: real buildings (>=55m²) + attached annexes (<55m² within 5m of a real building).
    # Only truly ISOLATED tiny roadside shelters/kiosks (<55m², >5m from any building) are skipped from Bit 8/16
    # because in F2 aerial photogrammetry they are usually buried under giant overhanging banyan tree blobs.
    poly_meta = []
    real_boxes = []
    for poly in polys_v22:
        n = len(poly)
        if n < 3:
            continue
        area2 = 0.0
        for i in range(n):
            xi, zi = poly[i]
            xj, zj = poly[(i + 1) % n]
            area2 += xi * zj - xj * zi
        poly_area = abs(area2) * 0.5
        xs = [p[0] for p in poly]
        zs = [p[1] for p in poly]
        x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
        is_big = poly_area >= 55.0
        if is_big:
            real_boxes.append((x0 - 5.0, x1 + 5.0, z0 - 5.0, z1 + 5.0))
        poly_meta.append((poly, x0, x1, z0, z1, is_big))

    # Bit 16 = Watertight building core (±1.0m around real buildings + attached annexes -> NEVER color-trimmed!)
    # Bit 8  = Solid building facade/eaves envelope (±2.0m, matching v24c solid coverage!)
    # Bit 32 = 5.5m building exclusion zone so our 520 clean 3D street trees NEVER mix with buildings!
    bgrid = set()
    raw_bldg_cells = []
    all_struct_cells = []
    for poly, x0, x1, z0, z1, is_big in poly_meta:
        is_real_bldg = is_big
        if not is_real_bldg:
            # Keep small annexes / lobbies / porches attached to a real building (prevents missing facade chunks!)
            for bx0, bx1, bz0, bz1 in real_boxes:
                if x1 >= bx0 and x0 <= bx1 and z1 >= bz0 and z0 <= bz1:
                    is_real_bldg = True
                    break

        n = len(poly)
        gx0 = max(3, int(math.floor((x0 - min_x) / step)))
        gx1 = min(mw - 4, int(math.ceil((x1 - min_x) / step)))
        gz0 = max(3, int(math.floor((z0 - min_z) / step)))
        gz1 = min(mh - 4, int(math.ceil((z1 - min_z) / step)))
        for gz in range(gz0, gz1 + 1):
            pz = min_z + (gz + 0.5) * step
            xs_hit = []
            j = n - 1
            for i in range(n):
                xi, zi = poly[i]
                xj, zj = poly[j]
                if (zi > pz) != (zj > pz):
                    xs_hit.append(xi + (pz - zi) * (xj - xi) / (zj - zi))
                j = i
            xs_hit.sort()
            row = gz * mw
            for k in range(0, len(xs_hit) - 1, 2):
                ia = max(3, int(math.floor((xs_hit[k] - min_x) / step)))
                ib = min(mw - 4, int(math.ceil((xs_hit[k + 1] - min_x) / step)))
                for gx in range(ia, ib + 1):
                    idx = row + gx
                    if is_real_bldg:
                        if not (mask[idx] & 16):
                            mask[idx] |= 16 | 8
                            raw_bldg_cells.append((gx, gz))
                        bgrid.add((int((min_x + gx * step) // 40), int(pz // 40)))
                    if not (mask[idx] & 32):
                        mask[idx] |= 32
                        all_struct_cells.append((gx, gz))

    # Dilate Bit 16 by ±1.0m (solid watertight facade/balcony core) & Bit 8 by ±2.0m (full eaves/podium coverage)
    bldg_perim = [
        (gx, gz) for (gx, gz) in raw_bldg_cells
        if not (
            (mask[gz * mw + gx - 1] & 16) and (mask[gz * mw + gx + 1] & 16)
            and (mask[(gz - 1) * mw + gx] & 16) and (mask[(gz + 1) * mw + gx] & 16)
        )
    ]
    for gx, gz in bldg_perim:
        for dz in range(-2, 3):
            ngz = gz + dz
            if not (0 <= ngz < mh):
                continue
            nrow = ngz * mw
            for dx in range(-2, 3):
                ngx = gx + dx
                if 0 <= ngx < mw:
                    d2 = dx * dx + dz * dz
                    if d2 <= 2:
                        mask[nrow + ngx] |= 16 | 8
                    elif d2 <= 5:
                        mask[nrow + ngx] |= 8

    # Expand Bit 32 = 5.5m building exclusion halo around every perimeter cell so 3D street trees stay clear of ALL facades
    perim_cells = [
        (gx, gz) for (gx, gz) in all_struct_cells
        if not (
            (mask[gz * mw + gx - 1] & 32) and (mask[gz * mw + gx + 1] & 32)
            and (mask[(gz - 1) * mw + gx] & 32) and (mask[(gz + 1) * mw + gx] & 32)
        )
    ]
    for gx, gz in perim_cells:
        for dz in range(-5, 6):
            ngz = gz + dz
            if not (0 <= ngz < mh):
                continue
            nrow = ngz * mw
            for dx in range(-5, 6):
                ngx = gx + dx
                if 0 <= ngx < mw and dx * dx + dz * dz <= 30:
                    mask[nrow + ngx] |= 32

    return {"step": step, "min_x": min_x, "min_z": min_z, "w": mw, "h": mh, "buf": mask, "bgrid": bgrid}


# ---------------------------------------------------------------------------
# glTF Binary Accessor Helpers & Unified GLB Packer
# ---------------------------------------------------------------------------
def read_accessor_vec(gltf, bin_data, acc_idx):
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    comp = acc["componentType"]
    atype = acc["type"]
    count = acc["count"]
    stride = bv.get("byteStride") or 0
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[atype]
    fmt_c = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}[comp]
    csz = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}[comp]
    elem_sz = ncomp * csz
    if stride == 0 or stride == elem_sz:
        raw = struct.unpack_from(f"<{count * ncomp}{fmt_c}", bin_data, off)
        if ncomp == 1:
            return list(raw)
        return [raw[i : i + ncomp] for i in range(0, len(raw), ncomp)]
    out = []
    st = struct.Struct(f"<{ncomp}{fmt_c}")
    for i in range(count):
        v = st.unpack_from(bin_data, off + i * stride)
        out.append(v[0] if ncomp == 1 else v)
    return out


def pad4(buf):
    rem = len(buf) % 4
    return buf + (b"\x00" * (4 - rem) if rem else b"")


def write_glb_chunk(items, out_path, double_sided=False):
    bin_parts = []
    bin_len = 0
    buffer_views = []
    accessors = []
    images = []
    textures = []
    materials = []
    meshes = []
    nodes = []
    img_cache = {}

    def add_bv(data_bytes, target=None):
        nonlocal bin_len
        while bin_len % 4 != 0:
            bin_parts.append(b"\x00")
            bin_len += 1
        off = bin_len
        bin_parts.append(data_bytes)
        bin_len += len(data_bytes)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data_bytes)}
        if target is not None:
            bv["target"] = target
        idx = len(buffer_views)
        buffer_views.append(bv)
        return idx

    def get_mat(img_bytes):
        key = id(img_bytes)
        if key in img_cache:
            return img_cache[key]
        bv_i = add_bv(img_bytes)
        img_i = len(images)
        images.append({"bufferView": bv_i, "mimeType": "image/jpeg"})
        tex_i = len(textures)
        textures.append({"sampler": 0, "source": img_i})
        mat_i = len(materials)
        m = {
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": tex_i},
                "metallicFactor": 0.0,
                "roughnessFactor": 0.95,
            }
        }
        if double_sided:
            m["doubleSided"] = True
        materials.append(m)
        img_cache[key] = mat_i
        return mat_i

    for item in items:
        m_prims = []
        for p in item["prims"]:
            verts = p["verts"]
            uvs = p["uvs"]
            idxs = p["indices"]
            if not verts or not idxs:
                continue
            pos_arr = array.array("f")
            uv_arr = array.array("f")
            min_v = [1e18, 1e18, 1e18]
            max_v = [-1e18, -1e18, -1e18]
            for (vx, vy, vz), (u, v) in zip(verts, uvs):
                pos_arr.extend((vx, vy, vz))
                uv_arr.extend((u, v))
                if vx < min_v[0]: min_v[0] = vx
                if vy < min_v[1]: min_v[1] = vy
                if vz < min_v[2]: min_v[2] = vz
                if vx > max_v[0]: max_v[0] = vx
                if vy > max_v[1]: max_v[1] = vy
                if vz > max_v[2]: max_v[2] = vz

            use_u32 = len(verts) > 65535
            idx_arr = array.array("I" if use_u32 else "H", idxs)
            bv_pos = add_bv(pos_arr.tobytes(), 34962)
            bv_uv = add_bv(uv_arr.tobytes(), 34962)
            bv_idx = add_bv(idx_arr.tobytes(), 34963)

            acc_pos = len(accessors)
            accessors.append({
                "bufferView": bv_pos, "componentType": 5126, "count": len(verts), "type": "VEC3",
                "min": min_v, "max": max_v,
            })
            acc_uv = len(accessors)
            accessors.append({"bufferView": bv_uv, "componentType": 5126, "count": len(uvs), "type": "VEC2"})
            acc_idx = len(accessors)
            accessors.append({
                "bufferView": bv_idx, "componentType": 5125 if use_u32 else 5123,
                "count": len(idxs), "type": "SCALAR",
            })
            mat_i = get_mat(p["img_bytes"])
            m_prims.append({
                "attributes": {"POSITION": acc_pos, "TEXCOORD_0": acc_uv},
                "indices": acc_idx,
                "material": mat_i,
            })
        if m_prims:
            mi = len(meshes)
            meshes.append({"name": item["name"], "primitives": m_prims})
            nodes.append({"name": item["name"], "mesh": mi})

    bin_blob = pad4(b"".join(bin_parts))
    doc = {
        "asset": {"version": "2.0", "generator": "HKBusSim-Open3Dhk-v22/2.4"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "textures": textures,
        "images": images,
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_blob)}],
    }
    json_blob = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    while len(json_blob) % 4 != 0:
        json_blob += b" "

    total_len = 12 + 8 + len(json_blob) + 8 + len(bin_blob)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(json_blob), 0x4E4F534A))
        f.write(json_blob)
        f.write(struct.pack("<II", len(bin_blob), 0x004E4942))
        f.write(bin_blob)
    return total_len


def chunk_and_write(items, prefix, double_sided=False):
    items.sort(key=lambda t: (int(t.get("cx", 0) // 350), t.get("cz", 0)))
    target_bytes = int(TARGET_CHUNK_MB * 1024 * 1024)
    chunks, cur, cur_est = [], [], 0
    for it in items:
        uniq = {id(p["img_bytes"]): len(p["img_bytes"]) for p in it["prims"]}
        est = sum(len(p["verts"]) * 20 + len(p["indices"]) * 2 for p in it["prims"]) + sum(uniq.values()) + 2048
        if cur and cur_est + est > target_bytes:
            chunks.append(cur)
            cur, cur_est = [], 0
        cur.append(it)
        cur_est += est
    if cur:
        chunks.append(cur)

    meta = []
    tot_b = 0
    for ci, ch in enumerate(chunks):
        fname = f"{prefix}-{ci + 1:02d}.glb"
        sz = write_glb_chunk(ch, os.path.join(ASSETS_DIR, fname), double_sided=double_sided)
        tot_b += sz
        meta.append({"file": fname, "count": len(ch), "bytes": sz})
        print(f"  Wrote {fname}: {len(ch)} meshes, {sz / 1048576:.2f} MB", flush=True)
    return meta, tot_b


def recompress_image(raw_bytes, max_px, quality):
    im = Image.open(io.BytesIO(raw_bytes))
    if im.mode != "RGB":
        im = im.convert("RGB")
    w, h = im.size
    if max(w, h) > max_px:
        scale = max_px / float(max(w, h))
        im = im.resize((max(4, int(round(w * scale))), max(4, int(round(h * scale)))), Image.BILINEAR)
    out = io.BytesIO()
    im.save(out, format="JPEG", quality=quality)
    return out.getvalue()


def recompress_image_with_probe(raw_bytes, max_px, quality, probe_px=128):
    """Decode once -> return (jpeg_bytes, rgb_probe_bytes, pw, ph) for O(1) foliage-color lookup."""
    im = Image.open(io.BytesIO(raw_bytes))
    if im.mode != "RGB":
        im = im.convert("RGB")
    w, h = im.size
    if max(w, h) > max_px:
        scale = max_px / float(max(w, h))
        im = im.resize((max(4, int(round(w * scale))), max(4, int(round(h * scale)))), Image.BILINEAR)
    out = io.BytesIO()
    im.save(out, format="JPEG", quality=quality)
    w2, h2 = im.size
    if max(w2, h2) > probe_px:
        ps = probe_px / float(max(w2, h2))
        pr = im.resize((max(4, int(round(w2 * ps))), max(4, int(round(h2 * ps)))), Image.BILINEAR)
    else:
        pr = im
    pw, ph = pr.size
    rgb = pr.tobytes()
    return out.getvalue(), rgb, pw, ph


def is_foliage_rgb(r, g, b):
    """Detect unmistakable HK Open3Dhk tree canopy foliage (strong chlorophyll/olive green, never dark glass/shadows)."""
    return g >= 48 and g < 162 and b < 112 and (g - b) >= 14 and g >= r + 3 and (2 * g - r - b) >= 18


def query_sheets(query_url, field_url, rpts, margin_m=25.0):
    qs = urllib.parse.urlencode({
        "geometry": "836750,825200,840100,828050",
        "geometryType": "esriGeometryEnvelope",
        "inSR": "2326",
        "spatialRel": "esriSpatialRelIntersects",
        "outFields": f"SHEETNO,{field_url}",
        "returnGeometry": "true",
        "outSR": "2326",
        "f": "json",
    })
    j = json.loads(urllib.request.urlopen(query_url + "?" + qs, timeout=25).read())
    sheets = []
    for feat in j.get("features", []):
        a = feat["attributes"]
        sno = a["SHEETNO"]
        zurl = a.get(field_url)
        if not zurl:
            continue
        ring = feat["geometry"]["rings"][0]
        v22_pts = [hk_to_v22(p[0], p[1]) for p in ring]
        min_x = min(p[0] for p in v22_pts)
        max_x = max(p[0] for p in v22_pts)
        min_z = min(p[1] for p in v22_pts)
        max_z = max(p[1] for p in v22_pts)
        if any((min_x - margin_m <= rx <= max_x + margin_m and min_z - margin_m <= rz <= max_z + margin_m) for rx, rz, _ in rpts):
            sheets.append((sno, zurl, min_x, max_x, min_z, max_z))
    sheets.sort()
    return sheets


# ---------------------------------------------------------------------------
# LAYER 1 & 2: Fetch Open3Dhk F1 Sheet (Fixed-UV TERRAIN(TB) + INFRASTRUCTURE)
# ---------------------------------------------------------------------------
def process_f1_sheet_raw_mpd(sheet_info, dist_to_route):
    """Extract terrain patches & infra with (lx, H_mPD, lz) in v2.2 coords before vertical blending."""
    ts0 = time.time()
    sno, zurl, _, _, _, _ = sheet_info
    _, entries = read_zip_directory(zurl)
    client = RangeHttpClient(zurl)
    terrain_items = []
    infra_items = []
    g_acc = {}
    dl_bytes = 0

    try:
        t_gltfs = [k for k in entries if k.startswith("TERRAIN(TB)/") and k.endswith(".gltf")]
        for t_gltf_name in t_gltfs:
            prefix = t_gltf_name.rsplit("/", 1)[0] + "/"
            g_raw = extract_zip_entry(client, entries, t_gltf_name)
            dl_bytes += len(g_raw)
            g = json.loads(g_raw)
            b_raw = extract_zip_entry(client, entries, prefix + g["buffers"][0]["uri"])
            i_raw = extract_zip_entry(client, entries, prefix + g["images"][0]["uri"])
            dl_bytes += len(b_raw) + len(i_raw)

            mat = g["nodes"][0].get("matrix", [1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1])
            cx_e, cy_mpd, cz_neg_n = mat[12], mat[13], mat[14]

            prim = g["meshes"][0]["primitives"][0]
            pos_raw = read_accessor_vec(g, b_raw, prim["attributes"]["POSITION"])
            idx_raw = read_accessor_vec(g, b_raw, prim["indices"])
            del b_raw

            w_verts = []
            ortho_uv = []
            inv_g = 1.0 / G_STEP
            for vx, vy, vz in pos_raw:
                e = vx + cx_e
                n = vy - cz_neg_n
                h_mpd = vz + cy_mpd
                lx, lz = hk_to_v22(e, n)
                w_verts.append((lx, h_mpd, lz))
                # Exact analytic orthographic UV (0 border wrap-around corruption!)
                ortho_uv.append((
                    max(0.0, min(1.0, (vx + 375.0) / 750.0)),
                    max(0.0, min(1.0, (300.0 - vy) / 600.0)),
                ))
                gx = int(round((lx - G_MIN_X) * inv_g))
                gz = int(round((lz - G_MIN_Z) * inv_g))
                if 0 <= gx < G_W and 0 <= gz < G_H:
                    k = gz * G_W + gx
                    acc = g_acc.get(k)
                    if acc is None:
                        g_acc[k] = [h_mpd, 1]
                    else:
                        acc[0] += h_mpd
                        acc[1] += 1

            patch_tris = {}
            for t in range(0, len(idx_raw) - 2, 3):
                i0, i1, i2 = idx_raw[t], idx_raw[t + 1], idx_raw[t + 2]
                v0, v1, v2 = pos_raw[i0], pos_raw[i1], pos_raw[i2]
                mx = (v0[0] + v1[0] + v2[0]) / 3.0
                my = (v0[1] + v1[1] + v2[1]) / 3.0
                px = max(0, min(TERRAIN_PATCH_NX - 1, int((mx + 375.0) / (750.0 / TERRAIN_PATCH_NX))))
                pz = max(0, min(TERRAIN_PATCH_NZ - 1, int((my + 300.0) / (600.0 / TERRAIN_PATCH_NZ))))
                patch_tris.setdefault((px, pz), []).append((i0, i1, i2))
            del pos_raw, idx_raw

            with PIL_SEM:
                im_full = Image.open(io.BytesIO(i_raw))
                if im_full.mode != "RGB":
                    im_full = im_full.convert("RGB")
                iw, ih = im_full.size
                del i_raw

                for (px, pz), tris in patch_tris.items():
                    pe = (px + 0.5) * (750.0 / TERRAIN_PATCH_NX) - 375.0 + cx_e
                    pn = (pz + 0.5) * (600.0 / TERRAIN_PATCH_NZ) - 300.0 - cz_neg_n
                    pw_x, pw_z = hk_to_v22(pe, pn)
                    d_route = dist_to_route(pw_x, pw_z, TERRAIN_MAX_M + 10.0)
                    if d_route > TERRAIN_MAX_M:
                        continue

                    remap = {}
                    p_verts = []
                    p_uvs_orig = []
                    p_idxs = []
                    u_min, u_max = 1e9, -1e9
                    v_min, v_max = 1e9, -1e9
                    for i0, i1, i2 in tris:
                        for oi in (i0, i1, i2):
                            ni = remap.get(oi)
                            if ni is None:
                                ni = len(p_verts)
                                remap[oi] = ni
                                p_verts.append(w_verts[oi])
                                uu, vv = ortho_uv[oi]
                                p_uvs_orig.append((uu, vv))
                                if uu < u_min: u_min = uu
                                if uu > u_max: u_max = uu
                                if vv < v_min: v_min = vv
                                if vv > v_max: v_max = vv
                            p_idxs.append(ni)

                    if u_max - u_min < 1e-5 or v_max - v_min < 1e-5:
                        continue
                    x0 = max(0, int(math.floor(u_min * iw)) - 4)
                    y0 = max(0, int(math.floor(v_min * ih)) - 4)
                    x1 = min(iw, int(math.ceil(u_max * iw)) + 4)
                    y1 = min(ih, int(math.ceil(v_max * ih)) + 4)
                    if x1 - x0 < 8 or y1 - y0 < 8:
                        continue

                    cu0, cu1 = x0 / float(iw), x1 / float(iw)
                    cv0, cv1 = y0 / float(ih), y1 / float(ih)
                    du, dv = cu1 - cu0, cv1 - cv0
                    p_uvs = [((u - cu0) / du, (v - cv0) / dv) for (u, v) in p_uvs_orig]

                    crop = im_full.crop((x0, y0, x1, y1))
                    is_close = d_route <= TERRAIN_CLOSE_M
                    target_px = TERRAIN_TEX_CLOSE if is_close else TERRAIN_TEX_FAR
                    q = TERRAIN_Q_CLOSE if is_close else TERRAIN_Q_FAR
                    cw, ch = crop.size
                    if max(cw, ch) > target_px:
                        sc = target_px / float(max(cw, ch))
                        crop = crop.resize((max(4, int(round(cw * sc))), max(4, int(round(ch * sc)))), Image.BILINEAR)
                    if is_close:
                        crop = ImageEnhance.Brightness(crop).enhance(1.06)
                    buf_jpg = io.BytesIO()
                    crop.save(buf_jpg, format="JPEG", quality=q)
                    crop.close()
                    terrain_items.append({
                        "name": f"T_{sno}_{px}_{pz}",
                        "cx": pw_x,
                        "cz": pw_z,
                        "prims": [{"verts": p_verts, "uvs": p_uvs, "indices": p_idxs, "img_bytes": buf_jpg.getvalue()}],
                    })
                im_full.close()
                del im_full
            del w_verts, ortho_uv, patch_tris

        # ---- 2. Individualised INFRASTRUCTURE/* ----
        infra_gltfs = [k for k in entries if k.startswith("INFRASTRUCTURE/I") and k.endswith(".gltf")]
        for i_gltf_name in infra_gltfs:
            folder = i_gltf_name.split("/")[1]
            bin_guess = i_gltf_name[:-5] + ".bin"
            if bin_guess in entries:
                bsz = entries[bin_guess][3]
                if bsz < INFRA_MIN_BIN_BYTES or bsz > INFRA_MAX_BIN_BYTES:
                    continue
            m_id = re.match(r"^I(\d{5})(\d{5})", folder)
            if m_id:
                ae, an = 800000.0 + int(m_id.group(1)), 800000.0 + int(m_id.group(2))
                alx, alz = hk_to_v22(ae, an)
                if dist_to_route(alx, alz, INFRA_MAX_DIST_M + 45.0) > INFRA_MAX_DIST_M + 45.0:
                    continue
            prefix = i_gltf_name.rsplit("/", 1)[0] + "/"
            g_raw = extract_zip_entry(client, entries, i_gltf_name)
            dl_bytes += len(g_raw)
            g = json.loads(g_raw)
            mat = g["nodes"][0].get("matrix", [1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1])
            cx_e, cy_mpd, cz_neg_n = mat[12], mat[13], mat[14]
            lx0, lz0 = hk_to_v22(cx_e, -cz_neg_n)
            if dist_to_route(lx0, lz0, INFRA_MAX_DIST_M + 20.0) > INFRA_MAX_DIST_M + 20.0:
                continue

            bin_name = prefix + g["buffers"][0]["uri"]
            if bin_name not in entries or entries[bin_name][3] > INFRA_MAX_BIN_BYTES:
                continue
            b_raw = extract_zip_entry(client, entries, bin_name)
            dl_bytes += len(b_raw)

            tex_cache = {}
            imgs_meta = g.get("images", [])
            texs_meta = g.get("textures", [])
            mats_meta = g.get("materials", [])

            def get_mat_img(mat_idx):
                if mat_idx in tex_cache:
                    return tex_cache[mat_idx]
                img_bytes = None
                if mat_idx is not None and mat_idx < len(mats_meta):
                    bct = mats_meta[mat_idx].get("pbrMetallicRoughness", {}).get("baseColorTexture")
                    if bct is not None:
                        ti = bct["index"]
                        if ti < len(texs_meta):
                            si = texs_meta[ti].get("source")
                            if si is not None and si < len(imgs_meta):
                                full_u = prefix + imgs_meta[si].get("uri", "")
                                if full_u in entries and entries[full_u][3] <= INFRA_MAX_IMG_BYTES:
                                    raw_im = extract_zip_entry(client, entries, full_u)
                                    img_bytes = recompress_image(raw_im, INFRA_TEX_MAX, INFRA_Q)
                if img_bytes is None:
                    im_c = Image.new("RGB", (8, 8), (155, 158, 162))
                    bo = io.BytesIO()
                    im_c.save(bo, format="JPEG", quality=75)
                    img_bytes = bo.getvalue()
                tex_cache[mat_idx] = img_bytes
                return img_bytes

            out_prims = []
            max_h, min_h = -1e9, 1e9
            for mesh in g.get("meshes", []):
                for prim in mesh.get("primitives", []):
                    attrs = prim.get("attributes", {})
                    if "POSITION" not in attrs or "indices" not in prim:
                        continue
                    pos_r = read_accessor_vec(g, b_raw, attrs["POSITION"])
                    uv_r = read_accessor_vec(g, b_raw, attrs["TEXCOORD_0"]) if "TEXCOORD_0" in attrs else [(0.5, 0.5)] * len(pos_r)
                    idx_r = read_accessor_vec(g, b_raw, prim["indices"])
                    verts_w = []
                    for vx, vy, vz in pos_r:
                        lx, lz = hk_to_v22(vx + cx_e, vy - cz_neg_n)
                        h_mpd = vz + cy_mpd
                        verts_w.append((lx, h_mpd, lz))
                        if h_mpd > max_h: max_h = h_mpd
                        if h_mpd < min_h: min_h = h_mpd
                    out_prims.append({
                        "verts": verts_w,
                        "uvs": [(max(0.0, min(1.0, u)), max(0.0, min(1.0, v))) for u, v in uv_r],
                        "indices": idx_r,
                        "img_bytes": get_mat_img(prim.get("material")),
                    })
            del b_raw
            if out_prims and (max_h - min_h) >= 2.2:
                infra_items.append({"name": f"I_{sno}_{folder}", "cx": lx0, "cz": lz0, "prims": out_prims})

        print(f"  [F1 {sno}] {len(terrain_items)} terrain patches, {len(infra_items)} infra ({dl_bytes/1048576:.1f} MB) in {time.time()-ts0:.1f}s", flush=True)
        return terrain_items, infra_items, g_acc
    finally:
        client.close()


def load_v3_cache_reprojected(v3_cache_dir):
    """Fast local helper: reproject cached v3.0 fixed-UV F1 pkl files into v2.2 local coords."""
    all_t, all_i, g_accs = [], [], []
    inv_g = 1.0 / G_STEP
    for fn in sorted(os.listdir(v3_cache_dir)):
        if not (fn.startswith("f1_") and fn.endswith(".pkl")):
            continue
        with open(os.path.join(v3_cache_dir, fn), "rb") as f:
            t_it, i_it, _hf_a, _br = pickle.load(f)
        g_acc = {}
        for item in t_it:
            new_prims = []
            for p in item["prims"]:
                nv = []
                for wx, wy, wz in p["verts"]:
                    lx, lz = hk_to_v22(wx + E0_V3, N0_V3 - wz)
                    nv.append((lx, wy, lz))
                    gx = int(round((lx - G_MIN_X) * inv_g))
                    gz = int(round((lz - G_MIN_Z) * inv_g))
                    if 0 <= gx < G_W and 0 <= gz < G_H:
                        k = gz * G_W + gx
                        acc = g_acc.get(k)
                        if acc is None:
                            g_acc[k] = [wy, 1]
                        else:
                            acc[0] += wy
                            acc[1] += 1
                # Downscale 1536px close patches to 1024px for compact v2.4 bundle
                im_b = recompress_image(p["img_bytes"], TERRAIN_TEX_CLOSE, TERRAIN_Q_CLOSE)
                new_prims.append({"verts": nv, "uvs": p["uvs"], "indices": p["indices"], "img_bytes": im_b})
            clx, clz = hk_to_v22(item["cx"] + E0_V3, N0_V3 - item["cz"])
            all_t.append({"name": item["name"], "cx": clx, "cz": clz, "prims": new_prims})
        for item in i_it:
            new_prims = []
            for p in item["prims"]:
                nv = []
                for wx, wy, wz in p["verts"]:
                    lx, lz = hk_to_v22(wx + E0_V3, N0_V3 - wz)
                    nv.append((lx, wy, lz))
                new_prims.append({"verts": nv, "uvs": p["uvs"], "indices": p["indices"], "img_bytes": p["img_bytes"]})
            clx, clz = hk_to_v22(item["cx"] + E0_V3, N0_V3 - item["cz"])
            all_i.append({"name": item["name"], "cx": clx, "cz": clz, "prims": new_prims})
        g_accs.append(g_acc)
    print(f"Loaded & reprojected {len(all_t)} terrain patches + {len(all_i)} infra from v3 cache.", flush=True)
    return all_t, all_i, g_accs


# ---------------------------------------------------------------------------
# Build Ground Elevation Grid + Smooth Road Reference Datum (aligns to v2.2 y=0!)
# ---------------------------------------------------------------------------
def build_ground_and_road_datum(g_accs, rpts):
    sum_y = array.array("d", [0.0]) * (G_W * G_H)
    cnt_y = array.array("I", [0]) * (G_W * G_H)
    for acc in g_accs:
        for idx, (sy, cy) in acc.items():
            sum_y[idx] += sy
            cnt_y[idx] += cy

    ground = array.array("f", [-9999.0]) * (G_W * G_H)
    for i in range(G_W * G_H):
        if cnt_y[i] > 0:
            ground[i] = sum_y[i] / cnt_y[i]
    del sum_y, cnt_y

    for _ in range(16):
        filled = False
        nxt = array.array("f", ground)
        for gz in range(G_H):
            row = gz * G_W
            for gx in range(G_W):
                idx = row + gx
                if ground[idx] > -9000.0:
                    continue
                s, c = 0.0, 0
                if gx > 0 and ground[idx - 1] > -9000.0: s += ground[idx - 1]; c += 1
                if gx + 1 < G_W and ground[idx + 1] > -9000.0: s += ground[idx + 1]; c += 1
                if gz > 0 and ground[idx - G_W] > -9000.0: s += ground[idx - G_W]; c += 1
                if gz + 1 < G_H and ground[idx + G_W] > -9000.0: s += ground[idx + G_W]; c += 1
                if c > 0:
                    nxt[idx] = s / c
                    filled = True
        ground = nxt
        if not filled:
            break
    for i in range(G_W * G_H):
        if ground[i] < -9000.0:
            ground[i] = 5.0

    def sample_ground(x, z):
        fx = (x - G_MIN_X) / G_STEP
        fz = (z - G_MIN_Z) / G_STEP
        gx = max(0, min(G_W - 2, int(fx)))
        gz = max(0, min(G_H - 2, int(fz)))
        tx = max(0.0, min(1.0, fx - gx))
        tz = max(0.0, min(1.0, fz - gz))
        i00 = gz * G_W + gx
        y0 = ground[i00] * (1 - tx) + ground[i00 + 1] * tx
        y1 = ground[i00 + G_W] * (1 - tx) + ground[i00 + G_W + 1] * tx
        return y0 * (1 - tz) + y1 * tz

    # Build smooth road reference datum along v2.2's route corridor (clamping river crossings >= 5.2m mPD)
    ref_samples = []
    for i in range(0, len(rpts), 3):
        rx, rz, _ = rpts[i]
        h = max(4.8, sample_ground(rx, rz))
        ref_samples.append((rx, rz, h))

    # Build a coarse 16m grid of nearest road reference mPD so lookup is O(1) and silky smooth!
    R_STEP = 16.0
    R_W = int(round((G_MAX_X - G_MIN_X) / R_STEP)) + 1
    R_H = int(round((G_MAX_Z - G_MIN_Z) / R_STEP)) + 1
    rcell = 80.0
    sgrid = {}
    for rx, rz, h in ref_samples:
        sgrid.setdefault((int(rx // rcell), int(rz // rcell)), []).append((rx, rz, h))

    road_ref = array.array("f", [5.2]) * (R_W * R_H)
    for gz in range(R_H):
        pz = G_MIN_Z + gz * R_STEP
        cz = int(pz // rcell)
        for gx in range(R_W):
            px = G_MIN_X + gx * R_STEP
            cx = int(px // rcell)
            wsum, hsum = 0.0, 0.0
            for rad in (1, 3, 6):
                for dx in range(-rad, rad + 1):
                    for dz in range(-rad, rad + 1):
                        for rx, rz, h in sgrid.get((cx + dx, cz + dz), ()):
                            d2 = (px - rx) ** 2 + (pz - rz) ** 2
                            w = 1.0 / (d2 + 400.0)
                            wsum += w
                            hsum += w * h
                if wsum > 0:
                    break
            road_ref[gz * R_W + gx] = (hsum / wsum) if wsum > 0 else 5.2

    def sample_road_ref(x, z):
        fx = (x - G_MIN_X) / R_STEP
        fz = (z - G_MIN_Z) / R_STEP
        gx = max(0, min(R_W - 2, int(fx)))
        gz = max(0, min(R_H - 2, int(fz)))
        tx = max(0.0, min(1.0, fx - gx))
        tz = max(0.0, min(1.0, fz - gz))
        i00 = gz * R_W + gx
        y0 = road_ref[i00] * (1 - tx) + road_ref[i00 + 1] * tx
        y1 = road_ref[i00 + R_W] * (1 - tx) + road_ref[i00 + R_W + 1] * tx
        return y0 * (1 - tz) + y1 * tz

    return sample_ground, sample_road_ref


def build_seat_delta_grid(sample_ground, sample_road_ref, dist_beyond_road_edge):
    """Precompute O(1) 4m grid of exact TERRAIN(TB) vertical seating delta so F2/infra seating is 10x faster."""
    d_grid = array.array("f", [0.0]) * (G_W * G_H)
    for gz in range(G_H):
        lz = G_MIN_Z + gz * G_STEP
        row = gz * G_W
        for gx in range(G_W):
            lx = G_MIN_X + gx * G_STEP
            d_edge = dist_beyond_road_edge(lx, lz, 42.0)
            if d_edge >= 32.0:
                continue
            g_mpd = sample_ground(lx, lz)
            ref_mpd = sample_road_ref(lx, lz)
            y_raw = max(-2.2, min(95.0, g_mpd - ref_mpd))
            if d_edge <= 6.5:
                y_seat = -0.18
            else:
                t = (d_edge - 6.5) / 25.5
                s = t * t * (3.0 - 2.0 * t)
                y_seat = -0.18 * (1.0 - s) + y_raw * s
            d_grid[row + gx] = y_seat - y_raw

    def sample_seat_delta(x, z):
        fx = (x - G_MIN_X) / G_STEP
        fz = (z - G_MIN_Z) / G_STEP
        gx = max(0, min(G_W - 2, int(fx)))
        gz = max(0, min(G_H - 2, int(fz)))
        tx = max(0.0, min(1.0, fx - gx))
        tz = max(0.0, min(1.0, fz - gz))
        i00 = gz * G_W + gx
        y0 = d_grid[i00] * (1 - tx) + d_grid[i00 + 1] * tx
        y1 = d_grid[i00 + G_W] * (1 - tx) + d_grid[i00 + G_W + 1] * tx
        return y0 * (1 - tz) + y1 * tz

    return sample_seat_delta


def seat_terrain_and_infra_on_v22(all_terrain, all_infra, sample_road_ref, sample_seat_delta, dist_beyond_road_edge):
    """Seat terrain smoothly around v2.2 y=0 road deck & enforce >=4.6m bus headroom on infra."""
    for item in all_terrain:
        for p in item["prims"]:
            seated = []
            for lx, h_mpd, lz in p["verts"]:
                ref_y = sample_road_ref(lx, lz)
                y_raw = max(-2.2, min(95.0, h_mpd - ref_y))
                d_edge = dist_beyond_road_edge(lx, lz, 42.0)
                if d_edge <= 6.5:
                    y = -0.18
                elif d_edge >= 32.0:
                    y = y_raw
                else:
                    t = (d_edge - 6.5) / 25.5
                    s = t * t * (3.0 - 2.0 * t)
                    y = -0.18 * (1.0 - s) + y_raw * s
                seated.append((lx, y, lz))
            p["verts"] = seated

    clean_infra = []
    for item in all_infra:
        out_prims = []
        tot_tris = 0
        for p in item["prims"]:
            verts_in = p["verts"]
            uvs_in = p["uvs"]
            idxs_in = p["indices"]
            y_seated = [
                (h_mpd - sample_road_ref(lx, lz)) + sample_seat_delta(lx, lz) - 0.12
                for lx, h_mpd, lz in verts_in
            ]
            remap = {}
            nv, nu, ni = [], [], []
            for t in range(0, len(idxs_in) - 2, 3):
                i0, i1, i2 = idxs_in[t], idxs_in[t + 1], idxs_in[t + 2]
                y0, y1, y2 = y_seated[i0], y_seated[i1], y_seated[i2]
                # Skip underground or flat ground-level asphalt skirts (<0.35m)
                if max(y0, y1, y2) < 0.35:
                    continue
                mx = (verts_in[i0][0] + verts_in[i1][0] + verts_in[i2][0]) / 3.0
                mz = (verts_in[i0][2] + verts_in[i1][2] + verts_in[i2][2]) / 3.0
                # Strict >=4.6m bus headroom directly over v2.2 drivable roads!
                if min(y0, y1, y2) < 4.6 and dist_beyond_road_edge(mx, mz, 6.0) <= 2.5:
                    continue
                for oi in (i0, i1, i2):
                    idx_new = remap.get(oi)
                    if idx_new is None:
                        idx_new = len(nv)
                        remap[oi] = idx_new
                        nv.append((verts_in[oi][0], y_seated[oi], verts_in[oi][2]))
                        nu.append(uvs_in[oi])
                    ni.append(idx_new)
                tot_tris += 1
            if ni:
                out_prims.append({"verts": nv, "uvs": nu, "indices": ni, "img_bytes": p["img_bytes"]})
        if tot_tris >= 20 and out_prims:
            clean_infra.append({"name": item["name"], "cx": item["cx"], "cz": item["cz"], "prims": out_prims})
    return all_terrain, clean_infra


# ---------------------------------------------------------------------------
# LAYER 3: Open3Dhk F2 L18/L17 Pure Building Photogrammetry in v2.2 Frame
# ---------------------------------------------------------------------------
def parse_b3dm_glb(b3dm_bytes):
    if b3dm_bytes[:4] != b"b3dm":
        return None
    ft_json_l, ft_bin_l, bt_json_l, bt_bin_l = struct.unpack_from("<IIII", b3dm_bytes, 12)
    glb_off = 28 + ft_json_l + ft_bin_l + bt_json_l + bt_bin_l
    glb = b3dm_bytes[glb_off:]
    if glb[:4] != b"glTF":
        return None
    j_len = struct.unpack_from("<I", glb, 12)[0]
    gltf = json.loads(glb[20 : 20 + j_len].decode("utf-8"))
    b_off = 20 + j_len
    b_len = struct.unpack_from("<I", glb, b_off)[0]
    bin_data = glb[b_off + 8 : b_off + 8 + b_len]
    return gltf, bin_data


def collect_f2_tiles_from_sheet(sheet_info, dist_to_route, bgrid):
    sno, zurl, _, _, _, _ = sheet_info
    _, entries = read_zip_directory(zurl)
    client = RangeHttpClient(zurl)
    plan = []
    try:
        if "tileset.json" not in entries:
            return sno, []
        root_ts = json.loads(extract_zip_entry(client, entries, "tileset.json"))
        for ch in root_ts.get("root", {}).get("children", []):
            bv = ch.get("boundingVolume", {})
            arr = bv.get("sphere") or bv.get("box")
            if not arr or len(arr) < 3:
                continue
            lx, _, lz = ecef_to_v22(arr[0], arr[1], arr[2])
            d_sub = dist_to_route(lx, lz, L16_DIST_M + 40.0)
            if d_sub > L16_DIST_M + 40.0:
                continue
            gx40, gz40 = int(lx // 40), int(lz // 40)
            if not any((gx40 + dx, gz40 + dz) in bgrid for dx in range(-2, 3) for dz in range(-2, 3)):
                continue
            sub_uri = (ch.get("content") or {}).get("uri", "").lstrip("./")
            if sub_uri not in entries:
                continue
            folder = sub_uri.split("/")[0]
            sub_ts = json.loads(extract_zip_entry(client, entries, sub_uri))
            sroot = sub_ts.get("root") or {}
            T = sroot.get("transform")
            if not T or len(T) != 16:
                continue
            tx, ty, tz = float(T[12]), float(T[13]), float(T[14])

            if d_sub <= L18_DIST_M:
                target_ge, tex_max, jpg_q = L18_TARGET_GE, TEX_MAX_L18, JPEG_Q_L18
            elif d_sub <= L17_DIST_M:
                target_ge, tex_max, jpg_q = L17_TARGET_GE, TEX_MAX_L17, JPEG_Q_L17
            else:
                target_ge, tex_max, jpg_q = L16_TARGET_GE, TEX_MAX_L16, JPEG_Q_L16

            picked = []
            def walk(node):
                ge = node.get("geometricError", 999.0)
                kids = node.get("children") or []
                nbv = node.get("boundingVolume", {})
                nb = nbv.get("box") or nbv.get("sphere")
                if nb and len(nb) >= 3:
                    nlx, _, nlz = ecef_to_v22(tx + nb[0], ty + nb[1], tz + nb[2])
                    if dist_to_route(nlx, nlz, L16_DIST_M + 75.0) > L16_DIST_M + 75.0:
                        return
                    ngx, ngz = int(nlx // 40), int(nlz // 40)
                    if not any((ngx + dx, ngz + dz) in bgrid for dx in (-2, -1, 0, 1, 2) for dz in (-2, -1, 0, 1, 2)):
                        return
                if kids and ge > target_ge:
                    for kch in kids:
                        walk(kch)
                else:
                    uri = (node.get("content") or {}).get("uri")
                    if uri:
                        full = f"{folder}/{uri.lstrip('./')}"
                        if full in entries:
                            picked.append(full)
            walk(sroot)
            for fn in picked:
                plan.append((sno, zurl, fn, entries[fn], tx, ty, tz, tex_max, jpg_q))
        return sno, plan
    finally:
        client.close()


def fetch_and_mask_f2_sheet(sno, zurl, items, sample_ground, sample_road_ref, sample_seat_delta, f2_mask):
    client = RangeHttpClient(zurl)
    out_tiles = []
    kept_tot = 0
    drop_tot = 0
    tree_drop_tot = 0
    mask_buf = f2_mask["buf"]
    mw, mh = f2_mask["w"], f2_mask["h"]
    min_x, min_z = f2_mask["min_x"], f2_mask["min_z"]
    inv_m = 1.0 / f2_mask["step"]
    jac_cache = {}

    def get_jacobian(tx, ty, tz):
        key = (tx, ty, tz)
        if key in jac_cache:
            return jac_cache[key]
        lx0, h0, lz0 = ecef_to_v22(tx, ty, tz)
        lx_x, h_x, lz_x = ecef_to_v22(tx + 1.0, ty, tz)
        lx_y, h_y, lz_y = ecef_to_v22(tx, ty + 1.0, tz)
        lx_z, h_z, lz_z = ecef_to_v22(tx, ty, tz + 1.0)
        res = (lx0, h0, lz0, lx_x - lx0, h_x - h0, lz_x - lz0, lx_y - lx0, h_y - h0, lz_y - lz0, lx_z - lx0, h_z - h0, lz_z - lz0)
        jac_cache[key] = res
        return res

    try:
        sorted_items = sorted(items, key=lambda x: x[3][0])
        spans, cur_span, span_start, span_end = [], [], 0, 0
        for it in sorted_items:
            fn = it[2]
            lh_off, comp_m, comp_sz, _ = it[3]
            e_end = lh_off + 30 + len(fn) + 256 + comp_sz
            if not cur_span:
                cur_span, span_start, span_end = [it], lh_off, e_end
            elif lh_off - span_end <= 98304 and (e_end - span_start) <= 4_194_304:
                cur_span.append(it)
                if e_end > span_end:
                    span_end = e_end
            else:
                spans.append((span_start, span_end, cur_span))
                cur_span, span_start, span_end = [it], lh_off, e_end
        if cur_span:
            spans.append((span_start, span_end, cur_span))

        for s_start, s_end, s_items in spans:
            chunk_buf = client.fetch_range(s_start, s_end)
            for _, _, fn, entry, tx, ty, tz, tex_max, jpg_q in s_items:
                lh_off, comp_m, comp_sz, _ = entry
                rel = lh_off - s_start
                ln, lx = struct.unpack_from("<HH", chunk_buf, rel + 26)
                data = chunk_buf[rel + 30 + ln + lx : rel + 30 + ln + lx + comp_sz]
                b3dm = zlib.decompress(data, -15) if comp_m == 8 else data
                parsed = parse_b3dm_glb(b3dm)
                if not parsed:
                    continue
                gltf, bin_data = parsed
                lx0, h0, lz0, jxx, jhx, jzx, jxy, jhy, jzy, jxz, jhz, jzz = get_jacobian(tx, ty, tz)

                imgs_info = []
                for img in gltf.get("images", []):
                    bv = gltf["bufferViews"][img["bufferView"]]
                    off = bv.get("byteOffset", 0)
                    imgs_info.append(recompress_image_with_probe(bin_data[off : off + bv["byteLength"]], tex_max, jpg_q))
                mats = gltf.get("materials", [])
                texs = gltf.get("textures", [])

                out_prims = []
                tile_kept = 0
                tile_drop = 0
                tile_tree_drop = 0
                tile_foliage_kept = 0
                tile_max_y = -1e9
                for mesh in gltf.get("meshes", []):
                    for prim in mesh.get("primitives", []):
                        attrs = prim.get("attributes", {})
                        if "POSITION" not in attrs or "TEXCOORD_0" not in attrs or "indices" not in prim:
                            continue
                        pos_r = read_accessor_vec(gltf, bin_data, attrs["POSITION"])
                        uv_r = read_accessor_vec(gltf, bin_data, attrs["TEXCOORD_0"])
                        idx_r = read_accessor_vec(gltf, bin_data, prim["indices"])

                        img_rec = None
                        mi = prim.get("material")
                        if mi is not None and mi < len(mats):
                            bct = mats[mi].get("pbrMetallicRoughness", {}).get("baseColorTexture")
                            if bct is not None:
                                si = texs[bct["index"]].get("source")
                                if si is not None and si < len(imgs_info):
                                    img_rec = imgs_info[si]
                        if img_rec is None:
                            continue
                        img_b, rgb_buf, pw, ph = img_rec

                        vx_l, vy_l, vz_l, vm_l, vh_rel = [], [], [], [], []
                        for gx, gy, gz in pos_r:
                            wx = lx0 + jxx * gx + jxy * gy + jxz * gz
                            wy_mpd = h0 + jhx * gx + jhy * gy + jhz * gz
                            wz = lz0 + jzx * gx + jzy * gy + jzz * gz
                            g_mpd = sample_ground(wx, wz)
                            ref_mpd = sample_road_ref(wx, wz)
                            delta_y = sample_seat_delta(wx, wz)
                            mgx = int((wx - min_x) * inv_m)
                            mgz = int((wz - min_z) * inv_m)
                            mv = mask_buf[mgz * mw + mgx] if (0 <= mgx < mw and 0 <= mgz < mh) else 0
                            vx_l.append(wx)
                            # Co-seat building base 22cm firmly into the exact rendered TERRAIN(TB) surface!
                            vy_l.append((wy_mpd - ref_mpd) + delta_y - 0.22)
                            vz_l.append(wz)
                            vm_l.append(mv)
                            vh_rel.append(wy_mpd - g_mpd)

                        n_verts, n_uvs, n_idxs = [], [], []
                        remap = {}
                        for t in range(0, len(idx_r) - 2, 3):
                            i0, i1, i2 = idx_r[t], idx_r[t + 1], idx_r[t + 2]
                            max_h_g = max(vh_rel[i0], vh_rel[i1], vh_rel[i2])
                            if max_h_g < 0.10:
                                tile_drop += 1
                                continue
                            m0, m1, m2 = vm_l[i0], vm_l[i1], vm_l[i2]
                            bc = ((m0 >> 3) & 1) + ((m1 >> 3) & 1) + ((m2 >> 3) & 1)
                            if bc < 2:
                                tile_drop += 1
                                continue
                            max_y_loc = max(vy_l[i0], vy_l[i1], vy_l[i2])
                            # Only trim road-encroaching fringe triangles (bc < 3), NEVER slice ground floors off bc==3 buildings!
                            if bc < 3 and max_y_loc < 8.5 and ((m0 | m1 | m2) & 2):
                                tile_drop += 1
                                continue

                            # Bit 16 = ±1.0m watertight building core: NEVER color-trim inside/touching core!
                            ic = ((m0 >> 4) & 1) + ((m1 >> 4) & 1) + ((m2 >> 4) & 1)

                            if bc == 2:
                                e1x = vx_l[i1] - vx_l[i0]; e1z = vz_l[i1] - vz_l[i0]
                                e2x = vx_l[i2] - vx_l[i0]; e2z = vz_l[i2] - vz_l[i0]
                                dx12 = vx_l[i2] - vx_l[i1]; dz12 = vz_l[i2] - vz_l[i1]
                                if (
                                    (e1x * e1x + e1z * e1z > 7.84)
                                    or (e2x * e2x + e2z * e2z > 7.84)
                                    or (dx12 * dx12 + dz12 * dz12 > 7.84)
                                ):
                                    tile_drop += 1
                                    continue

                            # Sample centroid RGB only when needed (low outer fringe OR low-tile foliage audit)
                            is_fol = False
                            if max_y_loc < 16.0:
                                uc = (uv_r[i0][0] + uv_r[i1][0] + uv_r[i2][0]) / 3.0
                                vc = (uv_r[i0][1] + uv_r[i1][1] + uv_r[i2][1]) / 3.0
                                if uc < 0.0 or uc > 1.0:
                                    uc = uc % 1.0
                                if vc < 0.0 or vc > 1.0:
                                    vc = vc % 1.0
                                px = min(pw - 1, max(0, int(uc * pw)))
                                py = min(ph - 1, max(0, int(vc * ph)))
                                pidx = (py * pw + px) * 3
                                is_fol = is_foliage_rgb(rgb_buf[pidx], rgb_buf[pidx + 1], rgb_buf[pidx + 2])

                                # ONLY trim strong foliage strictly OUTSIDE ±1.0m solid building core (ic == 0)
                                # so real building walls, windows & balconies NEVER develop transparent holes!
                                if is_fol and ic == 0:
                                    e1x = vx_l[i1] - vx_l[i0]; e1y = vy_l[i1] - vy_l[i0]; e1z = vz_l[i1] - vz_l[i0]
                                    e2x = vx_l[i2] - vx_l[i0]; e2y = vy_l[i2] - vy_l[i0]; e2z = vz_l[i2] - vz_l[i0]
                                    nx = e1y * e2z - e1z * e2y
                                    ny = e1z * e2x - e1x * e2z
                                    nz = e1x * e2y - e1y * e2x
                                    nlen2 = nx * nx + ny * ny + nz * nz
                                    abs_ny = abs(ny) / math.sqrt(nlen2) if nlen2 > 1e-10 else 0.0
                                    if bc == 2 or abs_ny > 0.30:
                                        tile_drop += 1
                                        tile_tree_drop += 1
                                        continue

                            if is_fol:
                                tile_foliage_kept += 1
                            if max_y_loc > tile_max_y:
                                tile_max_y = max_y_loc
                            for oi in (i0, i1, i2):
                                ni = remap.get(oi)
                                if ni is None:
                                    ni = len(n_verts)
                                    remap[oi] = ni
                                    n_verts.append((vx_l[oi], vy_l[oi], vz_l[oi]))
                                    n_uvs.append(uv_r[oi])
                                n_idxs.append(ni)
                            tile_kept += 1

                        if n_idxs:
                            out_prims.append({"verts": n_verts, "uvs": n_uvs, "indices": n_idxs, "img_bytes": img_b})

                # Drop standalone low-rise (<15m) photogrammetry tree-blob tiles whole (never punches holes in real buildings!)
                if tile_max_y < 15.0 and tile_kept > 0 and (tile_foliage_kept + tile_tree_drop) >= (tile_kept + tile_tree_drop) * 0.45:
                    drop_tot += tile_drop + tile_kept
                    tree_drop_tot += tile_tree_drop + tile_kept
                    continue

                if tile_kept >= MIN_TILE_BLDG_TRIS and out_prims:
                    xs = [v[0] for p in out_prims for v in p["verts"]]
                    zs = [v[2] for p in out_prims for v in p["verts"]]
                    out_tiles.append({
                        "name": f"B_{sno}_{fn.replace('/', '_').replace('.b3dm', '')}",
                        "cx": (min(xs) + max(xs)) * 0.5,
                        "cz": (min(zs) + max(zs)) * 0.5,
                        "prims": out_prims,
                    })
                    kept_tot += tile_kept
                    drop_tot += tile_drop
                    tree_drop_tot += tile_tree_drop
                else:
                    drop_tot += tile_drop + tile_kept
                    tree_drop_tot += tile_tree_drop
        return sno, out_tiles, kept_tot, drop_tot, tree_drop_tot
    finally:
        client.close()


# ---------------------------------------------------------------------------
# LAYER 4: Real Sha Tin Roadside Street Tree Detection from TERRAIN(TB) Ortho
# ---------------------------------------------------------------------------
def extract_real_street_trees(all_terrain, sample_ground, sample_road_ref, sample_seat_delta, dist_beyond_road_edge, f2_mask):
    """
    Scan fixed-UV Open3Dhk TERRAIN(TB) aerial orthophotos to locate real Hong Kong street trees:
      - Strictly off drivable roads (Bit 2 == 0 AND d_edge >= 2.6m)
      - Strictly >= 5.5m away from EVERY building footprint (Bit 32 == 0 -> ZERO building mixing!)
      - Strictly above Shing Mun River water level (ground_mpd >= 3.3m)
      - Real aerial chlorophyll/olive canopy pixels (3x3 ortho sample)
      - Poisson-disk thinned (8.5m roadside / 11.5m park spacing) up to 520 grounded trees.
    """
    mask_buf = f2_mask["buf"]
    mw, mh = f2_mask["w"], f2_mask["h"]
    min_x, min_z = f2_mask["min_x"], f2_mask["min_z"]
    inv_m = 1.0 / f2_mask["step"]

    candidates = []
    for item in all_terrain:
        for p in item["prims"]:
            verts = p["verts"]
            uvs = p["uvs"]
            if len(verts) < 6:
                continue
            # Fit exact 2D affine (lx, lz) -> (u, v) using 3 maximally spread vertices
            xs = [v[0] for v in verts]
            zs = [v[2] for v in verts]
            bx0, bx1 = min(xs), max(xs)
            bz0, bz1 = min(zs), max(zs)
            if bx1 - bx0 < 8.0 or bz1 - bz0 < 8.0:
                continue

            i0 = min(range(len(verts)), key=lambda i: verts[i][0] + verts[i][2])
            i1 = max(range(len(verts)), key=lambda i: verts[i][0] - verts[i][2])
            i2 = max(range(len(verts)), key=lambda i: verts[i][2] - verts[i][0])
            x0, _, z0 = verts[i0]; u0, v0 = uvs[i0]
            x1, _, z1 = verts[i1]; u1, v1 = uvs[i1]
            x2, _, z2 = verts[i2]; u2, v2 = uvs[i2]
            det = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0)
            if abs(det) < 1.0:
                continue
            inv_det = 1.0 / det
            du_dx = ((u1 - u0) * (z2 - z0) - (u2 - u0) * (z1 - z0)) * inv_det
            du_dz = ((x1 - x0) * (u2 - u0) - (x2 - x0) * (u1 - u0)) * inv_det
            dv_dx = ((v1 - v0) * (z2 - z0) - (v2 - v0) * (z1 - z0)) * inv_det
            dv_dz = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) * inv_det

            im = Image.open(io.BytesIO(p["img_bytes"]))
            if im.mode != "RGB":
                im = im.convert("RGB")
            iw, ih = im.size
            rgb = im.tobytes()
            im.close()

            step = 4.0
            sx = math.ceil(bx0 / step) * step
            while sx <= bx1:
                sz = math.ceil(bz0 / step) * step
                while sz <= bz1:
                    d_edge = dist_beyond_road_edge(sx, sz, 65.0)
                    if 2.6 <= d_edge <= 60.0:
                        mgx = int((sx - min_x) * inv_m)
                        mgz = int((sz - min_z) * inv_m)
                        if 0 <= mgx < mw and 0 <= mgz < mh:
                            mv = mask_buf[mgz * mw + mgx]
                            if (mv & (2 | 32)) == 0:
                                g_mpd = sample_ground(sx, sz)
                                if g_mpd >= 3.3:
                                    u = u0 + du_dx * (sx - x0) + du_dz * (sz - z0)
                                    v = v0 + dv_dx * (sx - x0) + dv_dz * (sz - z0)
                                    if 0.02 <= u <= 0.98 and 0.02 <= v <= 0.98:
                                        px = int(u * iw)
                                        py = int(v * ih)
                                        if 1 <= px < iw - 1 and 1 <= py < ih - 1:
                                            rs = gs = bs = 0
                                            for oy in (-1, 0, 1):
                                                row_off = (py + oy) * iw
                                                for ox in (-1, 0, 1):
                                                    k = (row_off + px + ox) * 3
                                                    rs += rgb[k]; gs += rgb[k + 1]; bs += rgb[k + 2]
                                            r_m = rs // 9; g_m = gs // 9; b_m = bs // 9
                                            ex_g = 2 * g_m - r_m - b_m
                                            # Real aerial tree canopy green (exclude pale grass turf & asphalt)
                                            if (
                                                40 <= g_m <= 165
                                                and b_m < 115
                                                and (g_m - b_m) >= 12
                                                and g_m >= r_m - 2
                                                and ex_g >= 15
                                                and not (g_m > 145 and r_m < 105)
                                            ):
                                                # Prioritize lush roadside trees (d_edge <= 20m) along exam routes
                                                prox_bonus = 24.0 if d_edge <= 18.0 else (10.0 if d_edge <= 32.0 else 0.0)
                                                score = ex_g + (g_m - b_m) * 0.5 + prox_bonus
                                                candidates.append((score, sx, sz, d_edge, g_mpd))
                    sz += step
                sx += step

    candidates.sort(key=lambda c: -c[0])
    chosen = []
    occ = {}
    cell = 12.0
    max_trees = 520

    for _score, lx, lz, d_edge, g_mpd in candidates:
        if len(chosen) >= max_trees:
            break
        min_sp = 8.5 if d_edge <= 22.0 else 11.5
        min_sp2 = min_sp * min_sp
        cx, cz = int(lx // cell), int(lz // cell)
        too_close = False
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for ox, oz in occ.get((cx + dx, cz + dz), ()):
                    if (lx - ox) ** 2 + (lz - oz) ** 2 < min_sp2:
                        too_close = True
                        break
                if too_close:
                    break
            if too_close:
                break
        if too_close:
            continue

        occ.setdefault((cx, cz), []).append((lx, lz))
        ref_mpd = sample_road_ref(lx, lz)
        y_raw = max(-2.2, min(95.0, g_mpd - ref_mpd))
        y_tree = y_raw + sample_seat_delta(lx, lz) - 0.15

        # Deterministic hash for natural scale & HK species variant (0=Banyan, 1=Bauhinia, 2=Boulevard)
        h_val = abs(int(math.sin(lx * 12.9898 + lz * 78.233) * 43758.5453))
        scale = 0.84 + (h_val % 43) * 0.01  # 0.84 .. 1.26
        variant = (h_val // 43) % 3
        chosen.append([round(lx, 1), round(y_tree, 2), round(lz, 1), round(scale, 2), variant])

    return chosen


# ---------------------------------------------------------------------------
# LAYER 3 (v2.5): Open3Dhk F1 Individualised Clean CAD Buildings +
#                 3D-Guided Low-Floor Facade Tree-Shadow & Foliage De-Occlusion
# ---------------------------------------------------------------------------
def clean_f1_building_texture(im, prim_list):
    """
    Remove baked-in aerial tree foliage projections & dark tree shadows from low-floor
    building facade textures (y < 14.5m) on clean Open3Dhk F1 architectural panels.
      - Learns each building's real clean upper-wall RGB per compass direction (+X/-X/+Z/-Z).
      - Leaves all upper floors (y >= 14.5m), rooftops, signage & crisp windows 100% untouched.
      - Preserves subtle high-frequency concrete/masonry grain so repaired lower walls look real.
      - Zero mesh cutting -> 100% solid watertight buildings, zero transparent holes.
    """
    if im.mode != "RGB":
        im = im.convert("RGB")
    w, h = im.size
    if w < 32 or h < 32:
        return im, 0

    mw = min(256, w)
    mh = min(256, h)
    im_s = im.resize((mw, mh), Image.BILINEAR) if (mw != w or mh != h) else im
    raw_s = im_s.tobytes()

    q_samples = [[], [], [], []]
    q_samples_low = [[], [], [], []]
    low_wall_tris = []

    for verts, uvs, idxs in prim_list:
        for t in range(0, len(idxs) - 2, 3):
            i0, i1, i2 = idxs[t], idxs[t + 1], idxs[t + 2]
            v0, v1, v2 = verts[i0], verts[i1], verts[i2]
            e1x, e1y, e1z = v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]
            e2x, e2y, e2z = v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]
            nx = e1y * e2z - e1z * e2y
            ny = e1z * e2x - e1x * e2z
            nz = e1x * e2y - e1y * e2x
            nlen2 = nx * nx + ny * ny + nz * nz
            if nlen2 < 1e-9:
                continue
            if abs(ny) / math.sqrt(nlen2) > 0.50:
                continue
            q = (0 if nx >= 0 else 1) if abs(nx) >= abs(nz) else (2 if nz >= 0 else 3)

            y_mean = (v0[1] + v1[1] + v2[1]) / 3.0
            y_min = min(v0[1], v1[1], v2[1])
            u0, wv0 = uvs[i0]
            u1, wv1 = uvs[i1]
            u2, wv2 = uvs[i2]

            if y_mean < 14.5 and y_min < 12.5:
                p0 = (max(0, min(mw - 1, int((u0 % 1.0 if (u0 < 0 or u0 > 1) else u0) * mw))),
                      max(0, min(mh - 1, int((wv0 % 1.0 if (wv0 < 0 or wv0 > 1) else wv0) * mh))))
                p1 = (max(0, min(mw - 1, int((u1 % 1.0 if (u1 < 0 or u1 > 1) else u1) * mw))),
                      max(0, min(mh - 1, int((wv1 % 1.0 if (wv1 < 0 or wv1 > 1) else wv1) * mh))))
                p2 = (max(0, min(mw - 1, int((u2 % 1.0 if (u2 < 0 or u2 > 1) else u2) * mw))),
                      max(0, min(mh - 1, int((wv2 % 1.0 if (wv2 < 0 or wv2 > 1) else wv2) * mh))))
                if max(abs(p1[0] - p0[0]), abs(p2[0] - p0[0])) < mw * 0.65 and max(abs(p1[1] - p0[1]), abs(p2[1] - p0[1])) < mh * 0.65:
                    low_wall_tris.append((q, (p0, p1, p2)))

            uc = (u0 + u1 + u2) / 3.0
            vc = (wv0 + wv1 + wv2) / 3.0
            if uc < 0.0 or uc > 1.0:
                uc = uc % 1.0
            if vc < 0.0 or vc > 1.0:
                vc = vc % 1.0
            px = min(mw - 1, max(0, int(uc * mw)))
            py = min(mh - 1, max(0, int(vc * mh)))
            k = (py * mw + px) * 3
            r, g, b = raw_s[k], raw_s[k + 1], raw_s[k + 2]
            lum = (77 * r + 150 * g + 29 * b) >> 8
            is_leaf = g < 185 and b < 138 and (g - b) >= 7 and g >= r - 4 and (2 * g - r - b) >= 9
            if lum >= 98 and not is_leaf:
                if y_mean >= 10.5:
                    q_samples[q].append((r, g, b))
                elif y_mean >= 3.0:
                    q_samples_low[q].append((r, g, b))

    if not low_wall_tris:
        return im, 0

    def median_rgb(lst):
        if not lst:
            return None
        m = len(lst) // 2
        return (sorted(c[0] for c in lst)[m], sorted(c[1] for c in lst)[m], sorted(c[2] for c in lst)[m])

    all_up = [c for s in q_samples for c in s]
    all_lo = [c for s in q_samples_low for c in s]
    fallback_rgb = median_rgb(all_up) or median_rgb(all_lo)
    if fallback_rgb is None:
        return im, 0

    q_rgb = [
        (median_rgb(q_samples[q]) if len(q_samples[q]) >= 3 else (
            median_rgb(q_samples_low[q]) if len(q_samples_low[q]) >= 4 else fallback_rgb
        )) or fallback_rgb
        for q in range(4)
    ]

    low_mask_s = Image.new("L", (mw, mh), 0)
    wall_ref_s = Image.new("RGB", (mw, mh), fallback_rgb)
    dm = ImageDraw.Draw(low_mask_s)
    dr = ImageDraw.Draw(wall_ref_s)
    for q, poly in low_wall_tris:
        dm.polygon(poly, fill=255)
        dr.polygon(poly, fill=q_rgb[q])

    low_mask_s = low_mask_s.filter(ImageFilter.MaxFilter(3))
    m_bytes = low_mask_s.tobytes()
    ref_bytes = wall_ref_s.tobytes()

    n_px = mw * mh
    fol_buf = bytearray(n_px)
    shad_buf = bytearray(n_px)
    fol_count = 0

    for i in range(n_px):
        if m_bytes[i] == 0:
            continue
        k = i * 3
        r, g, b = raw_s[k], raw_s[k + 1], raw_s[k + 2]
        rw, gw, bw = ref_bytes[k], ref_bytes[k + 1], ref_bytes[k + 2]
        lum = (77 * r + 150 * g + 29 * b) >> 8
        lum_w = (77 * rw + 150 * gw + 29 * bw) >> 8
        ex_g = 2 * g - r - b

        if g < 185 and b < 138 and (g - b) >= 7 and g >= r - 4 and ex_g >= 9:
            fol_buf[i] = 248
            fol_count += 1
        elif g < 172 and b < 128 and (g - b) >= 5 and g >= r - 3 and ex_g >= 6 and lum < (lum_w * 238) >> 8:
            fol_buf[i] = 195
            fol_count += 1
        elif lum_w >= 112 and lum < (lum_w * 194) >> 8 and b <= r + 5:
            shad_buf[i] = 235 if lum < (lum_w * 150) >> 8 else 172

    if fol_count < 6:
        return im, 0

    # Dilate foliage mask by ~12px at 256px (~48px at 1024px) to couple adjacent tree shadows & trunks
    fol_near = Image.frombytes("L", (mw, mh), bytes(fol_buf)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MaxFilter(9))
    fn_bytes = fol_near.tobytes()

    alpha_buf = bytearray(n_px)
    repaired = 0
    for i in range(n_px):
        if m_bytes[i] == 0:
            continue
        a = fol_buf[i]
        if shad_buf[i] > a and fn_bytes[i] > 0:
            a = shad_buf[i]
        if a > 0:
            alpha_buf[i] = a
            repaired += 1

    if repaired < 6:
        return im, 0

    alpha_s = Image.frombytes("L", (mw, mh), bytes(alpha_buf)).filter(ImageFilter.GaussianBlur(radius=1.8))
    alpha_s = ImageChops.multiply(alpha_s, low_mask_s)

    alpha_full = alpha_s.resize((w, h), Image.BILINEAR) if (mw != w or mh != h) else alpha_s
    wall_ref_full = wall_ref_s.resize((w, h), Image.BILINEAR) if (mw != w or mh != h) else wall_ref_s

    blur_im = im.filter(ImageFilter.GaussianBlur(radius=4.0))
    hi_pos = ImageChops.subtract(im, blur_im, scale=3, offset=0)
    hi_neg = ImageChops.subtract(blur_im, im, scale=3, offset=0)
    clean_wall = ImageChops.subtract(ImageChops.add(wall_ref_full, hi_pos), hi_neg)

    alpha_capped = alpha_full.point(lambda v: (v * 234) >> 8)
    out_im = Image.composite(clean_wall, im, alpha_capped)
    return out_im, repaired


def fetch_f1_buildings_for_sheet(sheet_info, dist_to_route, dist_beyond_road_edge, sample_road_ref, sample_seat_delta):
    """
    Fetch Open3Dhk F1 individualised CAD BUILDING/*.gltf models within 240m of exam routes,
    seat them flush onto rendered TERRAIN(TB) (-0.22m embed), and run 3D-guided low-floor
    tree-shadow & baked-foliage de-occlusion on every building facade texture.
    """
    ts0 = time.time()
    sno, zurl, _, _, _, _ = sheet_info
    _, entries = read_zip_directory(zurl)
    client = RangeHttpClient(zurl)
    out_bldgs = []
    tot_tris = 0
    cleaned_tex = 0
    dl_bytes = 0

    try:
        # 1. Select BUILDING/*.gltf within F1_BLDG_MAX_DIST_M of exam routes
        selected = []  # (d_route, gltf_name, prefix, folder)
        for k in entries:
            if not (k.startswith("BUILDING/") and k.endswith(".gltf")):
                continue
            folder = k.split("/")[1]
            bin_guess = k[:-5] + ".bin"
            if bin_guess in entries and entries[bin_guess][3] > F1_BLDG_MAX_BIN_BYTES:
                continue
            d_est = 0.0
            if len(folder) >= 11 and folder[0] == "B" and folder[1:11].isdigit():
                ae = 800000.0 + int(folder[1:6])
                an = 800000.0 + int(folder[6:11])
                alx, alz = hk_to_v22(ae, an)
                d_est = dist_to_route(alx, alz, F1_BLDG_MAX_DIST_M + 45.0)
                if d_est > F1_BLDG_MAX_DIST_M + 35.0:
                    continue
            selected.append((d_est, k, k.rsplit("/", 1)[0] + "/", folder))

        if not selected:
            return sno, [], 0, 0

        # 2. Collect all needed ZIP entries (.gltf, .bin, images) for coalesced Range download
        needed_keys = set()
        for _, gname, prefix, _ in selected:
            needed_keys.add(gname)
            for ek in entries:
                if ek.startswith(prefix) and not ek.endswith("/"):
                    if entries[ek][3] <= F1_BLDG_MAX_IMG_BYTES:
                        needed_keys.add(ek)

        sorted_keys = sorted(needed_keys, key=lambda kk: entries[kk][0])
        spans, cur_span, s_start, s_end = [], [], 0, 0
        for kk in sorted_keys:
            lh_off, _, comp_sz, _ = entries[kk]
            e_end = lh_off + 30 + len(kk) + 256 + comp_sz
            if not cur_span:
                cur_span, s_start, s_end = [kk], lh_off, e_end
            elif lh_off - s_end <= 98304 and (e_end - s_start) <= 8_388_608:
                cur_span.append(kk)
                if e_end > s_end:
                    s_end = e_end
            else:
                spans.append((s_start, s_end, cur_span))
                cur_span, s_start, s_end = [kk], lh_off, e_end
        if cur_span:
            spans.append((s_start, s_end, cur_span))

        # Extract needed files into per-folder cache & process folder immediately as spans stream in
        folder_need = {}
        folder_meta = {}
        for d_est, gname, prefix, folder in selected:
            fkeys = {ek for ek in needed_keys if ek.startswith(prefix)}
            folder_need[prefix] = fkeys
            folder_meta[prefix] = (d_est, gname, folder)
        folder_data = {}

        def process_folder(prefix, fbufs):
            nonlocal tot_tris, cleaned_tex
            _d_est, gname, folder = folder_meta[prefix]
            if gname not in fbufs:
                return
            g = json.loads(fbufs[gname])
            nodes = g.get("nodes") or []
            mat = nodes[0].get("matrix", [1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1]) if nodes else [1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1]
            cx_e, cy_mpd, cz_neg_n = mat[12], mat[13], mat[14]
            lx0, lz0 = hk_to_v22(cx_e, -cz_neg_n)
            d_route = dist_to_route(lx0, lz0, F1_BLDG_MAX_DIST_M + 10.0)
            if d_route > F1_BLDG_MAX_DIST_M:
                return

            bufs_meta = g.get("buffers") or []
            if not bufs_meta:
                return
            b_uri = prefix + bufs_meta[0].get("uri", "")
            b_raw = fbufs.get(b_uri)
            if not b_raw:
                return

            if d_route <= F1_BLDG_CLOSE_M:
                tex_max, jpg_q = F1_BLDG_TEX_CLOSE, F1_BLDG_Q_CLOSE
            elif d_route <= F1_BLDG_MID_M:
                tex_max, jpg_q = F1_BLDG_TEX_MID, F1_BLDG_Q_MID
            else:
                tex_max, jpg_q = F1_BLDG_TEX_FAR, F1_BLDG_Q_FAR

            imgs_meta = g.get("images", [])
            texs_meta = g.get("textures", [])
            mats_meta = g.get("materials", [])

            raw_prims = []  # (verts_w, uvs_w, idx_r, img_uri)
            xs_all, zs_all, ys_all = [], [], []
            for mesh in g.get("meshes", []):
                for prim in mesh.get("primitives", []):
                    attrs = prim.get("attributes", {})
                    if "POSITION" not in attrs:
                        continue
                    pos_r = read_accessor_vec(g, b_raw, attrs["POSITION"])
                    uv_r = read_accessor_vec(g, b_raw, attrs["TEXCOORD_0"]) if "TEXCOORD_0" in attrs else [(0.5, 0.5)] * len(pos_r)
                    idx_r = read_accessor_vec(g, b_raw, prim["indices"]) if "indices" in prim else list(range(len(pos_r)))
                    if not pos_r or not idx_r:
                        continue
                    verts_w = []
                    for vx, vy, vz in pos_r:
                        lx, lz = hk_to_v22(vx + cx_e, vy - cz_neg_n)
                        h_mpd = vz + cy_mpd
                        y_seat = (h_mpd - sample_road_ref(lx, lz)) + sample_seat_delta(lx, lz) - 0.22
                        verts_w.append((lx, y_seat, lz))
                        xs_all.append(lx); ys_all.append(y_seat); zs_all.append(lz)

                    img_uri = None
                    mi = prim.get("material")
                    if mi is not None and mi < len(mats_meta):
                        bct = mats_meta[mi].get("pbrMetallicRoughness", {}).get("baseColorTexture")
                        if bct is not None and bct["index"] < len(texs_meta):
                            si = texs_meta[bct["index"]].get("source")
                            if si is not None and si < len(imgs_meta):
                                cand = prefix + imgs_meta[si].get("uri", "")
                                if cand in fbufs:
                                    img_uri = cand
                    raw_prims.append((verts_w, uv_r, idx_r, img_uri))

            if not raw_prims or not xs_all:
                return
            cx_m = (min(xs_all) + max(xs_all)) * 0.5
            cz_m = (min(zs_all) + max(zs_all)) * 0.5
            max_y_m = max(ys_all)
            min_y_m = min(ys_all)
            if (max_y_m - min_y_m) < 1.8:
                return
            # Safety guard: skip tiny roadside sheds sitting directly inside a widened v2.2 carriageway
            if max_y_m < 6.0 and dist_beyond_road_edge(cx_m, cz_m, 2.0) <= 0.0:
                return

            # Group primitives by image URI -> resize + 3D-guided tree-shadow de-occlusion once per image
            prims_by_img = {}
            for vw, uw, ir, iuri in raw_prims:
                prims_by_img.setdefault(iuri, []).append((vw, uw, ir))

            encoded_imgs = {}
            for iuri, plist in prims_by_img.items():
                if iuri is None:
                    im_c = Image.new("RGB", (8, 8), (182, 184, 186))
                    bo = io.BytesIO()
                    im_c.save(bo, format="JPEG", quality=75)
                    encoded_imgs[None] = bo.getvalue()
                    continue
                with PIL_SEM:
                    im = Image.open(io.BytesIO(fbufs[iuri]))
                    if im.mode != "RGB":
                        im = im.convert("RGB")
                    iw, ih = im.size
                    if max(iw, ih) > tex_max:
                        sc = tex_max / float(max(iw, ih))
                        im = im.resize((max(8, int(round(iw * sc))), max(8, int(round(ih * sc)))), Image.BILINEAR)
                    im_clean, rep = clean_f1_building_texture(im, plist)
                    if rep > 0:
                        cleaned_tex += 1
                    bo = io.BytesIO()
                    im_clean.save(bo, format="JPEG", quality=jpg_q)
                    im.close()
                    if im_clean is not im:
                        im_clean.close()
                    encoded_imgs[iuri] = bo.getvalue()

            out_prims = []
            for vw, uw, ir, iuri in raw_prims:
                out_prims.append({
                    "verts": vw,
                    "uvs": uw,
                    "indices": ir,
                    "img_bytes": encoded_imgs[iuri],
                })
                tot_tris += len(ir) // 3

            if out_prims:
                out_bldgs.append({
                    "name": f"B_{sno}_{folder}",
                    "cx": cx_m,
                    "cz": cz_m,
                    "prims": out_prims,
                })

        for sp_start, sp_end, sp_keys in spans:
            chunk_buf = client.fetch_range(sp_start, sp_end)
            dl_bytes += len(chunk_buf)
            touched = set()
            for kk in sp_keys:
                lh_off, comp_m, comp_sz, _ = entries[kk]
                rel = lh_off - sp_start
                ln, lx = struct.unpack_from("<HH", chunk_buf, rel + 26)
                data = chunk_buf[rel + 30 + ln + lx : rel + 30 + ln + lx + comp_sz]
                raw = zlib.decompress(data, -15) if comp_m == 8 else data
                pref = kk.rsplit("/", 1)[0] + "/"
                if pref in folder_need:
                    folder_data.setdefault(pref, {})[kk] = raw
                    touched.add(pref)
            del chunk_buf
            for pref in touched:
                if len(folder_data[pref]) >= len(folder_need[pref]):
                    fbufs = folder_data.pop(pref)
                    process_folder(pref, fbufs)
                    del fbufs

        for pref, fbufs in list(folder_data.items()):
            process_folder(pref, fbufs)
        folder_data.clear()

        print(
            f"  [F1-BLDG {sno}] {len(out_bldgs)} clean CAD buildings, {tot_tris:,} tris, "
            f"{cleaned_tex} facades de-shadowed ({dl_bytes/1048576:.1f} MB) in {time.time()-ts0:.1f}s",
            flush=True,
        )
        return sno, out_bldgs, tot_tris, cleaned_tex
    finally:
        client.close()


def main():
    t0 = time.time()
    v3_cache_dir = None
    skip_f2 = "--skip-f2" in sys.argv
    use_f2 = "--use-f2" in sys.argv
    if "--v3-cache-dir" in sys.argv:
        idx = sys.argv.index("--v3-cache-dir")
        if idx + 1 < len(sys.argv):
            v3_cache_dir = sys.argv[idx + 1]

    os.makedirs(ASSETS_DIR, exist_ok=True)
    print("1/4 Loading v2.2 Stable exact Sha Tin routes & 1,331 LandsD 1:1000 building footprints...", flush=True)
    rpts, dist_to_route, dist_beyond_road_edge, polys_v22 = load_v22_routes_and_footprints()
    print(f"    Loaded {len(rpts)} v2.2 route samples & {len(polys_v22)} footprints.", flush=True)

    print("2/4 Building v2.2-aligned Open3Dhk TERRAIN(TB) (fixed orthographic UVs) & INFRASTRUCTURE...", flush=True)
    f1_sheets = query_sheets(F1_QUERY_URL, "Format_glTF", rpts, margin_m=20.0)
    if v3_cache_dir and os.path.isdir(v3_cache_dir):
        all_terrain, all_infra, g_accs = load_v3_cache_reprojected(v3_cache_dir)
        n_sheets = len(g_accs)
    else:
        n_sheets = len(f1_sheets)
        print(f"    Found {n_sheets} core Sha Tin Open3Dhk F1 sheets: {[s[0] for s in f1_sheets]}", flush=True)
        all_terrain, all_infra, g_accs = [], [], []
        with ThreadPoolExecutor(max_workers=6) as ex:
            futs = [ex.submit(process_f1_sheet_raw_mpd, s, dist_to_route) for s in f1_sheets]
            for f in as_completed(futs):
                t_it, i_it, ga = f.result()
                all_terrain.extend(t_it)
                all_infra.extend(i_it)
                g_accs.append(ga)

    sample_ground, sample_road_ref = build_ground_and_road_datum(g_accs, rpts)
    del g_accs
    sample_seat_delta = build_seat_delta_grid(sample_ground, sample_road_ref, dist_beyond_road_edge)
    all_terrain, all_infra = seat_terrain_and_infra_on_v22(all_terrain, all_infra, sample_road_ref, sample_seat_delta, dist_beyond_road_edge)

    # Build 1.0m mask early so we can detect real roadside trees from TERRAIN(TB) ortho BEFORE freeing terrain
    f2_mask = build_v22_mask(rpts, polys_v22)
    street_trees = extract_real_street_trees(
        all_terrain, sample_ground, sample_road_ref, sample_seat_delta, dist_beyond_road_edge, f2_mask
    )
    print(f"    Detected {len(street_trees)} real Sha Tin roadside street trees (>=5.5m clear of all buildings).", flush=True)

    for fn in os.listdir(ASSETS_DIR):
        if fn.startswith("open3dhk-v22-") and fn.endswith(".glb"):
            os.remove(os.path.join(ASSETS_DIR, fn))

    n_terrain = len(all_terrain)
    n_infra = len(all_infra)
    print(f"    Packing {n_terrain} terrain patches & {n_infra} 3D infrastructure structures...", flush=True)
    terrain_chunks, terrain_bytes = chunk_and_write(all_terrain, "open3dhk-v22-terrain", double_sided=False)
    infra_chunks, infra_bytes = chunk_and_write(all_infra, "open3dhk-v22-infra", double_sided=True)
    del all_terrain, all_infra
    gc.collect()

    bldg_chunks, bldg_bytes = [], 0
    n_bldg, tot_kept, tot_drop, tot_tree_drop, tot_deshadowed = 0, 0, 0, 0, 0

    if not skip_f2 and not use_f2:
        print(f"3/4 Fetching Open3Dhk F1 clean individualised CAD buildings across {len(f1_sheets)} sheets (with 3D facade de-shadowing)...", flush=True)
        all_bldgs = []
        with ThreadPoolExecutor(max_workers=10) as ex:
            futs = [
                ex.submit(
                    fetch_f1_buildings_for_sheet,
                    s,
                    dist_to_route,
                    dist_beyond_road_edge,
                    sample_road_ref,
                    sample_seat_delta,
                )
                for s in f1_sheets
            ]
            for f in as_completed(futs):
                _sno, b_list, b_tris, b_clean = f.result()
                all_bldgs.extend(b_list)
                tot_kept += b_tris
                tot_deshadowed += b_clean

        n_bldg = len(all_bldgs)
        print(
            f"4/4 Packing {n_bldg} clean watertight F1 CAD buildings ({tot_kept:,} tris; {tot_deshadowed} facades de-shadowed)...",
            flush=True,
        )
        bldg_chunks, bldg_bytes = chunk_and_write(all_bldgs, "open3dhk-v22-bldg", double_sided=True)
        del all_bldgs
        gc.collect()
    elif not skip_f2 and use_f2:
        print("3/4 Planning & fetching Open3Dhk F2 L18/L17 pure building photogrammetry (tree-stripped)...", flush=True)
        f2_sheets = query_sheets(F2_QUERY_URL, "Format_3D_Tiles", rpts, margin_m=25.0)
        by_sheet = {}
        with ThreadPoolExecutor(max_workers=6) as ex:
            futs = [ex.submit(collect_f2_tiles_from_sheet, s, dist_to_route, f2_mask["bgrid"]) for s in f2_sheets]
            for f in as_completed(futs):
                sno, pl = f.result()
                if pl:
                    by_sheet[sno] = (pl[0][1], pl)
        tot_planned = sum(len(v[1]) for v in by_sheet.values())
        print(f"    Planned {tot_planned} building-bearing F2 tiles across {len(by_sheet)} sheets.", flush=True)

        all_bldgs = []
        with ThreadPoolExecutor(max_workers=6) as ex:
            futs = [
                ex.submit(fetch_and_mask_f2_sheet, sno, zurl, pl, sample_ground, sample_road_ref, sample_seat_delta, f2_mask)
                for sno, (zurl, pl) in by_sheet.items()
            ]
            for f in as_completed(futs):
                sno, tiles, k, d, td = f.result()
                all_bldgs.extend(tiles)
                tot_kept += k
                tot_drop += d
                tot_tree_drop += td
                print(
                    f"    [F2 {sno}] kept {k:,} building tris across {len(tiles)} tiles "
                    f"(stripped {d:,} non-bldg, incl. {td:,} melted tree tris)",
                    flush=True,
                )

        n_bldg = len(all_bldgs)
        print(
            f"4/4 Packing {n_bldg} pure building F2 tiles ({tot_kept:,} tris; stripped {tot_drop:,} total / {tot_tree_drop:,} tree tris)...",
            flush=True,
        )
        bldg_chunks, bldg_bytes = chunk_and_write(all_bldgs, "open3dhk-v22-bldg", double_sided=True)
        del all_bldgs
        gc.collect()

    total_mb = round((terrain_bytes + infra_bytes + bldg_bytes) / 1048576.0, 2)
    manifest = {
        "source": "HK Lands Department Open3Dhk F1 Clean Individualised 3D World calibrated to v2.2 Stable Sha Tin Roads",
        "terrainChunks": terrain_chunks,
        "infraChunks": infra_chunks,
        "buildingChunks": bldg_chunks,
        "trees": street_trees,
        "stats": {
            "sheets": n_sheets,
            "terrainPatches": n_terrain,
            "infraStructures": n_infra,
            "buildingTiles": n_bldg,
            "buildingTris": tot_kept,
            "deshadowedFacades": tot_deshadowed,
            "strippedNonBldgTris": tot_drop,
            "strippedTreeTris": tot_tree_drop,
            "streetTrees": len(street_trees),
            "terrainMB": round(terrain_bytes / 1048576.0, 2),
            "infraMB": round(infra_bytes / 1048576.0, 2),
            "buildingMB": round(bldg_bytes / 1048576.0, 2),
            "totalMB": total_mb,
        },
    }
    js_out = (
        "// Auto-generated by scripts/fetch-open3dhk-v22-world.py (v2.2 Roads + Open3Dhk F1 Clean CAD Buildings)\n"
        "// Attribution: Map from Lands Department, HKSAR Government (Open3Dhk / CSDI).\n"
        f"window.OPEN3DHK_V22_WORLD = {json.dumps(manifest, separators=(',', ':'))};\n"
    )
    with open(OUT_MANIFEST_JS, "w", encoding="utf-8") as f:
        f.write(js_out)

    print(
        f"SUCCESS: Built v2.2-aligned Open3Dhk Sha Tin 3D World in {time.time() - t0:.1f}s — "
        f"{n_terrain} terrain patches ({manifest['stats']['terrainMB']} MB) + "
        f"{n_infra} 3D infra ({manifest['stats']['infraMB']} MB) + "
        f"{n_bldg} clean F1 CAD buildings ({manifest['stats']['buildingMB']} MB, {tot_kept:,} tris, {tot_deshadowed} facades de-shadowed) + "
        f"{len(street_trees)} 3D street trees = {total_mb} MB total offline.",
        flush=True,
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        import traceback
        traceback.print_exc()
        print(f"Warning: Open3Dhk v2.2 world fetch aborted ({exc}).", flush=True)
        sys.exit(0)
