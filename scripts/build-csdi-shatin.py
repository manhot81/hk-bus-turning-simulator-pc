#!/usr/bin/env python3
"""
Compile Hong Kong Government CSDI (Lands Department iB1000 1:1000 + Building + Transport Department)
official surveyed spatial data for Sha Tin HKSM Bus Exam Routes (麗豪線 & 新田圍線)
into a compact, 100% offline Three.js-ready dataset: src/renderer/shatin-csdi-data.js.

Source Attribution (DATA.GOV.HK / CSDI Open Data):
- Lands Department: Digital Topographic Map iB1000 (CartoTransLine RM, HydroPolygon, UtilityPoint LPO)
- Lands Department: Building (exact 1:1000 surveyed footprints, BaseHeight, TopHeight, names)
- Transport Department: Road Network (Traffic Signal Junctions, Bus-Only Lanes)
"""
import glob
import json
import math
import os
import subprocess
import zipfile
import xml.etree.ElementTree as ET

REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/0257b2a6-8a7b-405f-9204-4a02e4d9f551/scratch/csdi"
OUT_JS = os.path.join(REPO_DIR, "src", "renderer", "shatin-csdi-data.js")

# ---------------------------------------------------------------------------
# 1. Load existing OSM route centerlines & exact HK1980 -> local (x, z) fit
# ---------------------------------------------------------------------------
route_json = subprocess.check_output([
    "node", "-e",
    'const fs=require("fs"),vm=require("vm"),sb={window:{}};vm.createContext(sb);'
    'vm.runInContext(fs.readFileSync("src/renderer/shatin-osm-routes.js","utf8"),sb);'
    'console.log(JSON.stringify(sb.window.SHATIN_OSM_ROUTES));'
], cwd=REPO_DIR).decode("utf-8")
OSM = json.loads(route_json)

# Exact affine calibration (verified <0.07m residual across full 3km x 2.5km Sha Tin bbox)
E0 = 839683.45
N0 = 827101.372
AX = (0.9995159, 0.0000970, -1.0694592)
AZ = (0.0001246, -1.0052700, 2.3155539)


def hk_to_local(e, n):
    u = e - E0
    v = n - N0
    return (AX[0] * u + AX[1] * v + AX[2], AZ[0] * u + AZ[1] * v + AZ[2])


def round1(v):
    return round(v, 1)


# Build dense spatial grid of all route centerline segments (every 2.5m) for accurate distance checks
route_samples = []
route_segs = []
for rkey in ("laiho", "suntinwai"):
    for w in OSM[rkey]:
        pts = w["pts"]
        for i in range(len(pts) - 1):
            x1, z1 = pts[i]
            x2, z2 = pts[i + 1]
            route_segs.append((x1, z1, x2, z2))
            seg_len = math.hypot(x2 - x1, z2 - z1)
            steps = max(1, int(seg_len / 2.5))
            for s in range(steps + 1):
                f = s / steps
                route_samples.append((x1 + (x2 - x1) * f, z1 + (z2 - z1) * f))

