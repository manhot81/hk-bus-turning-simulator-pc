#!/usr/bin/env python3
"""
Fetch, filter, optimize & pack official Hong Kong Lands Department (Open3Dhk / CSDI)
photorealistic 3D Visualisation Map (Individualised glTF models) covering Sha Tin
HKSM Bus Exam Routes (麗豪線 & 新田圍線) into compact offline GLB chunks.

Uses coalesced HTTP Range Requests with persistent HTTPS keep-alive connections
against the official 1:1000 glTF ZIP sheets so we ONLY download roadside BUILDING/*
models (~110m corridor) instead of gigabytes of terrain/vegetation/water meshes, then
downscales & recompresses textures to fit cleanly in the offline Electron bundle at
smooth 60 FPS.

Attribution: © Map from Lands Department, HKSAR Government (Open Data / CSDI).
"""
import http.client
import io
import json
import math
import os
import re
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
    print("Warning: Pillow (PIL) not installed; skipping 3D building fetch.", flush=True)
    sys.exit(0)

REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(REPO_DIR, "src", "renderer", "assets")
OUT_MANIFEST_JS = os.path.join(ASSETS_DIR, "shatin-3d-buildings.js")
CHUNK_PREFIX = "shatin-3d-buildings"

# Exact HK1980 Grid (EPSG:2326) -> Sha Tin local Three.js (+X East, +Z South) affine calibration
# Matches scripts/build-csdi-shatin.py (<0.07m residual across full 3km x 2.5km Sha Tin corridor)
E0 = 839683.45
N0 = 827101.372
AX = (0.9995159, 0.0000970, -1.0694592)
AZ = (0.0001246, -1.0052700, 2.3155539)

# Roadside corridor filter & tiered texture resolution budgets
MAX_ROUTE_DIST_M = 155.0       # Include City One, Regal Riverside Hotel, PWH & full Sha Tin skyline
CLOSE_TEX_MAX_PX = 1024        # Roadside buildings (<= 58m): 4x sharper facades & street-level detail
MID_TEX_MAX_PX = 512           # Mid-corridor & tall towers (58..115m or height >= 28m)
FAR_TEX_MAX_PX = 384           # Background skyline buildings (115..155m)
JPEG_QUALITY_CLOSE = 76
JPEG_QUALITY_MID = 72
JPEG_QUALITY_FAR = 68
TARGET_CHUNK_MB = 8.0          # Split output into ~8MB GLB chunks for fast parallel decode
MAX_WORKERS_SHEET = 6
MAX_WORKERS_SPAN = 8           # Parallel range-span downloaders + Pillow optimizers

CSDI_QUERY_URL = (
    "https://portal.csdi.gov.hk/server/rest/services/common/"
    "landsd_rcd_1671676915450_88604/FeatureServer/0/query"
)
FALLBACK_KEY = "ad5940a63bd344c48b0351ef1c7a905e"
FALLBACK_SHEETS = [
    "7-SE-6C", "7-SE-6D", "7-SE-7C", "7-SE-7D",
    "7-SE-11A", "7-SE-11B", "7-SE-11C", "7-SE-11D",
    "7-SE-12A", "7-SE-12B", "7-SE-12C", "7-SE-12D",
    "7-SE-16A", "7-SE-16B", "7-SE-16C", "7-SE-16D",
    "7-SE-17A", "7-SW-15B", "7-SW-15D", "7-SW-20B", "7-SW-20D",
]


def hk_to_local(e, n):
    u = e - E0
    v = n - N0
    return (AX[0] * u + AX[1] * v + AX[2], AZ[0] * u + AZ[1] * v + AZ[2])


