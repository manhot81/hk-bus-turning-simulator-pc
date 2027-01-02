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
    # Verified HK TPDM Vol 3 lane-merge / deflection arrows:
    # 1116/1117 = Merge Left (ML); 1118/1119 = Merge Right (MR)
    "1116": ("ML", 4.2),
    "1117": ("ML", 4.2),
    "1118": ("MR", 4.2),
    "1119": ("MR", 5.4),
    "1115": ("GW", 2.8),
    "1141": ("SLOW", 4.4),
    # Verified HK TPDM Vol 3: 1135 = 望右 LOOK RIGHT (kerbside looking right at oncoming HK LHT traffic),
    # 1136 = 望左 LOOK LEFT (central refuge island looking left at oncoming traffic)
    "1135": ("LOOK_R", 2.35),
    "1136": ("LOOK_L", 2.35),
}

ARROW_PRIORITY = {
    "SLR": 6,
    "SL": 5,
    "SR": 5,
    "LR": 5,
    "L": 4,
    "R": 4,
    "ML": 4,
    "MR": 4,
    "S": 3,
    "GW": 2,
    "SLOW": 2,
    "LOOK_L": 1,
    "LOOK_R": 1,
}

# Official HK TPDM Vol 3 line types -> compact style codes
# N=RM1101 (2/4m), N2=RM1102 (2.4/3.6m), W=RM1104/1105 (3.2/1.6m), B=RM1107 (3.8/1.2m wide),
# G=RM1106 (1.2/1.2m), G2=RM1103 (2/2m), BAY=RM1007 (1/1m bus bay), S=solid white, DW=double white (RM1001/1003)
WHITE_LINE_C_MAP = {
    "RM1101": "N",
    "RM1102": "N2",
    "RM1103": "G2",
    "RM1104": "W",
    "RM1105": "W",
    "RM1106": "G",
    "RM1107": "B",
    "RM1108": "S",
    "RM1007": "BAY",
    "RM1002": "DW",
    "RM1003": "DW",
    "RM1048": "S",
}
WHITE_LINE_MAP = {
    "RM1001": "DW",
    "RM1163": "DW",  # Continuous + broken double white centerline
    "RM1109": "S",
}
WHITE_PRIORITY = {
    "DW": 9,
    "B": 8,
    "W": 7,
    "N2": 6,
    "N": 5,
    "S": 4,
    "BAY": 3,
    "G2": 2,
    "G": 1,
}
YELLOW_LINE_MAP = {
    "RM1041": "Y2",  # Double yellow 24-hr no stopping
    "RM1040": "Y1",  # Single yellow restricted-hours no stopping
    "SOLID": "Y1",
}
YELLOW_PRIORITY = {"Y2": 2, "Y1": 1}


def poly_length(pts):
    tot = 0.0
    for i in range(len(pts) - 1):
        tot += math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    return tot


def rdp_simplify(pts, eps=0.04):
    """Ramer-Douglas-Peucker simplification preserving exact geometry within eps meters."""
    if len(pts) <= 2:
        return pts
    ax, az = pts[0]
    bx, bz = pts[-1]
    dx, dz = bx - ax, bz - az
    l2 = dx * dx + dz * dz
    best_i = -1
    best_d = -1.0
    for i in range(1, len(pts) - 1):
        px, pz = pts[i]
        if l2 < 1e-8:
            d = math.hypot(px - ax, pz - az)
        else:
            t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / l2))
            d = math.hypot(px - (ax + t * dx), pz - (az + t * dz))
        if d > best_d:
            best_d = d
            best_i = i
    if best_d > eps and best_i > 0:
        left = rdp_simplify(pts[: best_i + 1], eps)
        right = rdp_simplify(pts[best_i:], eps)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def dedup_polylines(candidates, cell_m=12.0, tol_m=0.45):
    """Deduplicate overlapping collinear polylines, preferring higher priority and longer lines."""
    # candidates: list of (prio, length, style, pts)
    candidates.sort(key=lambda c: (-c[0], -c[1]))
    grid = collections.defaultdict(list)
    kept = []

    def sample_pts(pts, step=2.5):
        out = []
        for i in range(len(pts) - 1):
            ax, az = pts[i]
            bx, bz = pts[i + 1]
            dx, dz = bx - ax, bz - az
            l = math.hypot(dx, dz)
            if l < 0.05:
                continue
            ux, uz = dx / l, dz / l
            n = max(1, int(math.ceil(l / step)))
            for k in range(n):
                t = (k + 0.5) / n
                out.append((ax + dx * t, az + dz * t, ux, uz))
        return out

    for prio, length, style, pts in candidates:
        samps = sample_pts(pts, 2.5)
        if not samps:
            continue
        hits = 0
        for sx, sz, ux, uz in samps:
            gx, gz = int(math.floor(sx / cell_m)), int(math.floor(sz / cell_m))
            matched = False
            for ix in (gx - 1, gx, gx + 1):
                for iz in (gz - 1, gz, gz + 1):
                    for ox, oz, oux, ouz in grid.get((ix, iz), ()):
                        if (sx - ox) ** 2 + (sz - oz) ** 2 <= tol_m * tol_m:
                            if abs(ux * oux + uz * ouz) >= 0.88:
                                matched = True
                                break
                    if matched:
                        break
                if matched:
                    break
            if matched:
                hits += 1
        if hits / len(samps) >= 0.72:
            continue
        # Register samples in grid
        for sx, sz, ux, uz in samps:
            grid[(int(math.floor(sx / cell_m)), int(math.floor(sz / cell_m)))].append((sx, sz, ux, uz))
        kept.append([style, [[round(p[0], 2), round(p[1], 2)] for p in pts]])
    return kept


