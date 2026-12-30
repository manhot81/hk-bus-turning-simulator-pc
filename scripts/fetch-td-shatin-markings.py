#!/usr/bin/env python3
"""
Stream official HKSAR Transport Department dTAD (2nd Gen) GML road marking layers
from DATA.GOV.HK, extract ONLY features along the Sha Tin HKSM Bus Exam routes
(麗豪線 & 新田圍線), calibrate to v2.2's exact (<0.07m) local coordinate frame,
and write a compact offline JS asset: src/renderer/assets/shatin-td-markings.js.

Attribution: Data from Transport Department, HKSAR Government (DATA.GOV.HK / CSDI).
"""
import collections
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OSM_ROUTES_JS = os.path.join(REPO_DIR, "src", "renderer", "shatin-osm-routes.js")
OUT_JS = os.path.join(REPO_DIR, "src", "renderer", "assets", "shatin-td-markings.js")

# Exact v2.2 Stable affine calibration from HK1980 (EPSG:2326) -> v2.2 local (x, z) (<0.07m residual!)
E0_V22 = 839683.45
N0_V22 = 827101.372
AX = (0.9995159, 0.0000970, -1.0694592)
AZ = (0.0001246, -1.0052700, 2.3155539)

# Sha Tin HK1980 bounding box covering 麗豪線 + 新田圍線 + 150m margin
E_MIN, E_MAX = 836750.0, 840050.0
N_MIN, N_MAX = 825200.0, 828000.0

BASE_URL = "https://static.data.gov.hk/td/traffic-aids-drawings-v2/"
FILES = [
    "DTAD_YL_BOX_POLY.gml",
    "DTAD_TY_BAR_LINE.gml",
    "DTAD_RD_MARK_ANNO_PT.gml",
    "DTAD_CROSSING_LINE.gml",
    "DTAD_RD_MARK_SYM_PT.gml",
    "DTAD_RD_MARK_SYM_LINE.gml",
    "DTAD_RD_MARK_LINE.gml",
]


def hk_to_v22(e, n):
    de = e - E0_V22
    dn = n - N0_V22
    return (AX[0] * de + AX[1] * dn + AX[2], AZ[0] * de + AZ[1] * dn + AZ[2])


def load_v22_route_filter():
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "fmod", os.path.join(REPO_DIR, "scripts", "fetch-open3dhk-v22-world.py")
    )
    fmod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fmod)
    rpts, _d2r, dist_beyond_road_edge, _polys = fmod.load_v22_routes_and_footprints()
    print(f"    Loaded {len(rpts)} exact v2.2 road corridor samples.", flush=True)
    return dist_beyond_road_edge


RE_ATTR = re.compile(r'<gen:(?:string|int|double)Attribute name="([^"]+)">')
RE_VAL = re.compile(r'<gen:value>([^<]*)</gen:value>')
RE_POS = re.compile(r'<gml:pos>([^<]+)</gml:pos>')
RE_POSLIST = re.compile(r'<gml:posList[^>]*>([^<]+)</gml:posList>')