def load_route_grid():
    """Load exact 麗豪線 & 新田圍線 centerlines from src/renderer/shatin-osm-routes.js."""
    js_path = os.path.join(REPO_DIR, "src", "renderer", "shatin-osm-routes.js")
    node_code = (
        'const fs=require("fs"),vm=require("vm"),sb={window:{}};vm.createContext(sb);'
        'vm.runInContext(fs.readFileSync(process.argv[1],"utf8"),sb);'
        'console.log(JSON.stringify(sb.window.SHATIN_OSM_ROUTES));'
    )
    route_json = subprocess.check_output(["node", "-e", node_code, js_path]).decode("utf-8")
    osm = json.loads(route_json)

    samples = []
    for rkey in ("laiho", "suntinwai"):
        for w in osm[rkey]:
            pts = w["pts"]
            for i in range(len(pts) - 1):
                x1, z1 = pts[i]
                x2, z2 = pts[i + 1]
                steps = max(1, int(math.hypot(x2 - x1, z2 - z1) / 4.0))
                for s in range(steps + 1):
                    f = s / steps
                    samples.append((x1 + (x2 - x1) * f, z1 + (z2 - z1) * f))

    cell = 35.0
    grid = {}
    for rx, rz in samples:
        grid.setdefault((int(rx // cell), int(rz // cell)), []).append((rx, rz))
    return grid, cell


def dist_to_route(x, z, grid, cell, max_r=150.0):
    rad = int(math.ceil(max_r / cell))
    cx, cz = int(x // cell), int(z // cell)
    best2 = max_r * max_r
    for dx in range(-rad, rad + 1):
        for dz in range(-rad, rad + 1):
            for rx, rz in grid.get((cx + dx, cz + dz), ()):
                d2 = (x - rx) ** 2 + (z - rz) ** 2
                if d2 < best2:
                    best2 = d2
    return math.sqrt(best2)


def http_range_get(url, start, end, conn_cache=None):
    """Fetch byte range [start..end] using a reusable keep-alive HTTPSConnection."""
    parsed = urllib.parse.urlsplit(url)
    host = parsed.netloc
    path = parsed.path + (f"?{parsed.query}" if parsed.query else "")
    headers = {
        "Range": f"bytes={start}-{end}",
        "User-Agent": "HKBusTurningSim/2.3",
        "Connection": "keep-alive",
    }
    for attempt in range(3):
        conn = None
        try:
            if conn_cache is not None and host in conn_cache:
                conn = conn_cache[host]
            else:
                conn = http.client.HTTPSConnection(host, timeout=30, context=ssl.create_default_context())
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
            time.sleep(0.5 * (attempt + 1))
    return b""


class HttpRangeFile(io.RawIOBase):
    """Seekable HTTP Range-backed file-like object for fast ZIP Central Directory parsing."""

    def __init__(self, url):
        self.url = url
        self.pos = 0
        self.conn_cache = {}
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "HKBusTurningSim/2.3"})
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


def discover_shatin_sheets():
    """Query CSDI FeatureServer for all Sha Tin 1:1000 glTF sheet URLs intersecting the routes."""
    try:
        params = urllib.parse.urlencode({
            "geometry": "114.183,22.369,114.213,22.391",
            "geometryType": "esriGeometryEnvelope",
            "inSR": "4326",
            "spatialRel": "esriSpatialRelIntersects",
            "outFields": "SHEETNO,Format_glTF",
            "returnGeometry": "false",
            "f": "json",
        })
        req = urllib.request.Request(
            f"{CSDI_QUERY_URL}?{params}",
            headers={"User-Agent": "HKBusTurningSim/2.3"},
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        out = {}
        for feat in data.get("features", []):
            a = feat.get("attributes", {})
            sh = a.get("SHEETNO")
            url = a.get("Format_glTF")
            if sh and url and url.startswith("http"):
                out[sh] = url
        if out:
            return sorted(out.items())
    except Exception as exc:
        print(f"Warning: CSDI FeatureServer query failed ({exc}); using fallback sheet list.", flush=True)

    return [
        (sh, f"https://download.map.gov.hk/api/3d-zip/GLTF/{sh}.zip?key={FALLBACK_KEY}")
        for sh in FALLBACK_SHEETS
    ]


def scan_sheet_buildings(sheet_no, url, route_grid, route_cell):
    """Read only the remote ZIP Central Directory and identify roadside BUILDING/* entries."""
    rf = HttpRangeFile(url)
    try:
        zip_size = rf.size
        by_bid = {}
        with zipfile.ZipFile(rf) as zf:
            for info in zf.infolist():
                fn = info.filename
                if not fn.startswith("BUILDING/") or info.is_dir():
                    continue
                parts = fn.split("/")
                if len(parts) < 3:
                    continue
                bid = parts[1]
                m = re.match(r"^B(\d{5})(\d{5})", bid)
                if not m:
                    continue
                e = 800000 + int(m.group(1))
                n = 800000 + int(m.group(2))
                x, z = hk_to_local(e, n)
                d = dist_to_route(x, z, route_grid, route_cell, MAX_ROUTE_DIST_M + 10.0)
                if d <= MAX_ROUTE_DIST_M:
                    rec = by_bid.setdefault(bid, {
                        "bid": bid,
                        "sheet": sheet_no,
                        "url": url,
                        "zip_size": zip_size,
                        "dist": d,
                        "x": x,
                        "z": z,
                        "entries": [],
                    })
                    rec["entries"].append((
                        fn,
                        info.header_offset,
                        info.compress_size,
                        info.compress_type,
                    ))
        return sheet_no, by_bid
    finally:
        rf.close()


def optimize_texture(raw_bytes, tier):
    """Downscale and compress photographic building texture by distance tier ('close'|'mid'|'far')."""
    im = Image.open(io.BytesIO(raw_bytes))
    w, h = im.size
    has_real_alpha = False
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        rgba = im.convert("RGBA")
        amin, _ = rgba.getchannel("A").getextrema()
        if amin < 245:
            has_real_alpha = True
            im = rgba
        else:
            im = rgba.convert("RGB")
    elif im.mode != "RGB":
        im = im.convert("RGB")

    if has_real_alpha:
        max_dim = 512 if tier == "close" else 256
    elif tier == "close":
        max_dim = CLOSE_TEX_MAX_PX
    elif tier == "mid":
        max_dim = MID_TEX_MAX_PX
    else:
        max_dim = FAR_TEX_MAX_PX

    if max(w, h) > max_dim:
        scale = max_dim / float(max(w, h))
        nw = max(16, int(round(w * scale)))
        nh = max(16, int(round(h * scale)))
        im = im.resize((nw, nh), Image.Resampling.LANCZOS)

    out = io.BytesIO()
    if has_real_alpha:
        im.save(out, format="PNG", optimize=True)
        return out.getvalue(), "image/png", True
    else:
        q = JPEG_QUALITY_CLOSE if tier == "close" else (JPEG_QUALITY_MID if tier == "mid" else JPEG_QUALITY_FAR)
        im.save(out, format="JPEG", quality=q, optimize=True)
        return out.getvalue(), "image/jpeg", False


def build_processed_record(rec, files, route_grid, route_cell):
    """Parse glTF, optimize textures, and verify road clearance for one building."""
    gltf_key = next((k for k in files if k.endswith(".gltf")), None)
    bin_key = next((k for k in files if k.endswith(".bin")), None)
    if not gltf_key or not bin_key:
        return None

    gltf = json.loads(files[gltf_key].decode("utf-8"))
    raw_bin = files[bin_key]
    nodes = gltf.get("nodes", [])
    meshes = gltf.get("meshes", [])
    accessors = gltf.get("accessors", [])
    if not nodes or not meshes or not accessors:
        return None

    m = nodes[0].get("matrix")
    if not m or len(m) != 16:
        return None
    e_node = float(m[12])
    base_h = float(m[13])
    n_node = -float(m[14])

    min_vz = 1e9
    max_vz = -1e9
    max_span = 0.0
    for mesh in meshes:
        for prim in mesh.get("primitives", []):
            pos_idx = prim.get("attributes", {}).get("POSITION")
            if pos_idx is not None and pos_idx < len(accessors):
                acc = accessors[pos_idx]
                mn = acc.get("min")
                mx = acc.get("max")
                if mn and mx and len(mn) >= 3 and len(mx) >= 3:
                    min_vz = min(min_vz, float(mn[2]))
                    max_vz = max(max_vz, float(mx[2]))
                    max_span = max(max_span, float(mx[0] - mn[0]), float(mx[1] - mn[1]))
    if min_vz > 1e8:
        min_vz, max_vz = 0.0, 12.0

    tx, tz = hk_to_local(e_node, n_node)
    # Never allow low ground-level structure to sit directly on the driving centerline
    if min_vz < 4.2 and dist_to_route(tx, tz, route_grid, route_cell, 10.0) < 4.5:
        return None

    height = max_vz - min_vz
    if rec["dist"] <= 58.0 or (rec["dist"] <= 85.0 and (height >= 28.0 or max_span >= 42.0)):
        tier = "close"
    elif rec["dist"] <= 115.0 or height >= 28.0:
        tier = "mid"
    else:
        tier = "far"

    base_dir = os.path.dirname(gltf_key)
    opt_images = []
    for img_def in gltf.get("images", []):
        uri = img_def.get("uri", "")
        full_k = f"{base_dir}/{uri}" if base_dir else uri
        img_raw = files.get(full_k)
        if not img_raw:
            low = uri.lower()
            img_raw = next((v for k, v in files.items() if os.path.basename(k).lower() == low), None)
        if not img_raw:
            opt_images.append(None)
            continue
        opt_images.append(optimize_texture(img_raw, tier))

    return {
        "bid": rec["bid"],
        "tx": tx,
        "tz": tz,
        "base_h": base_h,
        "min_vz": min_vz,
        "max_vz": max_vz,
        "dist": rec["dist"],
        "gltf": gltf,
        "bin": raw_bin,
        "images": opt_images,
    }


def fetch_and_optimize_sheet(sheet_no, sheet_recs, route_grid, route_cell):
    """
    Download ALL selected buildings in one sheet using coalesced contiguous Range spans
    (gap <= 128KB, max span 5MB) over a single keep-alive HTTPS connection, then decode
    and optimize each building's textures.
    """
    if not sheet_recs:
        return sheet_no, [], 0
    url = sheet_recs[0]["url"]
    zip_size = sheet_recs[0]["zip_size"]

    # Flatten all entries belonging to all selected buildings in this sheet
    flat = []
    for rec in sheet_recs:
        bid = rec["bid"]
        for fn, off, csize, ctype in rec["entries"]:
            flat.append((off, bid, fn, csize, ctype))
    flat.sort(key=lambda t: t[0])

    # Coalesce entries into compact contiguous HTTP Range spans
    spans = []
    for off, bid, fn, csize, ctype in flat:
        est_end = min(zip_size - 1, off + 256 + len(fn) + csize)
        if spans and (off - spans[-1][1]) <= 131072 and (est_end - spans[-1][0]) <= 5 * 1024 * 1024:
            spans[-1][1] = max(spans[-1][1], est_end)
            spans[-1][2].append((off, bid, fn, csize, ctype))
        else:
            spans.append([off, est_end, [(off, bid, fn, csize, ctype)]])

    conn_cache = {}
    bldg_files = {rec["bid"]: {} for rec in sheet_recs}
    fetched_bytes = 0
    try:
        for start, end, group in spans:
            data = http_range_get(url, start, end, conn_cache)
            fetched_bytes += len(data)
            for off, bid, fn, csize, ctype in group:
                rel = off - start
                if rel + 30 > len(data):
                    continue
                sig, _, _, method, _, _, _, _, _, fn_len, ex_len = struct.unpack_from("<IHHHHHIIIHH", data, rel)
                if sig != 0x04034B50:
                    continue
                dstart = rel + 30 + fn_len + ex_len
                comp = data[dstart : dstart + csize]
                if len(comp) < csize:
                    exact_start = off + 30 + fn_len + ex_len
                    comp = http_range_get(url, exact_start, exact_start + csize - 1, conn_cache)
                if method == 0:
                    raw = comp
                elif method == 8:
                    raw = zlib.decompress(comp, -15)
                else:
                    continue
                bldg_files[bid][fn] = raw
    finally:
        for c in conn_cache.values():
            try:
                c.close()
            except Exception:
                pass

    out = []
    for rec in sheet_recs:
        try:
            res = build_processed_record(rec, bldg_files[rec["bid"]], route_grid, route_cell)
            if res is not None:
                out.append(res)
        except Exception:
            pass
    return sheet_no, out, fetched_bytes


def compute_local_ground_mpd(buildings):
    """
    Compute local ground elevation (minimum BaseHeight mPD within 85m among ground-level
    buildings) so towers on podiums stay seated on their podiums while hillside estates
    (like Sun Tin Wai) sit cleanly grounded onto the flat y=0 road plane.
    """
    cell = 90.0
    ggrid = {}
    for b in buildings:
        if b["min_vz"] <= 1.5:
            ggrid.setdefault((int(b["tx"] // cell), int(b["tz"] // cell)), []).append(b)

    for b in buildings:
        cx, cz = int(b["tx"] // cell), int(b["tz"] // cell)
        min_bh = b["base_h"]
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for nb in ggrid.get((cx + dx, cz + dz), ()):
                    if (nb["tx"] - b["tx"]) ** 2 + (nb["tz"] - b["tz"]) ** 2 <= 85.0 * 85.0:
                        if nb["base_h"] < min_bh:
                            min_bh = nb["base_h"]
        y_off = b["base_h"] - min_bh
        if y_off < 0.8:
            y_off = -0.15
        elif y_off > 18.0:
            y_off = 18.0
        b["y_offset"] = y_off


def pad4(buf):
    rem = len(buf) % 4
    if rem:
        buf.extend(b"\x00" * (4 - rem))


def write_glb_chunk(chunk_buildings, out_path):
    """Pack a list of processed buildings into a single self-contained binary GLB (glTF 2.0)."""
    out_bin = bytearray()
    out_buffer_views = []
    out_accessors = []
    out_images = []
    out_textures = []
    out_materials = []
    out_meshes = []
    out_nodes = []
    root_nodes = []

    for b in chunk_buildings:
        g = b["gltf"]
        raw_bin = b["bin"]

        pad4(out_bin)
        bin_base = len(out_bin)
        out_bin.extend(raw_bin)
        pad4(out_bin)

        bv_offset = len(out_buffer_views)
        for bv in g.get("bufferViews", []):
            nbv = dict(bv)
            nbv["buffer"] = 0
            nbv["byteOffset"] = bv.get("byteOffset", 0) + bin_base
            out_buffer_views.append(nbv)

        acc_offset = len(out_accessors)
        for acc in g.get("accessors", []):
            nacc = dict(acc)
            if "bufferView" in nacc:
                nacc["bufferView"] = nacc["bufferView"] + bv_offset
            out_accessors.append(nacc)

        img_map = {}
        img_has_alpha = {}
        for i, img_item in enumerate(b["images"]):
            if img_item is None:
                continue
            img_bytes, mime, has_alpha = img_item
            pad4(out_bin)
            img_off = len(out_bin)
            out_bin.extend(img_bytes)
            pad4(out_bin)
            bv_idx = len(out_buffer_views)
            out_buffer_views.append({
                "buffer": 0,
                "byteOffset": img_off,
                "byteLength": len(img_bytes),
            })
            img_idx = len(out_images)
            out_images.append({
                "bufferView": bv_idx,
                "mimeType": mime,
            })
            img_map[i] = img_idx
            img_has_alpha[i] = has_alpha

        tex_map = {}
        tex_has_alpha = {}
        for i, tex in enumerate(g.get("textures", [])):
            src_i = tex.get("source")
            if src_i in img_map:
                t_idx = len(out_textures)
                out_textures.append({
                    "source": img_map[src_i],
                    "sampler": 0,
                })
                tex_map[i] = t_idx
                tex_has_alpha[i] = img_has_alpha.get(src_i, False)

        mat_offset = len(out_materials)
        for mat in g.get("materials", []):
            nmat = {"name": mat.get("name", b["bid"]), "doubleSided": True}
            pbr = dict(mat.get("pbrMetallicRoughness", {}))
            pbr["metallicFactor"] = 0.0
            pbr["roughnessFactor"] = 0.92
            bct = pbr.get("baseColorTexture")
            use_alpha = False
            if bct and bct.get("index") in tex_map:
                old_ti = bct["index"]
                pbr["baseColorTexture"] = {
                    "index": tex_map[old_ti],
                    "texCoord": bct.get("texCoord", 0),
                }
                use_alpha = tex_has_alpha.get(old_ti, False)
            elif "baseColorTexture" in pbr:
                del pbr["baseColorTexture"]
            nmat["pbrMetallicRoughness"] = pbr
            if use_alpha and mat.get("alphaMode") in ("BLEND", "MASK"):
                nmat["alphaMode"] = "MASK"
                nmat["alphaCutoff"] = 0.35
            out_materials.append(nmat)

        mesh_offset = len(out_meshes)
        for mesh in g.get("meshes", []):
            new_prims = []
            for prim in mesh.get("primitives", []):
                nprim = {"mode": prim.get("mode", 4), "attributes": {}}
                for attr_k, attr_v in prim.get("attributes", {}).items():
                    nprim["attributes"][attr_k] = attr_v + acc_offset
                if "indices" in prim:
                    nprim["indices"] = prim["indices"] + acc_offset
                if "material" in prim:
                    nprim["material"] = prim["material"] + mat_offset
                new_prims.append(nprim)
            out_meshes.append({"primitives": new_prims})

        m_local = [
            AX[0], 0.0, AZ[0], 0.0,
            AX[1], 0.0, AZ[1], 0.0,
            0.0,   1.0, 0.0,   0.0,
            b["tx"], b["y_offset"], b["tz"], 1.0,
        ]
        if len(g.get("meshes", [])) == 1:
            n_idx = len(out_nodes)
            out_nodes.append({
                "name": b["bid"],
                "mesh": mesh_offset,
                "matrix": m_local,
            })
            root_nodes.append(n_idx)
        else:
            child_idxs = []
            for mi in range(len(g.get("meshes", []))):
                ci = len(out_nodes)
                out_nodes.append({"mesh": mesh_offset + mi})
                child_idxs.append(ci)
            n_idx = len(out_nodes)
            out_nodes.append({
                "name": b["bid"],
                "matrix": m_local,
                "children": child_idxs,
            })
            root_nodes.append(n_idx)

    glb_json = {
        "asset": {
            "version": "2.0",
            "generator": "HK Bus Turning Simulator — LandsD Open3Dhk Optimizer",
            "copyright": "Map from Lands Department, HKSAR Government (CSDI Open Data)",
        },
        "scene": 0,
        "scenes": [{"nodes": root_nodes}],
        "nodes": out_nodes,
        "meshes": out_meshes,
        "materials": out_materials,
        "textures": out_textures,
        "images": out_images,
        "samplers": [{
            "wrapS": 10497,
            "wrapT": 10497,
            "magFilter": 9729,
            "minFilter": 9987,
        }],
        "accessors": out_accessors,
        "bufferViews": out_buffer_views,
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

    route_grid, route_cell = load_route_grid()
    sheets = discover_shatin_sheets()
    print(f"Scanning {len(sheets)} LandsD Open3Dhk Sha Tin 1:1000 sheets via HTTP Range...", flush=True)

    seen_bids = set()
    by_sheet = {}
    with ThreadPoolExecutor(max_workers=MAX_WORKERS_SHEET) as ex:
        futs = {ex.submit(scan_sheet_buildings, sh, url, route_grid, route_cell): sh for sh, url in sheets}
        for fut in as_completed(futs):
            sh = futs[fut]
            try:
                _, by_bid = fut.result()
                kept = []
                for bid, rec in by_bid.items():
                    if bid not in seen_bids:
                        seen_bids.add(bid)
                        kept.append(rec)
                if kept:
                    by_sheet[sh] = kept
            except Exception as exc:
                print(f"  Warning: sheet {sh} scan failed ({exc})", flush=True)

    tot_found = sum(len(v) for v in by_sheet.values())
    print(
        f"Found {tot_found} unique roadside 3D buildings across {len(by_sheet)} active sheets "
        f"(within {MAX_ROUTE_DIST_M:.0f}m of Lai Ho & Sun Tin Wai routes) in {time.time() - t0:.1f}s.",
        flush=True,
    )
    if tot_found == 0:
        print("Warning: No buildings found; keeping offline procedural fallback.", flush=True)
        sys.exit(0)

    processed = []
    tot_dl_bytes = 0
    with ThreadPoolExecutor(max_workers=MAX_WORKERS_SPAN) as ex:
        futs = {
            ex.submit(fetch_and_optimize_sheet, sh, recs, route_grid, route_cell): sh
            for sh, recs in sorted(by_sheet.items())
        }
        for fut in as_completed(futs):
            sh = futs[fut]
            try:
                _, items, dl_b = fut.result()
                processed.extend(items)
                tot_dl_bytes += dl_b
                print(
                    f"  Sheet {sh:8s}: {len(items):3d} buildings optimized "
                    f"(downloaded {dl_b / 1024 / 1024:.1f} MB via coalesced Range GETs)",
                    flush=True,
                )
            except Exception as exc:
                print(f"  Warning: sheet {sh} fetch failed ({exc})", flush=True)

    if not processed:
        print("Warning: Failed to process buildings; keeping offline procedural fallback.", flush=True)
        sys.exit(0)

    compute_local_ground_mpd(processed)
    processed.sort(key=lambda b: (int(b["tx"] // 350), b["tz"]))

    target_bytes = int(TARGET_CHUNK_MB * 1024 * 1024)
    chunks = []
    cur_list = []
    cur_est = 0
    for b in processed:
        est = len(b["bin"]) + sum(len(im[0]) for im in b["images"] if im is not None) + 2048
        if cur_list and cur_est + est > target_bytes:
            chunks.append(cur_list)
            cur_list = []
            cur_est = 0
        cur_list.append(b)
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
        xs = [b["tx"] for b in ch]
        zs = [b["tz"] for b in ch]
        chunk_meta.append({
            "file": fname,
            "count": len(ch),
            "bytes": sz,
            "minX": round(min(xs), 1),
            "maxX": round(max(xs), 1),
            "minZ": round(min(zs), 1),
            "maxZ": round(max(zs), 1),
        })
        print(f"  Wrote {fname}: {len(ch)} buildings, {sz / 1024 / 1024:.2f} MB", flush=True)

    manifest = {
        "source": "HK Lands Department Open3Dhk (CSDI 3D Visualisation Map — Individualised glTF)",
        "count": len(processed),
        "totalMB": round(total_bytes / 1024 / 1024, 2),
        "chunks": chunk_meta,
    }
    js_content = (
        "// Auto-generated by scripts/fetch-shatin-3d-buildings.py\n"
        "// Attribution: © Map from Lands Department, HKSAR Government (CSDI Open Data).\n"
        f"window.SHATIN_3D_BUILDINGS = {json.dumps(manifest, separators=(',', ':'))};\n"
    )
    with open(OUT_MANIFEST_JS, "w", encoding="utf-8") as f:
        f.write(js_content)

    elapsed = time.time() - t0
    print(
        f"SUCCESS: Bundled {len(processed)} real LandsD 3D Sha Tin buildings "
        f"(from {tot_dl_bytes / 1024 / 1024:.1f} MB Range fetch) into {len(chunks)} GLB chunks "
        f"({total_bytes / 1024 / 1024:.2f} MB total) in {elapsed:.1f}s.",
        flush=True,
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Warning: 3D building fetch aborted gracefully ({exc}); procedural fallback remains active.", flush=True)
        sys.exit(0)