def angle_diff_deg(a, b):
    d = abs((a - b + 180.0) % 360.0 - 180.0)
    return d


def compile_shatin_js(results, dist_to_edge, out_js, mark_line_c_items=None, rst_items=None):
    """Filter ground-level Sha Tin dTAD markings onto v2.2's road corridors and emit compact offline JS."""
    # 1. Official Road Symbols (arrows, Give Way triangles, SLOW/慢駛, LOOK LEFT/RIGHT)
    # Keep within 16m of either route corridor (exact per-route carriageway + direction filtering runs at render time)
    raw_syms = []
    for a, geoms in results.get("DTAD_RD_MARK_SYM_PT.gml", []):
        if a.get("ELEVATION", "") != "":
            continue
        rn = a.get("REFNAME", "")
        if rn not in SYMBOL_MAP:
            continue
        kind, len_m = SYMBOL_MAP[rn]
        p = geoms[0][0]
        if dist_to_edge(p[0], p[1], 16.5) > 16.0:
            continue
        try:
            ang = float(a.get("ANGLE", 0) or 0) % 360.0
        except ValueError:
            ang = 0.0
        upd = a.get("LAST_UPD_DATE", "") or ""
        prio = ARROW_PRIORITY.get(kind, 1)
        raw_syms.append((upd, prio, round(p[0], 2), round(p[1], 2), kind, round(ang, 1), len_m))

    # Sort newest update first, then higher arrow specificity (e.g. SR/SLR over plain S)
    raw_syms.sort(key=lambda r: (r[0], r[1], r[6]), reverse=True)
    dir_kinds = {"S", "L", "R", "SL", "SR", "LR", "SLR", "ML", "MR"}
    arrows = []
    for upd, prio, x, z, kind, ang, len_m in raw_syms:
        dup = False
        rad = math.radians(ang)
        fx, fz = math.cos(rad), -math.sin(rad)
        rx, rz = -fz, fx
        for ox, oz, okind, oang, _ in arrows:
            dx, dz = x - ox, z - oz
            dist = math.hypot(dx, dz)
            if kind in dir_kinds and okind in dir_kinds:
                if angle_diff_deg(ang, oang) < 48.0:
                    along = abs(dx * fx + dz * fz)
                    lat = abs(dx * rx + dz * rz)
                    # Reject same-lane stacked duplicates (e.g. old 2020 5.8m + new 2024 4.4m arrows 3m apart on Tai Chung Kiu Rd)
                    if (along < 8.5 and lat < 1.45) or dist < 2.6:
                        dup = True
                        break
            elif okind == kind and dist < 3.6:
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

    # 5. Full-Route Official White Road Markings (DTAD_RD_MARK_LINE_C + DTAD_RD_MARK_LINE)
    white_cands = []
    lc_items = mark_line_c_items if mark_line_c_items is not None else results.get("DTAD_RD_MARK_LINE_C.gml", [])
    for a, geoms in lc_items:
        if a.get("ELEVATION", "") != "":
            continue
        st = WHITE_LINE_C_MAP.get(a.get("LINETYPE", ""))
        if not st:
            continue
        for seg in geoms:
            if len(seg) < 2:
                continue
            L = poly_length(seg)
            if L < 1.8:
                continue
            if not any(dist_to_edge(px, pz, 16.5) <= 16.0 for px, pz in (seg[0], seg[len(seg) // 2], seg[-1])):
                continue
            simp = rdp_simplify(seg, 0.04)
            white_cands.append((WHITE_PRIORITY[st], L, st, simp))

    for a, geoms in results.get("DTAD_RD_MARK_LINE.gml", []):
        if a.get("ELEVATION", "") != "":
            continue
        st = WHITE_LINE_MAP.get(a.get("LINETYPE", ""))
        if not st:
            continue
        for seg in geoms:
            if len(seg) < 2:
                continue
            L = poly_length(seg)
            if L < 3.0:
                continue
            if not any(dist_to_edge(px, pz, 16.5) <= 16.0 for px, pz in (seg[0], seg[len(seg) // 2], seg[-1])):
                continue
            simp = rdp_simplify(seg, 0.04)
            white_cands.append((WHITE_PRIORITY[st], L, st, simp))

    white_lines = dedup_polylines(white_cands, cell_m=12.0, tol_m=0.45)

    # 6. Full-Route Official Yellow No-Stopping Kerbside Lines (DTAD_RST_ZONE_LINE)
    yellow_cands = []
    rz_items = rst_items if rst_items is not None else results.get("DTAD_RST_ZONE_LINE.gml", [])
    for a, geoms in rz_items:
        if a.get("ELEVATION", "") != "":
            continue
        st = YELLOW_LINE_MAP.get(a.get("LINETYPE", ""))
        if not st:
            continue
        for seg in geoms:
            if len(seg) < 2:
                continue
            L = poly_length(seg)
            if L < 1.8:
                continue
            if not any(dist_to_edge(px, pz, 16.5) <= 16.0 for px, pz in (seg[0], seg[len(seg) // 2], seg[-1])):
                continue
            simp = rdp_simplify(seg, 0.05)
            yellow_cands.append((YELLOW_PRIORITY[st], L, st, simp))

    yellow_lines = dedup_polylines(yellow_cands, cell_m=12.0, tol_m=0.45)

    payload = {
        "source": "HKSAR Transport Department dTAD (2nd Gen) via DATA.GOV.HK / CSDI",
        "arrows": arrows,
        "yboxes": yboxes,
        "tybars": tybars,
        "crossings": crossings,
        "whiteLines": white_lines,
        "yellowLines": yellow_lines,
    }
    os.makedirs(os.path.dirname(out_js), exist_ok=True)
    with open(out_js, "w", encoding="utf-8") as f:
        f.write("// Official HKSAR Transport Department dTAD (2nd Gen) Sha Tin Exam Route Road Markings\n")
        f.write("// Data attribution: Transport Department, HKSAR Government (DATA.GOV.HK / CSDI, EPSG:2326)\n")
        f.write("window.SHATIN_TD_MARKINGS = ")
        json.dump(payload, f, separators=(",", ":"), ensure_ascii=False)
        f.write(";\n")
    kb = os.path.getsize(out_js) / 1024.0
    w_counts = collections.Counter(x[0] for x in white_lines)
    y_counts = collections.Counter(x[0] for x in yellow_lines)
    print(
        f"Wrote {out_js} ({kb:.1f} KB): "
        f"{len(arrows)} symbols/arrows, {len(white_lines)} whiteLines {dict(w_counts)}, "
        f"{len(yellow_lines)} yellowLines {dict(y_counts)}, "
        f"{len(yboxes)} yboxes, {len(tybars)} tybars, {len(crossings)} crossing stripes.",
        flush=True,
    )


def main():
    t0 = time.time()
    from_cache = None
    sig_cache = None
    rst_cache = None
    if "--from-cache" in sys.argv:
        idx = sys.argv.index("--from-cache")
        if idx + 1 < len(sys.argv):
            from_cache = sys.argv[idx + 1]
        if idx + 2 < len(sys.argv) and not sys.argv[idx + 2].startswith("--"):
            sig_cache = sys.argv[idx + 2]
        if idx + 3 < len(sys.argv) and not sys.argv[idx + 3].startswith("--"):
            rst_cache = sys.argv[idx + 3]

    print("1/3 Loading v2.2 Sha Tin exam routes...", flush=True)
    dist_to_edge = load_v22_route_filter()

    mark_line_c = None
    rst_items = None
    if from_cache and os.path.exists(from_cache):
        print(f"2/3 Loading cached Sha Tin dTAD raw JSON: {from_cache}", flush=True)
        with open(from_cache, "r", encoding="utf-8") as f:
            results = json.load(f)
        if sig_cache and os.path.exists(sig_cache):
            with open(sig_cache, "r", encoding="utf-8") as f:
                mark_line_c = json.load(f).get("DTAD_RD_MARK_LINE_C.gml")
        if rst_cache and os.path.exists(rst_cache):
            with open(rst_cache, "r", encoding="utf-8") as f:
                rst_items = json.load(f)
    else:
        print("2/3 Streaming official HK TD dTAD GML road-marking layers...", flush=True)
        results = {}
        all_files = FILES + ["DTAD_RD_MARK_LINE_C.gml", "DTAD_RST_ZONE_LINE.gml"]
        with ThreadPoolExecutor(max_workers=4) as ex:
            futs = [ex.submit(stream_gml_shatin, fn, dist_to_edge, 18.0) for fn in all_files]
            for f in as_completed(futs):
                fn, items = f.result()
                results[fn] = items

    print("3/3 Compiling offline Sha Tin TD markings JS asset...", flush=True)
    compile_shatin_js(results, dist_to_edge, OUT_JS, mark_line_c, rst_items)
    print(f"Done in {time.time() - t0:.1f}s.", flush=True)


if __name__ == "__main__":
    main()


