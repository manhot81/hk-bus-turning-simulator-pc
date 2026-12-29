#!/usr/bin/env python3
"""
Fetch, road-carve, optimize & pack official Hong Kong Lands Department Open3Dhk
F2 Photorealistic 3D Visualisation Map (Tile-based Oblique Photogrammetry / Cesium 3D Tiles)
covering Sha Tin HKSM Bus Exam Routes (Lai Ho & Sun Tin Wai) into compact offline GLB chunks.

Why F2 (Tile-based Photogrammetry) instead of F1 (Individualised CAD)?
- In F1, ~71% of Sha Tin residential/industrial blocks are Level-2 simplified boxes using
  repeated generic library textures.
- In F2, 100% of every building, housing estate, hotel facade, footbridge, podium, courtyard,
  and tree is true Hong Kong oblique aerial photogrammetry with zero cookie-cutter textures.
- This script automatically carves out the driving carriageway (using exact lane counts from
  shatin-osm-routes.js) and flat road surface below 4.5m while preserving overhead pedestrian
  footbridges (>= 4.5m), so our crisp 1:1000 CSDI asphalt, kerbs, markings, and traffic lights
  remain 100% unobstructed and surrounded by real photorealistic Sha Tin!

Attribution: Map from Lands Department, HKSAR Government (CSDI Open Data / Open3Dhk F2).
"""
import array
import http.client
import io
import json
import math
import os
import ssl
import struct
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import zipfile
import zlib
from concurrent.futures import ThreadPoolExecutor, as_completed

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

try:
    from PIL import Image
except ImportError:
    print("Warning: Pillow (PIL) not installed; skipping F2 photogrammetry fetch.", flush=True)
    sys.exit(0)

REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(REPO_DIR, "src", "renderer", "assets")
OUT_MANIFEST_JS = os.path.join(ASSETS_DIR, "shatin-3d-buildings.js")
CHUNK_PREFIX = "shatin-3d-buildings"

# WGS84 ellipsoid constants & exact Sha Tin local origin (matching shatin-osm-routes.js)
WGS84_A = 6378137.0
WGS84_F = 1.0 / 298.257223563
WGS84_E2 = 2.0 * WGS84_F - WGS84_F * WGS84_F
LAT0 = 22.38315
LON0 = 114.21005
M_PER_LAT = 111320.0
M_PER_LON = 111320.0 * math.cos(math.radians(LAT0))

# Corridor selection & LOD budgets (every F2 sub-tile is ~150m x 150m, so 165m reaches ~240m out!)
CLOSE_SUBTILE_DIST_M = 92.0    # Roadside blocks: L17 sharp photogrammetry
OUTER_SUBTILE_DIST_M = 165.0   # Mid/skyline blocks: L16 compact photogrammetry (1 tile per block)
CLOSE_TARGET_GE = 8.0          # Picks L17 (ge=6.93) & leaf tiles cleanly with zero overlap
OUTER_TARGET_GE = 16.0         # Picks L16 (ge=13.86) for outer skyline
TEX_MAX_CLOSE = 768            # Roadside L17 blocks (<= 92m): crisp facade lettering & shops
TEX_MAX_MID = 512              # Mid L16 blocks
TEX_MAX_OUTER = 512            # Outer skyline L16 blocks
JPEG_Q_CLOSE = 70
JPEG_Q_MID = 64
JPEG_Q_OUTER = 60
TARGET_CHUNK_MB = 8.5
MAX_WORKERS_SHEET = 6
MAX_WORKERS_FETCH = 8

# Road carving thresholds & 2m O(1) raster grid bounds
FOOTBRIDGE_CLEAR_Y = 4.6       # Keep overhead pedestrian footbridges & canopies >= 4.6m
ROAD_FLAT_CLIP_Y = 0.45        # Suppress jagged flat photogrammetry asphalt within 22m of road
RIVER_CLIP_Y = 1.1             # Suppress jagged water triangles over Shing Mun River
MASK_MIN_X = -2800.0
MASK_MIN_Z = -900.0
MASK_CELL = 2.0
MASK_W = 1600                  # Covers X=[-2800..+400]
MASK_H = 1300                  # Covers Z=[-900..+1700]

CSDI_F2_QUERY_URL = (
    "https://portal.csdi.gov.hk/server/rest/services/common/"
    "landsd_rcd_1671677054006_62261/FeatureServer/0/query"
)
FALLBACK_KEY = "ad5940a63bd344c48b0351ef1c7a905e"
FALLBACK_SHEETS = [
    "7-SE-6D", "7-SE-7C", "7-SE-11A", "7-SE-11B", "7-SE-11C", "7-SE-11D",
    "7-SE-12A", "7-SE-12B", "7-SE-12C", "7-SE-12D", "7-SE-16A", "7-SE-16B",
    "7-SW-15D", "7-SW-20B", "7-SW-20D",
]


def ecef_to_local(X, Y, Z):
    lon = math.atan2(Y, X)
    p = math.hypot(X, Y)
    lat = math.atan2(Z, p * (1.0 - WGS84_E2))
    for _ in range(4):
        s = math.sin(lat)
        N = WGS84_A / math.sqrt(1.0 - WGS84_E2 * s * s)
        lat = math.atan2(Z + WGS84_E2 * N * s, p)
    s = math.sin(lat)
    N = WGS84_A / math.sqrt(1.0 - WGS84_E2 * s * s)
    h = p / math.cos(lat) - N
    lx = (math.degrees(lon) - LON0) * M_PER_LON
    lz = -(math.degrees(lat) - LAT0) * M_PER_LAT
    return lx, h, lz