def stream_gml_shatin(fname, dist_to_edge, edge_margin=16.0):
    """Stream GML over HTTPS and extract only Sha Tin corridor features."""
    t0 = time.time()
    url = BASE_URL + fname
    req = urllib.request.Request(url, headers={"User-Agent": "HKBusSim-dTAD/2.6"})
    out = []
    tot_objs = 0
    in_obj = False
    cur_attr = None
    attrs = {}
    geoms = []

    with urllib.request.urlopen(req, timeout=180) as resp:
        for raw_line in resp:
            line = raw_line.decode("utf-8", errors="ignore")
            if "<gen:GenericCityObject>" in line:
                in_obj = True
                attrs = {}
                geoms = []
                cur_attr = None
                tot_objs += 1
                continue
            if not in_obj:
                continue
            if "</gen:GenericCityObject>" in line:
                in_obj = False
                if geoms:
                    # Quick HK1980 bbox check on first vertex
                    e0, n0 = geoms[0][0]
                    if E_MIN <= e0 <= E_MAX and N_MIN <= n0 <= N_MAX:
                        # Convert all polylines/points to v2.2 & check proximity to exam routes
                        v22_geoms = []
                        near = False
                        for pts in geoms:
                            vp = []
                            for e, n in pts:
                                lx, lz = hk_to_v22(e, n)
                                vp.append((round(lx, 2), round(lz, 2)))
                            # Check endpoints & midpoint
                            for px, pz in (vp[0], vp[len(vp) // 2], vp[-1]):
                                if dist_to_edge(px, pz, edge_margin) <= edge_margin:
                                    near = True
                                    break
                            v22_geoms.append(vp)
                        if near:
                            out.append((attrs, v22_geoms))
                continue

            if "Attribute name=" in line:
                m = RE_ATTR.search(line)
                if m:
                    cur_attr = m.group(1)
            elif "<gen:value>" in line and cur_attr:
                m = RE_VAL.search(line)
                if m:
                    attrs[cur_attr] = m.group(1).strip()
                cur_attr = None
            elif "<gml:posList" in line:
                m = RE_POSLIST.search(line)
                if m:
                    nums = m.group(1).split()
                    if len(nums) >= 4:
                        e0, n0 = float(nums[0]), float(nums[1])
                        if E_MIN - 50 <= e0 <= E_MAX + 50 and N_MIN - 50 <= n0 <= N_MAX + 50:
                            pts = [(float(nums[i]), float(nums[i + 1])) for i in range(0, len(nums) - 1, 2)]
                            geoms.append(pts)
            elif "<gml:pos>" in line:
                m = RE_POS.search(line)
                if m:
                    nums = m.group(1).split()
                    if len(nums) >= 2:
                        e0, n0 = float(nums[0]), float(nums[1])
                        if E_MIN <= e0 <= E_MAX and N_MIN <= n0 <= N_MAX:
                            geoms.append([(e0, n0)])

    print(f"  [{fname}] scanned {tot_objs:,} HK objects -> kept {len(out):,} Sha Tin features in {time.time()-t0:.1f}s", flush=True)
    return fname, out


SYMBOL_MAP = {
    "1017": ("S", 4.2),
    "1018": ("S", 5.8),
    "1019": ("L", 4.2),
    "1020": ("L", 5.6),
    "1021": ("R", 4.2),
    "1022": ("R", 5.8),
    "1023": ("LR", 4.4),
    "1024": ("LR", 5.6),
    "1025": ("SR", 4.4),
    "1026": ("SR", 5.8),
    "1027": ("SL", 4.4),
    "1028": ("SL", 5.8),
    "1029": ("SLR", 4.5),
    "1030": ("SLR", 5.8),
    "1118": ("ML", 4.2),
    "1119": ("MR", 4.2),
    "1115": ("GW", 2.8),
    "1141": ("SLOW", 4.4),
    "1135": ("LOOK_L", 3.0),
    "1136": ("LOOK_R", 3.0),
}


def extract_sly_tck_lane_dividers(mark_line_c_items):
    """Extract exact surveyed HKSAR TD lane dividers across the Siu Lek Yuen Rd -> Tai Chung Kiu Rd
    asymmetric lane-taper & split corridor (left bus-lane narrowing 4L->3L, then right-side 3L->4L->5L)."""
    if not mark_line_c_items:
        return []
    js = subprocess.check_output(
        [
            "node",
            "-e",
            """
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync('src/renderer/shatin-osm-routes.js', 'utf8'), ctx);
const segs = []; let cum = 0;
for (const w of ctx.window.SHATIN_OSM_ROUTES.laiho) {
  for (let i = 0; i < w.pts.length - 1; i++) {
    const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l > 0.3) { segs.push([a[0], a[1], b[0], b[1], dx / l, dz / l, cum, l]); cum += l; }
  }
}
console.log(JSON.stringify(segs.filter(s => s[6] >= 1510 && s[6] <= 2070)));
""",
        ],
        cwd=REPO_DIR,
        text=True,
    )
    segs = json.loads(js)

    def proj(x, z):
        best = None
        bd = 11.5
        for ax, az, bx, bz, tx, tz, cum, l in segs:
            dx, dz = bx - ax, bz - az
            t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
            px, pz = ax + t * dx, az + t * dz
            d = math.hypot(x - px, z - pz)
            if d < bd:
                bd = d
                lat = (x - px) * (-tz) + (z - pz) * tx
                best = (cum + t * l, lat)
        return best

    style_map = {
        "RM1101": "N",
        "RM1102": "N",
        "RM1104": "W",
        "RM1105": "W",
        "RM1107": "B",
    }
    dividers = []
    for a, geoms in mark_line_c_items:
        if a.get("ELEVATION", "") != "":
            continue
        lt = a.get("LINETYPE", "")
        st = style_map.get(lt)
        if not st:
            continue
        for seg in geoms:
            if len(seg) < 2:
                continue
            m0 = proj(seg[0][0], seg[0][1])
            m1 = proj(seg[-1][0], seg[-1][1])
            mm = proj(seg[len(seg) // 2][0], seg[len(seg) // 2][1])
            if not (m0 and m1 and mm):
                continue
            d0, d1 = min(m0[0], m1[0]), max(m0[0], m1[0])
            if d1 - d0 < 3.0:
                continue
            min_lat = min(m0[1], m1[1], mm[1])
            max_lat = max(m0[1], m1[1], mm[1])
            # Zone A: Siu Lek Yuen Rd WB (d=1520..1698m) — strictly inside forward carriageway
            in_a = (1518 <= d0 <= 1698 and 1518 <= d1 <= 1698 and -7.5 <= min_lat and max_lat <= 7.8)
            # Zone B: Tai Chung Kiu Rd SW (d=1710..2056m) — strictly inside forward carriageway
            in_b = (1710 <= d0 <= 2056 and 1710 <= d1 <= 2056 and -9.0 <= min_lat and max_lat <= 8.2)
            if in_a or in_b:
                pts = [[round(p[0], 2), round(p[1], 2)] for p in seg]
                dividers.append([st, pts])
    return dividers


def compile_shatin_js(results, dist_to_edge, out_js, mark_line_c_items=None):
    """Filter strictly ground-level Sha Tin dTAD markings onto v2.2's road surface and emit compact JS."""
    # 1. Road symbols (arrows, Give Way triangles, SLOW/慢駛, LOOK LEFT/RIGHT)
    raw_syms = []
    for a, geoms in results.get("DTAD_RD_MARK_SYM_PT.gml", []):
        if a.get("ELEVATION", "") != "":
            continue
        rn = a.get("REFNAME", "")
        if rn not in SYMBOL_MAP:
            continue
        kind, len_m = SYMBOL_MAP[rn]
        p = geoms[0][0]
        # LOOK LEFT/RIGHT sit near kerb edge, so allow up to 0.85m; lane arrows sit strictly on asphalt (<=0.35m)
        max_d = 0.85 if kind in ("LOOK_L", "LOOK_R", "GW") else 0.35
        d = dist_to_edge(p[0], p[1], max_d + 0.5)
        if d > max_d:
            continue
        try:
            ang = float(a.get("ANGLE", 0) or 0) % 360.0
        except ValueError:
            ang = 0.0
        raw_syms.append((round(p[0], 2), round(p[1], 2), kind, round(ang, 1), len_m))

    # Deduplicate same-kind symbols closer than 1.4m
    arrows = []
    for item in raw_syms:
        x, z, kind, ang, len_m = item
        dup = False
        for ox, oz, okind, oang, _ in arrows:
            if okind == kind and math.hypot(x - ox, z - oz) < 1.4:
                dup = True
                break
        if not dup:
            arrows.append([x, z, kind, ang, len_m])

    # 2. Official Yellow Box Junction Polygons (DTAD_YL_BOX_POLY)
    yboxes = []
    for a, geoms in results.get("DTAD_YL_BOX_POLY.gml", []):
        if a.get("ELEVATION", "") != "":
            continue
        pts = geoms[0]
        if len(pts) < 4:
            continue
        # Require polygon to intersect or touch v2.2 road surface
        if not any(dist_to_edge(px, pz, 2.5) <= 1.8 for px, pz in pts):
            continue
        ring = [[round(px, 2), round(pz, 2)] for px, pz in pts]
        if len(ring) >= 4 and ring[0] == ring[-1]:
            ring.pop()
        if len(ring) < 3:
            continue
        try:
            a1 = round(float(a.get("ANGLE1", 45) or 45), 1)
        except ValueError:
            a1 = 45.0
        try:
            a2 = round(float(a.get("ANGLE2", (a1 + 90) % 180) or ((a1 + 90) % 180)), 1)
        except ValueError:
            a2 = (a1 + 90.0) % 180.0
        yboxes.append({"p": ring, "a1": a1, "a2": a2})

    # 3. Official Transverse Yellow Speed-Reduction Bars (DTAD_TY_BAR_LINE)
    tybars = []
    for a, geoms in results.get("DTAD_TY_BAR_LINE.gml", []):
        if a.get("ELEVATION", "") != "":
            continue
        for seg in geoms:
            if len(seg) < 2:
                continue
            if any(dist_to_edge(px, pz, 3.0) <= 2.2 for px, pz in seg):
                tybars.append([[round(px, 2), round(pz, 2)] for px, pz in seg])

    # 4. Official Yellow-Striped Pedestrian Crossings (DTAD_CROSSING_LINE)
    crossings = []
    for a, geoms in results.get("DTAD_CROSSING_LINE.gml", []):
        if a.get("ELEVATION", "") != "":
            continue
        kept_stripes = []
        for poly in geoms:
            if len(poly) < 4:
                continue
            if any(dist_to_edge(px, pz, 2.0) <= 1.2 for px, pz in poly):
                ring = [[round(px, 2), round(pz, 2)] for px, pz in poly]
                if ring[0] == ring[-1]:
                    ring.pop()
                if len(ring) >= 3:
                    kept_stripes.append(ring)
        if kept_stripes:
            crossings.extend(kept_stripes)

    # 5. Official Surveyed Lane Dividers along Siu Lek Yuen Rd -> Tai Chung Kiu Rd taper/split corridor
    lane_dividers = extract_sly_tck_lane_dividers(mark_line_c_items or results.get("DTAD_RD_MARK_LINE_C.gml"))

    payload = {
        "source": "HKSAR Transport Department dTAD (2nd Gen) via DATA.GOV.HK / CSDI",
        "arrows": arrows,
        "yboxes": yboxes,
        "tybars": tybars,
        "crossings": crossings,
        "laneDividers": lane_dividers,
    }
    os.makedirs(os.path.dirname(out_js), exist_ok=True)
    with open(out_js, "w", encoding="utf-8") as f:
        f.write("// Official HKSAR Transport Department dTAD (2nd Gen) Sha Tin Exam Route Road Markings\n")
        f.write("// Data attribution: Transport Department, HKSAR Government (DATA.GOV.HK / CSDI, EPSG:2326)\n")
        f.write("window.SHATIN_TD_MARKINGS = ")
        json.dump(payload, f, separators=(",", ":"), ensure_ascii=False)
        f.write(";\n")
    kb = os.path.getsize(out_js) / 1024.0
    print(
        f"Wrote {out_js} ({kb:.1f} KB): "
        f"{len(arrows)} symbols/arrows, {len(yboxes)} yellow boxes, "
        f"{len(tybars)} transverse yellow bars, {len(crossings)} crossing stripes, "
        f"{len(lane_dividers)} surveyed SLY->TCK lane dividers.",
        flush=True,
    )


def main():
    t0 = time.time()
    from_cache = None
    sig_cache = None
    if "--from-cache" in sys.argv:
        idx = sys.argv.index("--from-cache")
        if idx + 1 < len(sys.argv):
            from_cache = sys.argv[idx + 1]
        if idx + 2 < len(sys.argv) and not sys.argv[idx + 2].startswith("--"):
            sig_cache = sys.argv[idx + 2]

    print("1/3 Loading v2.2 Sha Tin exam routes...", flush=True)
    dist_to_edge = load_v22_route_filter()

    mark_line_c = None
    if from_cache and os.path.exists(from_cache):
        print(f"2/3 Loading cached Sha Tin dTAD raw JSON: {from_cache}", flush=True)
        with open(from_cache, "r", encoding="utf-8") as f:
            results = json.load(f)
        if sig_cache and os.path.exists(sig_cache):
            with open(sig_cache, "r", encoding="utf-8") as f:
                mark_line_c = json.load(f).get("DTAD_RD_MARK_LINE_C.gml")
    else:
        print("2/3 Streaming official HK TD dTAD GML road-marking layers...", flush=True)
        results = {}
        with ThreadPoolExecutor(max_workers=4) as ex:
            futs = [ex.submit(stream_gml_shatin, fn, dist_to_edge, 14.0) for fn in FILES + ["DTAD_RD_MARK_LINE_C.gml"]]
            for f in as_completed(futs):
                fn, items = f.result()
                results[fn] = items

    print("3/3 Compiling offline Sha Tin TD markings JS asset...", flush=True)
    compile_shatin_js(results, dist_to_edge, OUT_JS, mark_line_c)
    print(f"Done in {time.time() - t0:.1f}s.", flush=True)


if __name__ == "__main__":
    main()