CELL = 30.0
rgrid = {}
for rx, rz in route_samples:
    rgrid.setdefault((int(rx // CELL), int(rz // CELL)), []).append((rx, rz))


def dist_to_route(x, z, max_r):
    rad = int(math.ceil(max_r / CELL))
    cx, cz = int(x // CELL), int(z // CELL)
    best2 = max_r * max_r
    for dx in range(-rad, rad + 1):
        for dz in range(-rad, rad + 1):
            for rx, rz in rgrid.get((cx + dx, cz + dz), ()):
                d2 = (x - rx) ** 2 + (z - rz) ** 2
                if d2 < best2:
                    best2 = d2
    return math.sqrt(best2)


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


def poly_contains_any_route_pt(poly):
    xs = [p[0] for p in poly]
    zs = [p[1] for p in poly]
    min_x, max_x = min(xs), max(xs)
    min_z, max_z = min(zs), max(zs)
    for cx in range(int(min_x // CELL), int(max_x // CELL) + 1):
        for cz in range(int(min_z // CELL), int(max_z // CELL) + 1):
            for rx, rz in rgrid.get((cx, cz), ()):
                if min_x <= rx <= max_x and min_z <= rz <= max_z and pt_in_poly(rx, rz, poly):
                    return True
    return False


def pt_seg_dist(p, a, b):
    dx = b[0] - a[0]
    dz = b[1] - a[1]
    l2 = dx * dx + dz * dz
    if l2 < 1e-8:
        return math.hypot(p[0] - a[0], p[1] - a[1])
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2))
    return math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz))


def dp_simplify(pts, eps):
    if len(pts) <= 2:
        return pts
    keep = [False] * len(pts)
    keep[0] = True
    keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        s, e = stack.pop()
        if e <= s + 1:
            continue
        max_d = 0.0
        max_i = -1
        for i in range(s + 1, e):
            d = pt_seg_dist(pts[i], pts[s], pts[e])
            if d > max_d:
                max_d = d
                max_i = i
        if max_d > eps and max_i > 0:
            keep[max_i] = True
            stack.append((s, max_i))
            stack.append((max_i, e))
    return [pts[i] for i in range(len(pts)) if keep[i]]


def poly_area_and_perim(pts):
    n = len(pts)
    if n < 3:
        return 0.0, 0.0
    a = 0.0
    p = 0.0
    for i in range(n):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % n]
        a += x1 * z2 - x2 * z1
        p += math.hypot(x2 - x1, z2 - z1)
    return abs(a) * 0.5, p


def parse_poslist_3d(text):
    nums = [float(v) for v in text.split()]
    out = []
    # iB1000 GML EPSG:2326 srsDimension=3: (Northing, Easting, Z)
    for i in range(0, len(nums) - 2, 3):
        n_val, e_val = nums[i], nums[i + 1]
        if n_val > e_val:
            e_val, n_val = n_val, e_val
        x, z = hk_to_local(e_val, n_val)
        if not out or math.hypot(x - out[-1][0], z - out[-1][1]) >= 0.04:
            out.append((x, z))
    return out


# ---------------------------------------------------------------------------
# 2. Parse all 16 iB1000 GML sheets: RM Kerbs, LPO Lamp Posts, River Polygons
# ---------------------------------------------------------------------------
raw_rm_chains = []
seen_rm_keys = set()
raw_lamps = []
seen_lamp_ids = set()
raw_waters = []
seen_water_keys = set()

zips = sorted(glob.glob(os.path.join(SCRATCH_DIR, "sheets", "*.zip")))
print(f"Parsing {len(zips)} iB1000 GML sheets...")

for zpath in zips:
    zf = zipfile.ZipFile(zpath)
    for nm in zf.namelist():
        if nm.endswith("CartoTransLine.gml"):
            root = ET.fromstring(zf.read(nm))
            for el in root.iter():
                if not el.tag.endswith("CartoTransLine"):
                    continue
                lid = None
                ltype = None
                lstat = None
                pos_text = None
                for c in el:
                    ct = c.tag.split("}")[-1]
                    if ct == "CARTOTRANSPORTATIONLINEID":
                        lid = (c.text or "").strip()
                    elif ct == "TRANSPORTATIONLINETYPE":
                        ltype = (c.text or "").strip()
                    elif ct == "TRANSPORTATIONLINESTATUS":
                        lstat = (c.text or "").strip()
                    elif ct == "curveProperty":
                        for pl in c.iter():
                            if pl.tag.endswith("posList") and pl.text:
                                pos_text = pl.text.strip()
                                break
                if ltype != "RM" or lstat != "E" or not pos_text:
                    continue
                pts = parse_poslist_3d(pos_text)
                if len(pts) < 2:
                    continue
                dedup_key = (lid, round(pts[0][0], 1), round(pts[0][1], 1), round(pts[-1][0], 1), round(pts[-1][1], 1))
                if dedup_key in seen_rm_keys:
                    continue
                near_flags = [dist_to_route(p[0], p[1], 44.0) < 42.0 for p in pts]
                if not any(near_flags):
                    continue
                seen_rm_keys.add(dedup_key)
                is_closed = math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 0.35
                if is_closed or all(near_flags):
                    raw_rm_chains.append(pts)
                else:
                    n = len(pts)
                    cur = []
                    for i in range(n):
                        keep = near_flags[i] or (i > 0 and near_flags[i - 1]) or (i + 1 < n and near_flags[i + 1])
                        if keep:
                            cur.append(pts[i])
                        else:
                            if len(cur) >= 2:
                                raw_rm_chains.append(cur)
                            cur = []
                    if len(cur) >= 2:
                        raw_rm_chains.append(cur)

        elif nm.endswith("UtilityPoint.gml"):
            root = ET.fromstring(zf.read(nm))
            for el in root.iter():
                if not el.tag.endswith("UtilityPoint"):
                    continue
                uid = None
                utype = None
                ustat = None
                pos_text = None
                for c in el:
                    ct = c.tag.split("}")[-1]
                    if ct == "UTILITYPOINTID":
                        uid = (c.text or "").strip()
                    elif ct == "UTILITYPOINTTYPE":
                        utype = (c.text or "").strip()
                    elif ct == "STATUS":
                        ustat = (c.text or "").strip()
                    elif ct == "pointProperty":
                        for pl in c.iter():
                            if pl.tag.endswith("pos") and pl.text:
                                pos_text = pl.text.strip()
                                break
                if utype != "LPO" or ustat != "E" or not pos_text or uid in seen_lamp_ids:
                    continue
                nums = [float(v) for v in pos_text.split()]
                if len(nums) < 2:
                    continue
                n_val, e_val = nums[0], nums[1]
                if n_val > e_val:
                    e_val, n_val = n_val, e_val
                lx, lz = hk_to_local(e_val, n_val)
                d_rt = dist_to_route(lx, lz, 24.0)
                if 3.2 <= d_rt < 22.0:
                    seen_lamp_ids.add(uid)
                    raw_lamps.append((lx, lz))

        elif nm.endswith("HydroPolygon.gml"):
            root = ET.fromstring(zf.read(nm))
            for el in root.iter():
                if not el.tag.endswith("HydroPolygon"):
                    continue
                hid = None
                htype = None
                pos_list = []
                for c in el:
                    ct = c.tag.split("}")[-1]
                    if ct == "HYDROPOLYGONID":
                        hid = (c.text or "").strip()
                    elif ct == "HYDROPOLYGONTYPE":
                        htype = (c.text or "").strip()
                    elif ct == "surfaceProperty":
                        for ext in c.iter():
                            if ext.tag.endswith("exterior"):
                                for pl in ext.iter():
                                    if pl.tag.endswith("posList") and pl.text:
                                        pos_list.append(pl.text.strip())
                if htype not in ("RIV", "CHA", "NUL") or not pos_list:
                    continue
                for pos_text in pos_list:
                    pts = parse_poslist_3d(pos_text)
                    if len(pts) < 4:
                        continue
                    wkey = (hid, round(pts[0][0], 0), round(pts[0][1], 0), len(pts))
                    if wkey in seen_water_keys:
                        continue
                    if any(dist_to_route(p[0], p[1], 240.0) < 230.0 for p in pts[::max(1, len(pts) // 16)]):
                        seen_water_keys.add(wkey)
                        simp = dp_simplify(pts, 0.85)
                        if len(simp) >= 4:
                            ring = simp[:-1] if math.hypot(simp[0][0] - simp[-1][0], simp[0][1] - simp[-1][1]) < 0.6 else simp
                            area, _ = poly_area_and_perim(ring)
                            if area >= 60.0 and len(ring) >= 3:
                                raw_waters.append(ring)

print(f"Raw extracted: RM chains={len(raw_rm_chains)}, LPO lamps={len(raw_lamps)}, water polys={len(raw_waters)}")

# ---------------------------------------------------------------------------
# 3. Stitch connected RM kerb chains across sheet boundaries & filter underpass crossings
# ---------------------------------------------------------------------------
def snap_key(pt):
    return (round(pt[0] * 5.0), round(pt[1] * 5.0))


chains = [list(c) for c in raw_rm_chains if len(c) >= 2]
stitched = True
while stitched:
    stitched = False
    end_map = {}
    used = [False] * len(chains)
    for i, ch in enumerate(chains):
        if math.hypot(ch[0][0] - ch[-1][0], ch[0][1] - ch[-1][1]) < 0.25:
            continue
        end_map.setdefault(snap_key(ch[0]), []).append((i, 0))
        end_map.setdefault(snap_key(ch[-1]), []).append((i, 1))
    new_chains = []
    for i, ch in enumerate(chains):
        if used[i]:
            continue
        used[i] = True
        cur = list(ch)
        for _ in range(30):
            if math.hypot(cur[0][0] - cur[-1][0], cur[0][1] - cur[-1][1]) < 0.25:
                break
            extended = False
            for j, side in end_map.get(snap_key(cur[-1]), ()):
                if used[j]:
                    continue
                used[j] = True
                other = chains[j] if side == 0 else list(reversed(chains[j]))
                cur.extend(other[1:])
                extended = True
                stitched = True
                break
            if extended:
                continue
            for j, side in end_map.get(snap_key(cur[0]), ()):
                if used[j]:
                    continue
                used[j] = True
                other = list(reversed(chains[j])) if side == 0 else chains[j]
                cur = other[:-1] + cur
                extended = True
                stitched = True
                break
            if not extended:
                break
        new_chains.append(cur)
    chains = new_chains


def split_away_from_centerline(pts, min_clear=1.85):
    """Split kerb chain wherever an underpass/crossing kerb passes within min_clear of the driving centerline."""
    out = []
    cur = []
    for i, p in enumerate(pts):
        ok = dist_to_route(p[0], p[1], min_clear + 0.5) >= min_clear
        if ok and cur:
            # Also check segment midpoint against centerline
            mx = (cur[-1][0] + p[0]) * 0.5
            mz = (cur[-1][1] + p[1]) * 0.5
            if dist_to_route(mx, mz, min_clear + 0.5) < min_clear:
                if len(cur) >= 2:
                    out.append(cur)
                cur = [p]
                continue
        if ok:
            cur.append(p)
        else:
            if len(cur) >= 2:
                out.append(cur)
            cur = []
    if len(cur) >= 2:
        out.append(cur)
    return out


kerbs_out = []
islands_out = []
clipped_underpasses = 0

for ch in chains:
    is_closed = len(ch) >= 4 and math.hypot(ch[0][0] - ch[-1][0], ch[0][1] - ch[-1][1]) < 0.40
    if is_closed:
        simp = dp_simplify(ch, 0.18)
        if len(simp) < 4:
            continue
        ring = simp[:-1] if math.hypot(simp[0][0] - simp[-1][0], simp[0][1] - simp[-1][1]) < 0.4 else simp
        area, perim = poly_area_and_perim(ring)
        # Never turn a closed loop into a raised island if ANY route centerline point sits inside or crosses its edge!
        ring_min_d = min(dist_to_route(p[0], p[1], 3.0) for p in ring)
        if 2.0 <= area <= 5500.0 and len(ring) >= 3 and ring_min_d >= 1.85 and not poly_contains_any_route_pt(ring):
            islands_out.append([[round1(p[0]), round1(p[1])] for p in ring])
            continue
        # Otherwise treat perimeter as regular kerbs (clipped safely away from centerline)
        sub_chains = split_away_from_centerline(simp, 1.85)
        if len(sub_chains) != 1 or len(sub_chains[0]) != len(simp):
            clipped_underpasses += 1
        for sc in sub_chains:
            total_l = sum(math.hypot(sc[k + 1][0] - sc[k][0], sc[k + 1][1] - sc[k][1]) for k in range(len(sc) - 1))
            if total_l >= 1.2:
                kerbs_out.append([[round1(p[0]), round1(p[1])] for p in sc])
    else:
        simp = dp_simplify(ch, 0.20)
        sub_chains = split_away_from_centerline(simp, 1.85)
        if len(sub_chains) != 1 or (sub_chains and len(sub_chains[0]) != len(simp)):
            clipped_underpasses += 1
        for sc in sub_chains:
            total_l = sum(math.hypot(sc[k + 1][0] - sc[k][0], sc[k + 1][1] - sc[k][1]) for k in range(len(sc) - 1))
            if total_l >= 1.2:
                kerbs_out.append([[round1(p[0]), round1(p[1])] for p in sc])

print(f"Stitched RM: {len(kerbs_out)} kerb chains, {len(islands_out)} surveyed islands (clipped {clipped_underpasses} underpass crossings)")

# ---------------------------------------------------------------------------
# 4. Parse LandsD 3D Buildings (within 115m of route, exact BaseHeight/TopHeight)
# ---------------------------------------------------------------------------
blds_raw = json.load(open(os.path.join(SCRATCH_DIR, "api", "buildings.json")))
buildings_out = []
named_count = 0
for feat in blds_raw:
    a = feat.get("attributes", {})
    if a.get("Status") != "Active":
        continue
    btype = (a.get("BuildingBlockType") or "").strip()
    if btype == "Temporary Structure":
        continue
    rings = (feat.get("geometry") or {}).get("rings") or []
    if not rings or len(rings[0]) < 4:
        continue
    ring_local = [hk_to_local(p[0], p[1]) for p in rings[0]]
    cx = sum(p[0] for p in ring_local) / len(ring_local)
    cz = sum(p[1] for p in ring_local) / len(ring_local)
    if dist_to_route(cx, cz, 118.0) > 115.0:
        continue
    simp = dp_simplify(ring_local, 0.45)
    if len(simp) >= 4 and math.hypot(simp[0][0] - simp[-1][0], simp[0][1] - simp[-1][1]) < 0.6:
        simp = simp[:-1]
    if len(simp) < 3:
        continue
    # Guarantee no building footprint ever overlaps the driving centerline
    if poly_contains_any_route_pt(simp) or min(dist_to_route(p[0], p[1], 5.0) for p in simp) < 3.0:
        continue
    area, _ = poly_area_and_perim(simp)
    if area < 24.0:
        continue
    bh = a.get("BaseHeight")
    th = a.get("TopHeight")
    if isinstance(bh, (int, float)) and isinstance(th, (int, float)) and th > bh + 1.5:
        h = max(3.5, min(145.0, th - bh))
    else:
        h = 12.0 if btype == "Podium" else 22.0
    tcode = "P" if btype == "Podium" else ("T" if btype == "Tower" else "O")
    rec = {
        "p": [[round1(p[0]), round1(p[1])] for p in simp],
        "h": round1(h),
        "t": tcode
    }
    nm_tc = (a.get("BuildingNameTC") or "").strip()
    if nm_tc and area >= 280.0 and h >= 10.0:
        rec["n"] = nm_tc
        named_count += 1
    buildings_out.append(rec)

print(f"Buildings within 115m: {len(buildings_out)} ({named_count} named towers/podiums)")

# ---------------------------------------------------------------------------
# 5. Parse Real Sha Tin Traffic Signals (OSM + HK TD NT### refs), Bus-Only Lanes & LPO Lamps
# ---------------------------------------------------------------------------
LAT0_OSM, LON0_OSM = 22.38315, 114.21005
M_LAT_OSM = 111320.0
M_LON_OSM = 111320.0 * math.cos(math.radians(LAT0_OSM))
osm_sig_path = os.path.join(SCRATCH_DIR, "api", "osm_traffic_signals.json")
signals_out = []
if os.path.exists(osm_sig_path):
    osm_sig = json.load(open(osm_sig_path, encoding="utf-8")).get("elements", [])
    for el in osm_sig:
        if "lat" not in el or "lon" not in el:
            continue
        lx = (el["lon"] - LON0_OSM) * M_LON_OSM
        lz = -(el["lat"] - LAT0_OSM) * M_LAT_OSM
        if dist_to_route(lx, lz, 14.0) < 12.0:
            tags = el.get("tags") or {}
            kind = "C" if tags.get("highway") == "crossing" else "S"
            ref = (tags.get("ref") or tags.get("traffic_signals:ref") or "").strip()
            tdir = (tags.get("traffic_signals:direction") or "").strip()
            rec = {"x": round1(lx), "z": round1(lz), "k": kind}
            if ref:
                rec["r"] = ref
            if tdir:
                rec["d"] = tdir
            signals_out.append(rec)
else:
    td_traffic = json.load(open(os.path.join(SCRATCH_DIR, "api", "td_traffic.json")))
    for f in td_traffic:
        g = f.get("geometry") or {}
        if "x" not in g or "y" not in g:
            continue
        lx, lz = hk_to_local(g["x"], g["y"])
        if dist_to_route(lx, lz, 28.0) < 25.0:
            signals_out.append({"x": round1(lx), "z": round1(lz), "k": "S"})

td_buslane = json.load(open(os.path.join(SCRATCH_DIR, "api", "td_buslane.json")))
buslanes_out = []
for f in td_buslane:
    paths = (f.get("geometry") or {}).get("paths") or []
    for path in paths:
        pts = [hk_to_local(p[0], p[1]) for p in path]
        if any(dist_to_route(p[0], p[1], 18.0) < 16.0 for p in pts):
            simp = dp_simplify(pts, 0.4)
            if len(simp) >= 2:
                buslanes_out.append([[round1(p[0]), round1(p[1])] for p in simp])

lamps_out = []
for lx, lz in raw_lamps:
    if any(math.hypot(lx - ox, lz - oz) < 16.0 for ox, oz in lamps_out):
        continue
    lamps_out.append([round1(lx), round1(lz)])

waters_out = [[[round1(p[0]), round1(p[1])] for p in w] for w in raw_waters]

print(f"TD Signals: {len(signals_out)}, TD Bus Lanes: {len(buslanes_out)}, Surveyed LPO Lamps: {len(lamps_out)}, Water Polys: {len(waters_out)}")

# ---------------------------------------------------------------------------
# 6. Write compact offline JS bundle: src/renderer/shatin-csdi-data.js
# ---------------------------------------------------------------------------
payload = {
    "meta": {
        "source": "HK Government CSDI (LandsD iB1000 1:1000 + Building + TD Road Network)",
        "sheets": len(zips),
        "kerbChains": len(kerbs_out),
        "islands": len(islands_out),
        "buildings": len(buildings_out),
        "waters": len(waters_out),
        "lamps": len(lamps_out),
        "signals": len(signals_out),
        "busLanes": len(buslanes_out)
    },
    "kerbs": kerbs_out,
    "islands": islands_out,
    "buildings": buildings_out,
    "waters": waters_out,
    "lamps": lamps_out,
    "signals": signals_out,
    "busLanes": buslanes_out
}

js_content = (
    "// Official HK Government CSDI 1:1000 Surveyed Sha Tin Map Dataset (Offline)\n"
    "// Source: Lands Department iB1000 (16 Sha Tin sheets, 2026) + LandsD Building + Transport Dept Road Network\n"
    "// Data.gov.hk Open Data — Projected to HKSM Sha Tin local metric coordinates (+X East, +Z South)\n"
    "(function (global) {\n"
    "  'use strict';\n"
    "  global.SHATIN_CSDI_DATA = " + json.dumps(payload, separators=(",", ":"), ensure_ascii=False) + ";\n"
    "})(typeof window !== 'undefined' ? window : globalThis);\n"
)

with open(OUT_JS, "w", encoding="utf-8") as f:
    f.write(js_content)

sz_kb = os.path.getsize(OUT_JS) / 1024.0
print(f"Wrote {OUT_JS} ({sz_kb:.1f} KB)")