def pt_in_poly(x, z, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, zi = poly[i]
        xj, zj = poly[j]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def load_road_and_water_masks():
    """
    Build:
      1) Coarse route spatial grid (for sub-tile distance filtering)
      2) Pre-rasterized 2m x 2m O(1) byte mask (bit 1 = 22m apron, bit 2 = carriageway, bit 4 = river)
    """
    osm_path = os.path.join(REPO_DIR, "src", "renderer", "shatin-osm-routes.js")
    node_code = (
        'const fs=require("fs"),vm=require("vm"),sb={window:{}};vm.createContext(sb);'
        'vm.runInContext(fs.readFileSync(process.argv[1],"utf8"),sb);'
        'console.log(JSON.stringify(sb.window.SHATIN_OSM_ROUTES));'
    )
    osm = json.loads(subprocess.check_output(["node", "-e", node_code, osm_path]).decode("utf-8"))

    mask = bytearray(MASK_W * MASK_H)
    road_samples = []

    for rkey in ("laiho", "suntinwai"):
        for w in osm[rkey]:
            pts = w.get("pts", [])
            fl = max(1, int(w.get("fl") or 2))
            ol = max(0, int(w.get("ol") or 0))
            ow = bool(w.get("ow"))
            nm = str(w.get("nm") or "")
            is_rbt = "迴旋處" in nm or "Roundabout" in nm
            if is_rbt:
                l_carve = 10.5
                r_carve = 10.5
            elif ow:
                half_w = fl * 3.35 * 0.5
                l_carve = half_w + 2.2
                r_carve = half_w + 2.4
            else:
                l_carve = fl * 3.35 + 2.0
                r_carve = max(1, ol) * 3.35 + 2.4

            for i in range(len(pts) - 1):
                x1, z1 = pts[i]
                x2, z2 = pts[i + 1]
                dx, dz = x2 - x1, z2 - z1
                seg_len = math.hypot(dx, dz)
                if seg_len < 0.1:
                    continue
                hx, hz = dx / seg_len, dz / seg_len
                # Right normal = (-hz, hx)
                rx_n, rz_n = -hz, hx
                steps = max(1, int(seg_len / 2.0))
                for s in range(steps + 1):
                    f = s / steps
                    px = x1 + dx * f
                    pz = z1 + dz * f
                    if s % 2 == 0:
                        road_samples.append((px, pz))
                    # Stamp 22m apron (bit 1) + exact carriageway (bit 2) onto 2m mask
                    min_gx = max(0, int((px - 22.0 - MASK_MIN_X) / MASK_CELL))
                    max_gx = min(MASK_W - 1, int((px + 22.0 - MASK_MIN_X) / MASK_CELL))
                    min_gz = max(0, int((pz - 22.0 - MASK_MIN_Z) / MASK_CELL))
                    max_gz = min(MASK_H - 1, int((pz + 22.0 - MASK_MIN_Z) / MASK_CELL))
                    for gz in range(min_gz, max_gz + 1):
                        wz = MASK_MIN_Z + (gz + 0.5) * MASK_CELL
                        vz = wz - pz
                        row_off = gz * MASK_W
                        for gx in range(min_gx, max_gx + 1):
                            wx = MASK_MIN_X + (gx + 0.5) * MASK_CELL
                            vx = wx - px
                            d2 = vx * vx + vz * vz
                            if d2 <= 22.0 * 22.0:
                                idx = row_off + gx
                                mask[idx] |= 1
                                along = vx * hx + vz * hz
                                if -2.5 <= along <= 2.5:
                                    lat = vx * rx_n + vz * rz_n
                                    if -l_carve <= lat <= r_carve:
                                        mask[idx] |= 2

    cell = 25.0
    rgrid = {}
    for px, pz in road_samples:
        rgrid.setdefault((int(px // cell), int(pz // cell)), []).append((px, pz))

    # Stamp Shing Mun River water polygons (bit 4) onto 2m mask
    csdi_path = os.path.join(REPO_DIR, "src", "renderer", "shatin-csdi-data.js")
    try:
        w_code = (
            'const fs=require("fs"),vm=require("vm"),sb={window:{}};vm.createContext(sb);'
            'vm.runInContext(fs.readFileSync(process.argv[1],"utf8"),sb);'
            'console.log(JSON.stringify((sb.window.SHATIN_CSDI_DATA&&sb.window.SHATIN_CSDI_DATA.waters)||[]));'
        )
        raw_w = json.loads(subprocess.check_output(["node", "-e", w_code, csdi_path]).decode("utf-8"))
        for poly in raw_w:
            if len(poly) < 3:
                continue
            xs = [p[0] for p in poly]
            zs = [p[1] for p in poly]
            min_gx = max(0, int((min(xs) - MASK_MIN_X) / MASK_CELL))
            max_gx = min(MASK_W - 1, int((max(xs) - MASK_MIN_X) / MASK_CELL))
            min_gz = max(0, int((min(zs) - MASK_MIN_Z) / MASK_CELL))
            max_gz = min(MASK_H - 1, int((max(zs) - MASK_MIN_Z) / MASK_CELL))
            for gz in range(min_gz, max_gz + 1):
                wz = MASK_MIN_Z + (gz + 0.5) * MASK_CELL
                row_off = gz * MASK_W
                for gx in range(min_gx, max_gx + 1):
                    wx = MASK_MIN_X + (gx + 0.5) * MASK_CELL
                    if pt_in_poly(wx, wz, poly):
                        mask[row_off + gx] |= 4
    except Exception:
        pass

    return rgrid, cell, mask


def dist_to_route_fast(x, z, rgrid, cell, max_r=250.0):
    rad = int(math.ceil(max_r / cell))
    cx, cz = int(x // cell), int(z // cell)
    best2 = max_r * max_r
    for dx in range(-rad, rad + 1):
        for dz in range(-rad, rad + 1):
            for rx, rz in rgrid.get((cx + dx, cz + dz), ()):
                d2 = (x - rx) ** 2 + (z - rz) ** 2
                if d2 < best2:
                    best2 = d2
    return math.sqrt(best2)


def http_range_get(url, start, end, conn_cache=None):
    parsed = urllib.parse.urlsplit(url)
    host = parsed.netloc
    path = parsed.path + (f"?{parsed.query}" if parsed.query else "")
    headers = {
        "Range": f"bytes={start}-{end}",
        "User-Agent": "HKBusTurningSim/2.3-F2",
        "Connection": "keep-alive",
    }
    for attempt in range(3):
        conn = None
        try:
            if conn_cache is not None and host in conn_cache:
                conn = conn_cache[host]
            else:
                conn = http.client.HTTPSConnection(host, timeout=35, context=ssl.create_default_context())
                if conn_cache is not None:
                    conn_cache[host] = conn
            conn.request("GET", path, headers=headers)
            resp = conn.getresponse()
            data = resp.read()
            if resp.status in (200, 206):
                return data
            raise RuntimeError(f"HTTP {resp.status}")
        except Exception:
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass
            if conn_cache is not None and host in conn_cache:
                del conn_cache[host]
            if attempt == 2:
                raise
            time.sleep(0.6 * (attempt + 1))
    return b""


class HttpRangeFile(io.RawIOBase):
    def __init__(self, url):
        self.url = url
        self.pos = 0
        self.conn_cache = {}
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "HKBusTurningSim/2.3-F2"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            self.size = int(resp.headers["Content-Length"])

    def seekable(self):
        return True

    def readable(self):
        return True

    def seek(self, offset, whence=io.SEEK_SET):
        if whence == io.SEEK_SET:
            self.pos = offset
        elif whence == io.SEEK_CUR:
            self.pos += offset
        elif whence == io.SEEK_END:
            self.pos = self.size + offset
        return self.pos

    def tell(self):
        return self.pos

    def read(self, n=-1):
        if n < 0 or self.pos + n > self.size:
            n = self.size - self.pos
        if n <= 0:
            return b""
        data = http_range_get(self.url, self.pos, self.pos + n - 1, self.conn_cache)
        self.pos += len(data)
        return data

    def close(self):
        for c in self.conn_cache.values():
            try:
                c.close()
            except Exception:
                pass
        self.conn_cache.clear()
        super().close()


def discover_f2_sheets():
    """Query CSDI FeatureServer for all Sha Tin 1:1000 F2 Cesium 3D Tiles ZIP URLs."""
    try:
        params = urllib.parse.urlencode({
            "geometry": "114.183,22.369,114.213,22.391",
            "geometryType": "esriGeometryEnvelope",
            "inSR": "4326",
            "spatialRel": "esriSpatialRelIntersects",
            "outFields": "SHEETNO,Format_3D_Tiles",
            "returnGeometry": "false",
            "f": "json",
        })
        req = urllib.request.Request(
            f"{CSDI_F2_QUERY_URL}?{params}",
            headers={"User-Agent": "HKBusTurningSim/2.3-F2"},
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        out = {}
        for feat in data.get("features", []):
            a = feat.get("attributes", {})
            sh = a.get("SHEETNO")
            u = a.get("Format_3D_Tiles")
            if sh and u and u.startswith("http"):
                out[sh] = u
        if out:
            return sorted(out.items())
    except Exception as exc:
        print(f"Warning: CSDI F2 FeatureServer query failed ({exc}); using fallback sheet list.", flush=True)

    return [
        (sh, f"https://download.map.gov.hk/api/3d-zip/CESIUM/{sh}.zip?key={FALLBACK_KEY}")
        for sh in FALLBACK_SHEETS
    ]


def select_tileset_cut(node, target_ge):
    """Select a clean, non-overlapping REPLACE cut of .b3dm URIs from a sub-tileset quadtree."""
    children = node.get("children", [])
    ge = float(node.get("geometricError", 0.0))
    uri = node.get("content", {}).get("uri", "")
    if uri and (not children or ge <= target_ge):
        return [uri]
    out = []
    for c in children:
        out.extend(select_tileset_cut(c, target_ge))
    if not out and uri:
        return [uri]
    return out


def scan_f2_sheet(sheet_no, url, rgrid, rcell):
    """
    Read root tileset.json and selected sub-tilesets via HTTP Range to plan exact .b3dm
    byte ranges to download for this sheet (zero unused LODs!).
    """
    rf = HttpRangeFile(url)
    try:
        zip_size = rf.size
        with zipfile.ZipFile(rf) as zf:
            info_map = {info.filename: info for info in zf.infolist() if not info.is_dir()}
            if "tileset.json" not in info_map:
                return sheet_no, None
            root_ts = json.loads(zf.read("tileset.json").decode("utf-8"))
            selected_subs = []
            for ch in root_ts.get("root", {}).get("children", []):
                bv = ch.get("boundingVolume", {})
                arr = bv.get("sphere") or bv.get("box")
                if not arr or len(arr) < 3:
                    continue
                lx, _, lz = ecef_to_local(arr[0], arr[1], arr[2])
                dist = dist_to_route_fast(lx, lz, rgrid, rcell, OUTER_SUBTILE_DIST_M + 20.0)
                if dist <= OUTER_SUBTILE_DIST_M:
                    sub_uri = ch.get("content", {}).get("uri", "").strip("./")
                    sub_dir = sub_uri.split("/")[0]
                    if sub_uri in info_map:
                        selected_subs.append((sub_dir, sub_uri, dist))

            if not selected_subs:
                return sheet_no, None

            plan_tiles = []
            for sub_dir, sub_uri, dist in selected_subs:
                sub_ts = json.loads(zf.read(sub_uri).decode("utf-8"))
                T = sub_ts.get("root", {}).get("transform")
                if not T or len(T) != 16:
                    continue
                tx, ty, tz = float(T[12]), float(T[13]), float(T[14])
                target_ge = CLOSE_TARGET_GE if dist <= CLOSE_SUBTILE_DIST_M else OUTER_TARGET_GE
                tier = "close" if dist <= 85.0 else ("mid" if dist <= CLOSE_SUBTILE_DIST_M else "outer")
                b3dm_uris = select_tileset_cut(sub_ts["root"], target_ge)
                for uri in b3dm_uris:
                    full_fn = f"{sub_dir}/{uri.lstrip('./')}"
                    info = info_map.get(full_fn)
                    if not info:
                        continue
                    plan_tiles.append({
                        "fn": full_fn,
                        "sub": sub_dir,
                        "tier": tier,
                        "dist": dist,
                        "tx": tx,
                        "ty": ty,
                        "tz": tz,
                        "off": info.header_offset,
                        "csize": info.compress_size,
                        "ctype": info.compress_type,
                    })

            if not plan_tiles:
                return sheet_no, None
            return sheet_no, {
                "sheet": sheet_no,
                "url": url,
                "zip_size": zip_size,
                "sub_count": len(selected_subs),
                "tiles": plan_tiles,
            }
    finally:
        rf.close()


def extract_b3dm_mesh_and_texture(raw_b3dm, tx, ty, tz, tier):
    """
    Parse one LandsD F2 .b3dm (embedded glTF 2.0 GLB) into local Sha Tin vertices (x, h_ellip, z),
    UVs, triangle indices, and downscaled JPEG texture.
    """
    if len(raw_b3dm) < 32 or raw_b3dm[:4] != b"b3dm":
        return None
    _, _, _, ftJ, ftB, btJ, btB = struct.unpack_from("<4sIIIIII", raw_b3dm, 0)
    glb_off = 28 + ftJ + ftB + btJ + btB
    if glb_off + 20 > len(raw_b3dm) or raw_b3dm[glb_off : glb_off + 4] != b"glTF":
        return None
    j_len = struct.unpack_from("<I", raw_b3dm, glb_off + 12)[0]
    g = json.loads(raw_b3dm[glb_off + 20 : glb_off + 20 + j_len].decode("utf-8"))
    bin_off = glb_off + 20 + j_len + 8
    bvs = g.get("bufferViews", [])
    accs = g.get("accessors", [])

    # Extract & recompress each texture image
    opt_imgs = []
    max_dim = TEX_MAX_CLOSE if tier == "close" else (TEX_MAX_MID if tier == "mid" else TEX_MAX_OUTER)
    q = JPEG_Q_CLOSE if tier == "close" else (JPEG_Q_MID if tier == "mid" else JPEG_Q_OUTER)
    for img in g.get("images", []):
        bv_i = img.get("bufferView")
        if bv_i is None or bv_i >= len(bvs):
            opt_imgs.append(None)
            continue
        bv = bvs[bv_i]
        ib = raw_b3dm[bin_off + bv.get("byteOffset", 0) : bin_off + bv.get("byteOffset", 0) + bv["byteLength"]]
        im = Image.open(io.BytesIO(ib)).convert("RGB")
        w, h = im.size
        if max(w, h) > max_dim:
            sc = max_dim / float(max(w, h))
            im = im.resize((max(16, int(round(w * sc))), max(16, int(round(h * sc)))), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        im.save(out, format="JPEG", quality=q, optimize=True)
        opt_imgs.append(out.getvalue())

    # Map material index -> image index
    mat_to_img = {}
    mats = g.get("materials", [])
    texs = g.get("textures", [])
    for mi, mat in enumerate(mats):
        bct = mat.get("pbrMetallicRoughness", {}).get("baseColorTexture")
        if bct and bct.get("index") is not None and bct["index"] < len(texs):
            mat_to_img[mi] = texs[bct["index"]].get("source", 0)

    # Extract all primitives grouped by image index
    # Compute fast linear tangent frame at (tx, ty, tz) -> accurate to < 0.01m across a 150m tile!
    # Exact local origin of tile center + Jacobian d(lx, h, lz)/d(X, Y, Z):
    lx0, h0, lz0 = ecef_to_local(tx, ty, tz)
    lx_x, h_x, lz_x = ecef_to_local(tx + 1.0, ty, tz)
    lx_y, h_y, lz_y = ecef_to_local(tx, ty + 1.0, tz)
    lx_z, h_z, lz_z = ecef_to_local(tx, ty, tz + 1.0)
    jxx, jhx, jzx = lx_x - lx0, h_x - h0, lz_x - lz0
    jxy, jhy, jzy = lx_y - lx0, h_y - h0, lz_y - lz0
    jxz, jhz, jzz = lx_z - lx0, h_z - h0, lz_z - lz0

    prims_out = []
    for mesh in g.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            pos_i = attrs.get("POSITION")
            uv_i = attrs.get("TEXCOORD_0")
            idx_i = prim.get("indices")
            if pos_i is None or uv_i is None or idx_i is None:
                continue

            p_acc = accs[pos_i]
            u_acc = accs[uv_i]
            i_acc = accs[idx_i]
            p_bv = bvs[p_acc["bufferView"]]
            u_bv = bvs[u_acc["bufferView"]]
            i_bv = bvs[i_acc["bufferView"]]

            p_off = bin_off + p_bv.get("byteOffset", 0) + p_acc.get("byteOffset", 0)
            u_off = bin_off + u_bv.get("byteOffset", 0) + u_acc.get("byteOffset", 0)
            i_off = bin_off + i_bv.get("byteOffset", 0) + i_acc.get("byteOffset", 0)
            p_stride = p_bv.get("byteStride", 12)
            u_stride = u_bv.get("byteStride", 8)

            vcount = p_acc["count"]
            verts = []
            uvs = []
            for vi in range(vcount):
                gx, gy, gz = struct.unpack_from("<fff", raw_b3dm, p_off + vi * p_stride)
                u, v = struct.unpack_from("<ff", raw_b3dm, u_off + vi * u_stride)
                lx = lx0 + jxx * gx + jxy * gy + jxz * gz
                lh = h0 + jhx * gx + jhy * gy + jhz * gz
                lz = lz0 + jzx * gx + jzy * gy + jzz * gz
                verts.append((lx, lh, lz))
                uvs.append((u, v))

            icount = i_acc["count"]
            ctype = i_acc["componentType"]
            if ctype == 5123:  # UNSIGNED_SHORT
                indices = struct.unpack_from(f"<{icount}H", raw_b3dm, i_off)
            elif ctype == 5125:  # UNSIGNED_INT
                indices = struct.unpack_from(f"<{icount}I", raw_b3dm, i_off)
            elif ctype == 5121:  # UNSIGNED_BYTE
                indices = struct.unpack_from(f"<{icount}B", raw_b3dm, i_off)
            else:
                continue

            mat_i = prim.get("material", 0)
            img_i = mat_to_img.get(mat_i, 0)
            if img_i < len(opt_imgs) and opt_imgs[img_i] is not None:
                prims_out.append({
                    "verts": verts,
                    "uvs": uvs,
                    "indices": indices,
                    "img_bytes": opt_imgs[img_i],
                })

    if not prims_out:
        return None
    return prims_out


def fetch_sheet_f2_tiles(plan):
    """Download all planned .b3dm tiles for one sheet using coalesced keep-alive Range GETs."""
    url = plan["url"]
    zip_size = plan["zip_size"]
    tiles = sorted(plan["tiles"], key=lambda t: t["off"])

    spans = []
    for t in tiles:
        est_end = min(zip_size - 1, t["off"] + 256 + len(t["fn"]) + t["csize"])
        if spans and (t["off"] - spans[-1][1]) <= 131072 and (est_end - spans[-1][0]) <= 6 * 1024 * 1024:
            spans[-1][1] = max(spans[-1][1], est_end)
            spans[-1][2].append(t)
        else:
            spans.append([t["off"], est_end, [t]])

    conn_cache = {}
    parsed_tiles = []
    dl_bytes = 0
    try:
        for start, end, group in spans:
            data = http_range_get(url, start, end, conn_cache)
            dl_bytes += len(data)
            for t in group:
                rel = t["off"] - start
                if rel + 30 > len(data):
                    continue
                sig, _, _, method, _, _, _, _, _, fn_len, ex_len = struct.unpack_from("<IHHHHHIIIHH", data, rel)
                if sig != 0x04034B50:
                    continue
                dstart = rel + 30 + fn_len + ex_len
                comp = data[dstart : dstart + t["csize"]]
                if len(comp) < t["csize"]:
                    exact = t["off"] + 30 + fn_len + ex_len
                    comp = http_range_get(url, exact, exact + t["csize"] - 1, conn_cache)
                if method == 0:
                    raw = comp
                elif method == 8:
                    raw = zlib.decompress(comp, -15)
                else:
                    continue
                prims = extract_b3dm_mesh_and_texture(raw, t["tx"], t["ty"], t["tz"], t["tier"])
                if prims:
                    parsed_tiles.append({
                        "sub": t["sub"],
                        "fn": t["fn"],
                        "tier": t["tier"],
                        "dist": t["dist"],
                        "prims": prims,
                    })
    finally:
        for c in conn_cache.values():
            try:
                c.close()
            except Exception:
                pass

    return plan["sheet"], parsed_tiles, dl_bytes


GROUND_CELL = 20.0
GROUND_W = 160   # Covers X=[-2800..+400] at 20m resolution
GROUND_H = 130   # Covers Z=[-900..+1700] at 20m resolution


def build_ground_elevation_grid(all_tiles, mask):
    """
    Build a precomputed 20m O(1) float32 ground elevation grid (WGS84 ellipsoid height in m)
    from the lowest 8th-percentile F2 vertices sitting on/near the driving road (mask bit 1).
    Grounds both flat Sha Tin valley (~6.2m) and Sun Tin Wai hillside (~22m) cleanly to y=0!
    """
    cell = 60.0
    buckets = {}
    for tile in all_tiles:
        for prim in tile["prims"]:
            verts = prim["verts"]
            for i in range(0, len(verts), 4):
                lx, lh, lz = verts[i]
                gx = int((lx - MASK_MIN_X) / MASK_CELL)
                gz = int((lz - MASK_MIN_Z) / MASK_CELL)
                if 0 <= gx < MASK_W and 0 <= gz < MASK_H and (mask[gz * MASK_W + gx] & 1):
                    buckets.setdefault((int(lx // cell), int(lz // cell)), []).append(lh)

    anchors = []
    for (cx, cz), hs in buckets.items():
        if len(hs) >= 5:
            hs.sort()
            g_h = hs[max(0, int(len(hs) * 0.08))]
            anchors.append(((cx + 0.5) * cell, (cz + 0.5) * cell, g_h))

    grid = array.array("f", [6.2] * (GROUND_W * GROUND_H))
    if not anchors:
        return grid

    acell = 120.0
    agrid = {}
    for ax, az, ah in anchors:
        agrid.setdefault((int(ax // acell), int(az // acell)), []).append((ax, az, ah))

    for gz in range(GROUND_H):
        wz = MASK_MIN_Z + (gz + 0.5) * GROUND_CELL
        cz = int(wz // acell)
        row_off = gz * GROUND_W
        for gx in range(GROUND_W):
            wx = MASK_MIN_X + (gx + 0.5) * GROUND_CELL
            cx = int(wx // acell)
            num = 0.0
            den = 0.0
            for dx in (-2, -1, 0, 1, 2):
                for dz in (-2, -1, 0, 1, 2):
                    for ax, az, ah in agrid.get((cx + dx, cz + dz), ()):
                        d2 = (wx - ax) ** 2 + (wz - az) ** 2 + 400.0
                        w = 1.0 / d2
                        num += ah * w
                        den += w
            if den > 0.0:
                grid[row_off + gx] = num / den
            else:
                best = min(anchors, key=lambda a: (a[0] - wx) ** 2 + (a[1] - wz) ** 2)
                grid[row_off + gx] = best[2]
    return grid


def carve_and_compact_tile(tile, ground_grid, mask):
    """
    O(1) per-vertex road-corridor carving using pre-rasterized 2m byte mask & 20m ground grid.
    Carves driving carriageway (< 4.6m, keeping footbridges >= 4.6m), flat roadside apron (< 0.45m),
    and Shing Mun River water (< 1.1m), then compacts vertices tightly.
    """
    out_prims = []
    kept_tris = 0
    carved_tris = 0

    inv_m = 1.0 / MASK_CELL
    inv_g = 1.0 / GROUND_CELL
    min_x = MASK_MIN_X
    min_z = MASK_MIN_Z
    mw = MASK_W
    mh = MASK_H
    gw = GROUND_W
    gh = GROUND_H
    fb_y = FOOTBRIDGE_CLEAR_Y
    apron_y = ROAD_FLAT_CLIP_Y
    riv_y = RIVER_CLIP_Y

    for prim in tile["prims"]:
        verts = prim["verts"]
        uvs = prim["uvs"]
        indices = prim["indices"]

        # O(1) vertex classification
        v_x = []
        v_y = []
        v_z = []
        v_m = []
        for lx, lh, lz in verts:
            ggx = int((lx - min_x) * inv_g)
            ggz = int((lz - min_z) * inv_g)
            if ggx < 0: ggx = 0
            elif ggx >= gw: ggx = gw - 1
            if ggz < 0: ggz = 0
            elif ggz >= gh: ggz = gh - 1
            y_loc = lh - ground_grid[ggz * gw + ggx]

            mgx = int((lx - min_x) * inv_m)
            mgz = int((lz - min_z) * inv_m)
            mv = mask[mgz * mw + mgx] if (0 <= mgx < mw and 0 <= mgz < mh) else 0
            v_x.append(lx)
            v_y.append(y_loc)
            v_z.append(lz)
            v_m.append(mv)

        new_verts = []
        new_uvs = []
        new_indices = []
        remap = {}

        n_idx = len(indices)
        for t in range(0, n_idx - 2, 3):
            i0 = indices[t]
            i1 = indices[t + 1]
            i2 = indices[t + 2]
            y0, y1, y2 = v_y[i0], v_y[i1], v_y[i2]
            max_y = y0 if y0 >= y1 else y1
            if y2 > max_y: max_y = y2

            if max_y < -2.0:
                carved_tris += 1
                continue

            if max_y < fb_y:
                m_any = v_m[i0] | v_m[i1] | v_m[i2]
                # Bit 2 = driving carriageway
                if m_any & 2:
                    carved_tris += 1
                    continue
                # Check centroid in 2m mask too (catches long triangles spanning a lane)
                mx = (v_x[i0] + v_x[i1] + v_x[i2]) * 0.3333333333
                mz = (v_z[i0] + v_z[i1] + v_z[i2]) * 0.3333333333
                cgx = int((mx - min_x) * inv_m)
                cgz = int((mz - min_z) * inv_m)
                cm = mask[cgz * mw + cgx] if (0 <= cgx < mw and 0 <= cgz < mh) else 0
                if cm & 2:
                    carved_tris += 1
                    continue
                # Bit 1 = 22m roadside apron (keep flat ground crisp for sidewalks & kerbs)
                if max_y < apron_y and ((m_any | cm) & 1):
                    carved_tris += 1
                    continue
                # Bit 4 = Shing Mun River water
                if max_y < riv_y and ((m_any | cm) & 4):
                    carved_tris += 1
                    continue

            for orig_i in (i0, i1, i2):
                ni = remap.get(orig_i)
                if ni is None:
                    ni = len(new_verts)
                    remap[orig_i] = ni
                    new_verts.append((v_x[orig_i], v_y[orig_i], v_z[orig_i]))
                    new_uvs.append(uvs[orig_i])
                new_indices.append(ni)
            kept_tris += 1

        if new_indices:
            out_prims.append({
                "verts": new_verts,
                "uvs": new_uvs,
                "indices": new_indices,
                "img_bytes": prim["img_bytes"],
            })

    if not out_prims:
        return None, kept_tris, carved_tris

    # Compute tile centroid for spatial chunking
    xs = [v[0] for p in out_prims for v in p["verts"]]
    zs = [v[2] for p in out_prims for v in p["verts"]]
    return {
        "name": tile["fn"].replace("/", "_").replace(".b3dm", ""),
        "cx": (min(xs) + max(xs)) * 0.5,
        "cz": (min(zs) + max(zs)) * 0.5,
        "prims": out_prims,
    }, kept_tris, carved_tris


def pad4(buf):
    rem = len(buf) % 4
    if rem:
        buf.extend(b"\x00" * (4 - rem))


def write_glb_chunk(chunk_tiles, out_path):
    """Pack carved F2 photogrammetry meshes & JPEG textures into one standard GLB 2.0 chunk."""
    out_bin = bytearray()
    out_bvs = []
    out_accs = []
    out_imgs = []
    out_texs = []
    out_mats = []
    out_meshes = []
    out_nodes = []
    root_nodes = []

    for tile in chunk_tiles:
        mesh_prims = []
        # Deduplicate identical image bytes within a tile
        img_cache = {}
        for prim in tile["prims"]:
            verts = prim["verts"]
            uvs = prim["uvs"]
            indices = prim["indices"]
            img_bytes = prim["img_bytes"]

            img_key = id(img_bytes)
            if img_key in img_cache:
                mat_idx = img_cache[img_key]
            else:
                pad4(out_bin)
                img_off = len(out_bin)
                out_bin.extend(img_bytes)
                pad4(out_bin)
                img_bv = len(out_bvs)
                out_bvs.append({
                    "buffer": 0,
                    "byteOffset": img_off,
                    "byteLength": len(img_bytes),
                })
                img_idx = len(out_imgs)
                out_imgs.append({"bufferView": img_bv, "mimeType": "image/jpeg"})
                tex_idx = len(out_texs)
                out_texs.append({"source": img_idx, "sampler": 0})
                mat_idx = len(out_mats)
                out_mats.append({
                    "doubleSided": True,
                    "pbrMetallicRoughness": {
                        "baseColorTexture": {"index": tex_idx, "texCoord": 0},
                        "metallicFactor": 0.0,
                        "roughnessFactor": 1.0,
                    },
                })
                img_cache[img_key] = mat_idx

            # Pack POSITION (VEC3 float32)
            pad4(out_bin)
            p_off = len(out_bin)
            mn_x = mn_y = mn_z = 1e9
            mx_x = mx_y = mx_z = -1e9
            p_chunk = bytearray(len(verts) * 12)
            for vi, (vx, vy, vz) in enumerate(verts):
                struct.pack_into("<fff", p_chunk, vi * 12, vx, vy, vz)
                if vx < mn_x: mn_x = vx
                if vy < mn_y: mn_y = vy
                if vz < mn_z: mn_z = vz
                if vx > mx_x: mx_x = vx
                if vy > mx_y: mx_y = vy
                if vz > mx_z: mx_z = vz
            out_bin.extend(p_chunk)
            pad4(out_bin)
            p_bv = len(out_bvs)
            out_bvs.append({"buffer": 0, "byteOffset": p_off, "byteLength": len(p_chunk), "target": 34962})
            p_acc = len(out_accs)
            out_accs.append({
                "bufferView": p_bv,
                "componentType": 5126,
                "count": len(verts),
                "type": "VEC3",
                "min": [mn_x, mn_y, mn_z],
                "max": [mx_x, mx_y, mx_z],
            })

            # Pack TEXCOORD_0 (VEC2 float32)
            u_off = len(out_bin)
            u_chunk = bytearray(len(uvs) * 8)
            for vi, (u, v) in enumerate(uvs):
                struct.pack_into("<ff", u_chunk, vi * 8, u, v)
            out_bin.extend(u_chunk)
            pad4(out_bin)
            u_bv = len(out_bvs)
            out_bvs.append({"buffer": 0, "byteOffset": u_off, "byteLength": len(u_chunk), "target": 34962})
            u_acc = len(out_accs)
            out_accs.append({
                "bufferView": u_bv,
                "componentType": 5126,
                "count": len(uvs),
                "type": "VEC2",
            })

            # Pack INDICES (UINT16 or UINT32)
            i_off = len(out_bin)
            if len(verts) <= 65535:
                i_chunk = struct.pack(f"<{len(indices)}H", *indices)
                i_ctype = 5123
            else:
                i_chunk = struct.pack(f"<{len(indices)}I", *indices)
                i_ctype = 5125
            out_bin.extend(i_chunk)
            pad4(out_bin)
            i_bv = len(out_bvs)
            out_bvs.append({"buffer": 0, "byteOffset": i_off, "byteLength": len(i_chunk), "target": 34963})
            i_acc = len(out_accs)
            out_accs.append({
                "bufferView": i_bv,
                "componentType": i_ctype,
                "count": len(indices),
                "type": "SCALAR",
            })

            mesh_prims.append({
                "mode": 4,
                "attributes": {"POSITION": p_acc, "TEXCOORD_0": u_acc},
                "indices": i_acc,
                "material": mat_idx,
            })

        mesh_idx = len(out_meshes)
        out_meshes.append({"primitives": mesh_prims})
        node_idx = len(out_nodes)
        out_nodes.append({"name": tile["name"], "mesh": mesh_idx})
        root_nodes.append(node_idx)

    glb_json = {
        "asset": {
            "version": "2.0",
            "generator": "HK Bus Turning Simulator — LandsD Open3Dhk F2 Photogrammetry Carver",
            "copyright": "Map from Lands Department, HKSAR Government (CSDI Open Data)",
        },
        "scene": 0,
        "scenes": [{"nodes": root_nodes}],
        "nodes": out_nodes,
        "meshes": out_meshes,
        "materials": out_mats,
        "textures": out_texs,
        "images": out_imgs,
        "samplers": [{
            "wrapS": 33071,
            "wrapT": 33071,
            "magFilter": 9729,
            "minFilter": 9987,
        }],
        "accessors": out_accs,
        "bufferViews": out_bvs,
        "buffers": [{"byteLength": len(out_bin)}],
    }

    json_bytes = json.dumps(glb_json, separators=(",", ":")).encode("utf-8")
    j_rem = len(json_bytes) % 4
    if j_rem:
        json_bytes += b" " * (4 - j_rem)
    pad4(out_bin)

    total_len = 12 + 8 + len(json_bytes) + 8 + len(out_bin)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_len))
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack("<II", len(out_bin), 0x004E4942))
        f.write(out_bin)
    return total_len


def main():
    t0 = time.time()
    os.makedirs(ASSETS_DIR, exist_ok=True)
    for old in os.listdir(ASSETS_DIR):
        if old.startswith(CHUNK_PREFIX) and old.endswith(".glb"):
            os.remove(os.path.join(ASSETS_DIR, old))

    rgrid, rcell, mask = load_road_and_water_masks()
    sheets = discover_f2_sheets()
    print(f"Scanning {len(sheets)} LandsD Open3Dhk F2 Sha Tin photogrammetry sheets via HTTP Range...", flush=True)

    plans = []
    with ThreadPoolExecutor(max_workers=MAX_WORKERS_SHEET) as ex:
        futs = {ex.submit(scan_f2_sheet, sh, u, rgrid, rcell): sh for sh, u in sheets}
        for fut in as_completed(futs):
            sh = futs[fut]
            try:
                _, plan = fut.result()
                if plan:
                    plans.append(plan)
            except Exception as exc:
                print(f"  Warning: F2 sheet {sh} scan failed ({exc})", flush=True)

    tot_subs = sum(p["sub_count"] for p in plans)
    tot_b3dms = sum(len(p["tiles"]) for p in plans)
    print(
        f"Planned {tot_b3dms} F2 photogrammetry tiles across {tot_subs} Sha Tin city blocks "
        f"({len(plans)} sheets) in {time.time() - t0:.1f}s.",
        flush=True,
    )
    if tot_b3dms == 0:
        print("Warning: No F2 tiles found; keeping offline fallback.", flush=True)
        sys.exit(0)

    all_parsed = []
    tot_dl_bytes = 0
    with ThreadPoolExecutor(max_workers=MAX_WORKERS_FETCH) as ex:
        futs = {ex.submit(fetch_sheet_f2_tiles, p): p["sheet"] for p in sorted(plans, key=lambda x: x["sheet"])}
        for fut in as_completed(futs):
            sh = futs[fut]
            try:
                _, parsed, dl_b = fut.result()
                all_parsed.extend(parsed)
                tot_dl_bytes += dl_b
                print(
                    f"  Sheet {sh:8s}: {len(parsed):3d} F2 tiles fetched & decoded "
                    f"({dl_b / 1024 / 1024:.1f} MB via coalesced Range GETs)",
                    flush=True,
                )
            except Exception as exc:
                print(f"  Warning: F2 sheet {sh} fetch failed ({exc})", flush=True)

    if not all_parsed:
        print("Warning: No F2 tiles decoded; keeping offline fallback.", flush=True)
        sys.exit(0)

    t_carve = time.time()
    print("Computing smooth 20m Sha Tin road-surface elevation grid & O(1) carriageway carving...", flush=True)
    ground_grid = build_ground_elevation_grid(all_parsed, mask)

    carved_tiles = []
    tot_kept = tot_carved = 0
    for tile in all_parsed:
        ct, kept, carved = carve_and_compact_tile(tile, ground_grid, mask)
        tot_kept += kept
        tot_carved += carved
        if ct is not None:
            carved_tiles.append(ct)

    print(
        f"Road carving complete in {time.time() - t_carve:.1f}s: kept {tot_kept:,} photorealistic triangles "
        f"across {len(carved_tiles)} tiles (carved {tot_carved:,} road/water triangles cleanly).",
        flush=True,
    )

    carved_tiles.sort(key=lambda t: (int(t["cx"] // 350), t["cz"]))
    target_bytes = int(TARGET_CHUNK_MB * 1024 * 1024)
    chunks = []
    cur_list = []
    cur_est = 0
    for ct in carved_tiles:
        uniq_imgs = {id(p["img_bytes"]): len(p["img_bytes"]) for p in ct["prims"]}
        est = sum(len(p["verts"]) * 20 + len(p["indices"]) * 2 for p in ct["prims"]) + sum(uniq_imgs.values()) + 2048
        if cur_list and cur_est + est > target_bytes:
            chunks.append(cur_list)
            cur_list = []
            cur_est = 0
        cur_list.append(ct)
        cur_est += est
    if cur_list:
        chunks.append(cur_list)

    chunk_meta = []
    total_bytes = 0
    for ci, ch in enumerate(chunks):
        fname = f"{CHUNK_PREFIX}-{ci}.glb"
        fpath = os.path.join(ASSETS_DIR, fname)
        sz = write_glb_chunk(ch, fpath)
        total_bytes += sz
        chunk_meta.append({
            "file": fname,
            "count": len(ch),
            "bytes": sz,
        })
        print(f"  Wrote {fname}: {len(ch)} tiles, {sz / 1024 / 1024:.2f} MB", flush=True)

    manifest = {
        "source": "HK Lands Department Open3Dhk F2 (Full Oblique Photogrammetry — Road Carved)",
        "mode": "f2_photogrammetry",
        "unlit": True,
        "count": len(carved_tiles),
        "blocks": tot_subs,
        "triangles": tot_kept,
        "totalMB": round(total_bytes / 1024 / 1024, 2),
        "chunks": chunk_meta,
    }
    js_content = (
        "// Auto-generated by scripts/fetch-shatin-3d-buildings.py (LandsD Open3Dhk F2 Photogrammetry)\n"
        "// Attribution: Map from Lands Department, HKSAR Government (CSDI Open Data).\n"
        f"window.SHATIN_3D_BUILDINGS = {json.dumps(manifest, separators=(',', ':'))};\n"
    )
    with open(OUT_MANIFEST_JS, "w", encoding="utf-8") as f:
        f.write(js_content)

    elapsed = time.time() - t0
    print(
        f"SUCCESS: Bundled {len(carved_tiles)} F2 photorealistic Sha Tin tiles ({tot_subs} city blocks, "
        f"{tot_kept:,} tris, from {tot_dl_bytes / 1024 / 1024:.1f} MB Range fetch) into "
        f"{len(chunks)} GLB chunks ({total_bytes / 1024 / 1024:.2f} MB total) in {elapsed:.1f}s.",
        flush=True,
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Warning: F2 photogrammetry fetch aborted gracefully ({exc}); procedural fallback remains active.", flush=True)
        sys.exit(0)
