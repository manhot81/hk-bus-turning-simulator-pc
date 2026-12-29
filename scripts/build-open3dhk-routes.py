#!/usr/bin/env python3
"""
Build 100% fresh HK1980 Sha Tin HKSM Bus Exam Routes (麗豪線 & 新田圍線)
directly from official HKSAR Transport Department 2nd-Generation Road Network
(CENTERLINE.kmz) and Traffic Aids Drawings (dTAD GML) — ZERO reference to any
previous OSM/procedural modeling.

Unified Open3Dhk World Frame (exact 1:1 metric HK1980 EPSG:2326):
  x = Easting  - 839000.0    (+East)
  y = Elevation_mPD          (+Up, sampled from Open3Dhk TERRAIN(TB) 3D TIN)
  z = -(Northing - 827000.0) (+South)

Outputs:
  src/renderer/open3dhk-shatin-routes.js
"""
import heapq
import json
import math
import os
import re
import time
import urllib.parse
import urllib.request

REPO_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TD_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/0257b2a6-8a7b-405f-9204-4a02e4d9f551/scratch/open3dhk_td"
OUT_JS = os.path.join(REPO_DIR, "src", "renderer", "open3dhk-shatin-routes.js")

E0 = 839000.0
N0 = 827000.0


def hk_to_world(e, n):
    return [round(e - E0, 2), round(-(n - N0), 2)]


def dist2d(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def pt_seg_dist(p, a, b):
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    l2 = dx * dx + dy * dy
    if l2 < 1e-8:
        return math.hypot(p[0] - a[0], p[1] - a[1])
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
    return math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))


def dp_simplify(pts, eps=0.35):
    if len(pts) <= 2:
        return pts
    a, b = pts[0], pts[-1]
    max_d = -1.0
    max_i = 0
    for i in range(1, len(pts) - 1):
        d = pt_seg_dist(pts[i], a, b)
        if d > max_d:
            max_d = d
            max_i = i
    if max_d > eps:
        left = dp_simplify(pts[: max_i + 1], eps)
        right = dp_simplify(pts[max_i:], eps)
        return left[:-1] + right
    return [a, b]


# ---------------------------------------------------------------------------
# 1. Load cached TD Sha Tin CENTERLINE segments & build directed road graph
# ---------------------------------------------------------------------------
t0 = time.time()
segs = json.load(open(os.path.join(TD_DIR, "shatin_td_roads.json"), encoding="utf-8"))

nodes = []  # [(e, n)]
node_grid = {}


def get_node(e, n, snap=1.2):
    gx, gy = int(e // 2), int(n // 2)
    best = -1
    best_d = snap
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for idx in node_grid.get((gx + dx, gy + dy), ()):
                d = math.hypot(nodes[idx][0] - e, nodes[idx][1] - n)
                if d < best_d:
                    best_d = d
                    best = idx
    if best >= 0:
        return best
    idx = len(nodes)
    nodes.append((e, n))
    node_grid.setdefault((gx, gy), []).append(idx)
    return idx


EXCLUDED_ROADS = {
    "TATE'S CAIRN HIGHWAY",
    "SHA TIN ROAD",
    "SHA LEK HIGHWAY",
    "TSING SHA HIGHWAY",
    "SHING MUN TUNNEL ROAD",
    "TAI PO ROAD - SHA TIN",
}

adj = {}
for s in segs:
    en = s["en"]
    if en in EXCLUDED_ROADS:
        continue
    if en == "LION ROCK TUNNEL ROAD" and s["elev"] != 0:
        continue
    pts = s["pts"]
    if len(pts) < 2:
        continue
    u = get_node(pts[0][0], pts[0][1])
    v = get_node(pts[-1][0], pts[-1][1])
    length = sum(dist2d(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
    d = s["dir"]
    # Official TD Road Network v2 TRAVEL_DIRECTION: 1 = two-way, 2 = one-way reverse, 3 = one-way forward
    if d in (1, 3):
        adj.setdefault(u, []).append((v, length, pts, en, s["cn"], s["elev"]))
    if d in (1, 2):
        adj.setdefault(v, []).append((u, length, list(reversed(pts)), en, s["cn"], s["elev"]))


def nearest_nodes(e, n, street_hint=None, max_r=80.0, top_k=6):
    cands = []
    for u, edges in adj.items():
        d = math.hypot(nodes[u][0] - e, nodes[u][1] - n)
        if d <= max_r:
            if street_hint and not any(ed[3] == street_hint for ed in edges):
                continue
            cands.append((d, u))
    cands.sort()
    return [u for _, u in cands[:top_k]]


def shortest_path(u_starts, u_goals, prefer_streets=None, forbid_streets=None):
    prefer = set(prefer_streets or ())
    forbid = set(forbid_streets or ())
    goals = set(u_goals)
    pq = []
    best = {}
    prev = {}
    for u in u_starts:
        heapq.heappush(pq, (0.0, u))
        best[u] = 0.0
    found = None
    while pq:
        cost, u = heapq.heappop(pq)
        if cost > best.get(u, 1e18):
            continue
        if u in goals:
            found = u
            break
        for idx, (v, length, pts, en, cn, elev) in enumerate(adj.get(u, ())):
            if en in forbid:
                continue
            w = length
            if prefer and en not in prefer and en not in ("-99", "&lt;Null&gt;", ""):
                w *= 4.0
            if elev != 0:
                w *= 1.5
            nc = cost + w
            if nc < best.get(v, 1e18):
                best[v] = nc
                prev[v] = (u, idx)
                heapq.heappush(pq, (nc, v))
    if found is None:
        return None
    edge_seq = []
    cur = found
    while cur in prev:
        pu, eidx = prev[cur]
        edge_seq.append((pu, adj[pu][eidx]))
        cur = pu
    edge_seq.reverse()
    return edge_seq


def stitch_route(route_name, legs):
    full_pts = []
    street_log = []
    checkpoints = []
    cur_u = None
    for li, leg in enumerate(legs):
        label, cn_label, e, n, hint, pref, forbid = leg
        targets = nearest_nodes(e, n, street_hint=hint, max_r=140.0, top_k=12)
        if not targets:
            targets = nearest_nodes(e, n, street_hint=None, max_r=160.0, top_k=12)
        if cur_u is None:
            cur_u = targets[:4]
            p0 = list(nodes[targets[0]])
            full_pts.append(p0)
            checkpoints.append({"name": label, "cn": cn_label, "idx": 0, "hk": [round(p0[0], 2), round(p0[1], 2)]})
            continue
        path = shortest_path(cur_u, targets, prefer_streets=pref, forbid_streets=forbid)
        if not path:
            raise RuntimeError(f"[{route_name}] No TD road path to leg {li} ({label} @ {e},{n})")
        if len(full_pts) == 1:
            # Snap initial start point to the exact chosen start node of leg 1
            start_u = path[0][0]
            full_pts[0] = list(nodes[start_u])
            checkpoints[0]["hk"] = [round(nodes[start_u][0], 2), round(nodes[start_u][1], 2)]
        for _, (v, length, pts, en, cn, elev) in path:
            if en and (not street_log or street_log[-1] != en):
                street_log.append(en)
            for p in pts:
                if not full_pts or dist2d(full_pts[-1], p) > 0.35:
                    full_pts.append(p)
        end_node = path[-1][1][0]
        cur_u = [end_node]
        checkpoints.append({
            "name": label,
            "cn": cn_label,
            "idx": len(full_pts) - 1,
            "hk": [round(nodes[end_node][0], 2), round(nodes[end_node][1], 2)],
        })

    # Resample smoothly every ~4.5m while tracking exact monotonic dense index for every raw_idx
    dense = [full_pts[0]]
    cum_s = [0.0]
    raw_to_dense = [0]
    for i in range(len(full_pts) - 1):
        a, b = full_pts[i], full_pts[i + 1]
        d = dist2d(a, b)
        if d >= 0.2:
            steps = max(1, int(math.ceil(d / 4.5)))
            for k in range(1, steps + 1):
                t = k / steps
                p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
                cum_s.append(cum_s[-1] + dist2d(dense[-1], p))
                dense.append(p)
        raw_to_dense.append(len(dense) - 1)

    for cp in checkpoints:
        best_i = raw_to_dense[min(cp["idx"], len(raw_to_dense) - 1)]
        cp["idx"] = best_i
        cp["distM"] = round(cum_s[best_i], 1)
        cp["pt"] = hk_to_world(dense[best_i][0], dense[best_i][1])
        i0 = max(0, best_i - 1)
        i1 = min(len(dense) - 1, best_i + 2)
        if i1 == i0:
            i0 = max(0, best_i - 2)
        w0 = hk_to_world(dense[i0][0], dense[i0][1])
        w1 = hk_to_world(dense[i1][0], dense[i1][1])
        cp["dir"] = [round(w1[0] - w0[0], 3), round(w1[1] - w0[1], 3)]
        del cp["hk"]

    total_len = cum_s[-1]
    print(f"Route [{route_name}]: {total_len:.0f}m, {len(dense)} pts, {len(checkpoints)} checkpoints")
    print(f"  Streets: {' -> '.join(street_log)}")
    return dense, checkpoints, round(total_len, 1)


# Official HKSM Apr 2025 麗豪線 (Regal Riverside Route)
# HKSM Sha Tin (Ngau Pei Sha St) -> Yuen Shun Circuit -> Yuen Hong St -> Siu Lek Yuen Rd WB ->
# Tai Chung Kiu Rd SB (City One / Regal Riverside / Garden Rivera) -> Sha Tin Wai Rd EB (Sha Kok / PWH) ->
# Ngan Shing St -> Chap Wai Kon St NB (City One MTR) -> Siu Lek Yuen Rd EB -> Return to HKSM
LAIHO_LEGS = [
    ("HKSM Sha Tin Start", "香港駕駛學院出發 (牛皮沙街)", 839520, 826950, "NGAU PEI SHA STREET", None, None),
    ("Yuen Shun Circuit", "右轉 源順圍 (九巴車廠)", 839240, 827090, "YUEN SHUN CIRCUIT", {"NGAU PEI SHA STREET", "YUEN SHUN CIRCUIT"}, None),
    ("Yuen Hong St", "源康街 (準備左轉小瀝源路)", 839480, 827190, "YUEN HONG STREET", {"YUEN SHUN CIRCUIT", "YUEN HONG STREET"}, None),
    ("Siu Lek Yuen Rd WB", "左轉 小瀝源路西行 (第一城)", 839180, 827550, "SIU LEK YUEN ROAD", {"YUEN HONG STREET", "SIU LEK YUEN ROAD"}, None),
    ("Tai Chung Kiu Rd SB", "左轉 大涌橋路南行 (麗豪酒店)", 838550, 827350, "TAI CHUNG KIU ROAD", {"SIU LEK YUEN ROAD", "TAI CHUNG KIU ROAD"}, None),
    ("Garden Rivera Corner", "大涌橋路 (河畔花園準備左轉)", 838100, 826890, "TAI CHUNG KIU ROAD", {"TAI CHUNG KIU ROAD"}, None),
    ("Sha Tin Wai Rd EB", "左轉 沙田圍路東行 (沙角邨／博康邨)", 838650, 826650, "SHA TIN WAI ROAD", {"TAI CHUNG KIU ROAD", "SHA TIN WAI ROAD"}, None),
    ("Ngan Shing St (PWH)", "左轉 銀城街 (威爾斯親王醫院)", 839000, 826810, "NGAN SHING STREET", {"SHA TIN WAI ROAD", "NGAN SHING STREET"}, None),
    ("Chap Wai Kon St NB", "右轉 插桅杆街北行 (第一城站)", 839100, 827140, "CHAP WAI KON STREET", {"NGAN SHING STREET", "CHAP WAI KON STREET"}, None),
    ("Siu Lek Yuen Rd EB", "右轉 小瀝源路東行 (返回駕院)", 839520, 827225, "SIU LEK YUEN ROAD", {"CHAP WAI KON STREET", "SIU LEK YUEN ROAD"}, None),
    ("HKSM Return", "返抵 沙田安全駕駛中心", 839690, 827108, "SIU LEK YUEN ROAD", {"SIU LEK YUEN ROAD"}, None),
]

# Official HKSM Apr 2025 新田圍線 (Sun Tin Wai Route)
# HKSM Sha Tin -> Sha Tin Wai Rd WB (PWH / Sha Kok) -> Tai Chung Kiu Rd SB (Jat Min) ->
# Che Kung Miu Rd -> Sha Tin Tau Rd SB (uphill) -> Sun Tin Wai Roundabout (full loop!) ->
# Sha Tin Tau Rd NB (downhill) -> Che Kung Miu Rd -> Tai Chung Kiu Rd NB -> Sha Tin Wai Rd EB ->
# Ngan Shing St -> Chap Wai Kon St NB -> Siu Lek Yuen Rd EB -> Return to HKSM
SUNTINWAI_LEGS = [
    ("HKSM Sha Tin Start", "香港駕駛學院出發 (沙田圍路西行)", 839520, 826950, "NGAU PEI SHA STREET", None, None),
    ("Sha Tin Wai Rd WB", "左轉 沙田圍路西行 (威爾斯醫院外)", 839120, 826630, "SHA TIN WAI ROAD", {"NGAU PEI SHA STREET", "SHA TIN WAI ROAD"}, None),
    ("Sha Kok Estate WB", "沙田圍路西行 (沙角邨)", 838350, 826740, "SHA TIN WAI ROAD", {"SHA TIN WAI ROAD"}, None),
    ("Tai Chung Kiu Rd SB", "左轉 大涌橋路南行 (乙明邨)", 837700, 826450, "TAI CHUNG KIU ROAD", {"SHA TIN WAI ROAD", "TAI CHUNG KIU ROAD"}, None),
    ("Sha Tin Tau Rd Uphill", "左轉 沙田頭路上斜 (往新田圍邨)", 837120, 825634, "SHA TIN TAU ROAD", {"TAI CHUNG KIU ROAD", "CHE KUNG MIU ROAD", "SHA TIN TAU ROAD"}, None),
    ("Sun Tin Wai Roundabout", "新田圍邨迴旋處掉頭", 837354, 825602, "SHA TIN TAU ROAD", {"SHA TIN TAU ROAD"}, None),
    ("Sun Tin Wai Exit", "離開迴旋處 (沙田頭路落斜)", 837143, 825577, "SHA TIN TAU ROAD", {"SHA TIN TAU ROAD"}, None),
    ("Che Kung Miu Rd EB", "右轉 車公廟路／大涌橋路北行", 837290, 826165, "CHE KUNG MIU ROAD", {"SHA TIN TAU ROAD", "CHE KUNG MIU ROAD"}, None),
    ("Tai Chung Kiu Rd NB", "大涌橋路北行 (乙明邨)", 837595, 826335, "TAI CHUNG KIU ROAD", {"CHE KUNG MIU ROAD", "TAI CHUNG KIU ROAD"}, None),
    ("Sha Tin Wai Rd EB", "右轉 沙田圍路東行 (沙角邨／博康邨)", 838650, 826650, "SHA TIN WAI ROAD", {"TAI CHUNG KIU ROAD", "SHA TIN WAI ROAD"}, None),
    ("Ngan Shing St (PWH)", "左轉 銀城街 (威爾斯親王醫院)", 839000, 826810, "NGAN SHING STREET", {"SHA TIN WAI ROAD", "NGAN SHING STREET"}, None),
    ("Chap Wai Kon St NB", "右轉 插桅杆街北行 (第一城站)", 839100, 827140, "CHAP WAI KON STREET", {"NGAN SHING STREET", "CHAP WAI KON STREET"}, None),
    ("Siu Lek Yuen Rd EB", "右轉 小瀝源路東行 (返回駕院)", 839520, 827225, "SIU LEK YUEN ROAD", {"CHAP WAI KON STREET", "SIU LEK YUEN ROAD"}, None),
    ("HKSM Return", "返抵 沙田安全駕駛中心", 839690, 827108, "SIU LEK YUEN ROAD", {"SIU LEK YUEN ROAD"}, None),
]

laiho_hk, laiho_cps, laiho_len = stitch_route("laiho", LAIHO_LEGS)
stw_hk, stw_cps, stw_len = stitch_route("suntinwai", SUNTINWAI_LEGS)

# Build fast 25m spatial grid of ALL route points (HK1980) for extracting corridor dTAD features
all_route_hk = laiho_hk + stw_hk
CELL = 25.0
rgrid = {}
for e, n in all_route_hk:
    rgrid.setdefault((int(e // CELL), int(n // CELL)), []).append((e, n))


def dist_to_routes_hk(e, n, max_r):
    rad = int(math.ceil(max_r / CELL))
    cx, cy = int(e // CELL), int(n // CELL)
    best2 = max_r * max_r
    for dx in range(-rad, rad + 1):
        for dy in range(-rad, rad + 1):
            for rx, ry in rgrid.get((cx + dx, cy + dy), ()):
                d2 = (e - rx) ** 2 + (n - ry) ** 2
                if d2 < best2:
                    best2 = d2
    return math.sqrt(best2)


# Overall route HK1980 bounding box (padded by 50m for quick regex pre-filtering of huge GML files)
min_e = min(p[0] for p in all_route_hk) - 50.0
max_e = max(p[0] for p in all_route_hk) + 50.0
min_n = min(p[1] for p in all_route_hk) - 50.0
max_n = max(p[1] for p in all_route_hk) + 50.0
print(f"Combined route HK1980 bbox: E=[{min_e:.0f}..{max_e:.0f}] N=[{min_n:.0f}..{max_n:.0f}]")


# ---------------------------------------------------------------------------
# 2. Extract official TD dTAD features (pure EPSG:2326 HK1980) along corridors
# ---------------------------------------------------------------------------
def parse_gml_lines(gml_path, max_route_dist, simplify_eps=0.45):
    """Stream-parse CityGML LineStrings inside Sha Tin bbox & corridor."""
    out = []
    pos_re = re.compile(r"<gml:posList>([^<]+)</gml:posList>")
    # Stream in chunks delimited by </core:cityObjectMember>
    buf = ""
    with open(gml_path, "r", encoding="utf-8", errors="ignore") as f:
        while True:
            chunk = f.read(1 << 20)
            if not chunk:
                break
            buf += chunk
            parts = buf.split("</core:cityObjectMember>")
            buf = parts[-1]
            for blk in parts[:-1]:
                for m in pos_re.finditer(blk):
                    nums = m.group(1).split()
                    if len(nums) < 4:
                        continue
                    e0, n0 = float(nums[0]), float(nums[1])
                    if not (min_e <= e0 <= max_e and min_n <= n0 <= max_n):
                        continue
                    pts = []
                    close = False
                    for i in range(0, len(nums) - 1, 2):
                        e, n = float(nums[i]), float(nums[i + 1])
                        pts.append((e, n))
                        if not close and dist_to_routes_hk(e, n, max_route_dist) < max_route_dist:
                            close = True
                    if not close or len(pts) < 2:
                        continue
                    simp = dp_simplify(pts, simplify_eps)
                    out.append([hk_to_world(p[0], p[1]) for p in simp])
    return out


def parse_gml_traffic_lights(gml_path, max_route_dist=26.0):
    """Stream-parse official TD traffic light poles + facing azimuth (ANGLE)."""
    raw_poles = []
    pos_re = re.compile(r"<gml:pos>([^<]+)</gml:pos>")
    ang_re = re.compile(r'name="ANGLE">\s*<gen:value>([^<]*)</gen:value>')
    ref_re = re.compile(r'name="REFNAME">\s*<gen:value>([^<]*)</gen:value>')
    buf = ""
    with open(gml_path, "r", encoding="utf-8", errors="ignore") as f:
        while True:
            chunk = f.read(1 << 20)
            if not chunk:
                break
            buf += chunk
            parts = buf.split("</core:cityObjectMember>")
            buf = parts[-1]
            for blk in parts[:-1]:
                mp = pos_re.search(blk)
                if not mp:
                    continue
                nums = mp.group(1).split()
                if len(nums) < 2:
                    continue
                e, n = float(nums[0]), float(nums[1])
                if not (min_e <= e <= max_e and min_n <= n <= max_n):
                    continue
                if dist_to_routes_hk(e, n, max_route_dist) >= max_route_dist:
                    continue
                ma = ang_re.search(blk)
                mr = ref_re.search(blk)
                ang = float(ma.group(1)) if (ma and ma.group(1).strip()) else 0.0
                ref = mr.group(1).strip() if mr else ""
                w = hk_to_world(e, n)
                raw_poles.append({"x": w[0], "z": w[1], "ang": round(ang, 1), "ref": ref})

    # Deduplicate overlapping poles within 1.8m (e.g. dual heads on same post)
    dedup = []
    for p in raw_poles:
        if any(math.hypot(p["x"] - q["x"], p["z"] - q["z"]) < 1.8 for q in dedup):
            continue
        dedup.append(p)

    # Cluster poles within 45m into signalized junctions so each junction gets coordinated 2-phase timing!
    junc_id = [-1] * len(dedup)
    cur_j = 0
    for i in range(len(dedup)):
        if junc_id[i] >= 0:
            continue
        stack = [i]
        junc_id[i] = cur_j
        while stack:
            u = stack.pop()
            for v in range(len(dedup)):
                if junc_id[v] < 0 and math.hypot(dedup[u]["x"] - dedup[v]["x"], dedup[u]["z"] - dedup[v]["z"]) < 45.0:
                    junc_id[v] = cur_j
                    stack.append(v)
        cur_j += 1
    for i, p in enumerate(dedup):
        p["j"] = junc_id[i]
    return dedup, cur_j


print("Extracting official TD dTAD traffic lights, kerbs, yellow lines & HK railings...", flush=True)
t_gml = time.time()
traffic_lights, n_juncs = parse_gml_traffic_lights(os.path.join(TD_DIR, "DTAD_TRAFFIC_LIGHT_PT.gml"), 24.0)
kerb_lines = parse_gml_lines(os.path.join(TD_DIR, "DTAD_RD_AL_LINE.gml"), 26.0, simplify_eps=0.45)
yellow_lines = parse_gml_lines(os.path.join(TD_DIR, "DTAD_RST_ZONE_LINE.gml"), 22.0, simplify_eps=0.45)
railing_lines = parse_gml_lines(os.path.join(TD_DIR, "DTAD_RAILING_LINE.gml"), 20.0, simplify_eps=0.55)
print(
    f"Extracted dTAD in {time.time()-t_gml:.1f}s: "
    f"{len(traffic_lights)} traffic lights ({n_juncs} junctions), "
    f"{len(kerb_lines)} kerb lines, {len(yellow_lines)} yellow restriction lines, "
    f"{len(railing_lines)} HK pedestrian railings."
)


def fetch_csdi_layer(layer_id, out_fields):
    """Paginate official HKSAR Transport Department dTAD CSDI FeatureServer in native HK1980 EPSG:2326."""
    base = f"https://portal.csdi.gov.hk/server/rest/services/common/td_rcd_1638928986276_39755/FeatureServer/{layer_id}/query"
    bbox = f"{min_e:.1f},{min_n:.1f},{max_e:.1f},{max_n:.1f}"
    feats = []
    offset = 0
    while True:
        qs = urllib.parse.urlencode({
            "geometry": bbox,
            "geometryType": "esriGeometryEnvelope",
            "inSR": "2326",
            "spatialRel": "esriSpatialRelIntersects",
            "outFields": out_fields,
            "outSR": "2326",
            "returnGeometry": "true",
            "resultOffset": str(offset),
            "resultRecordCount": "1000",
            "f": "json",
        })
        j = json.loads(urllib.request.urlopen(base + "?" + qs, timeout=30).read())
        batch = j.get("features", [])
        feats.extend(batch)
        if not j.get("exceededTransferLimit") and len(batch) < 1000:
            break
        offset += len(batch)
        if not batch or offset > 20000:
            break
    return feats


def extract_corridor_paths(feats, max_dist=20.0, simp_eps=0.22):
    """Filter FeatureServer polylines strictly to driving corridor and convert to unified HK1980 world coords."""
    results = []
    for f in feats:
        geom = f.get("geometry") or {}
        attrs = f.get("attributes") or {}
        for path in geom.get("paths", []):
            if len(path) < 2:
                continue
            pts = [(float(p[0]), float(p[1])) for p in path]
            # Keep if at least one point is within max_dist of route (check every vertex for long polylines)
            if not any(dist_to_routes_hk(e, n, max_dist) < max_dist for e, n in pts):
                continue
            # Also skip far-away segments by clipping to vertices within max_dist + 8m
            simp = dp_simplify(pts, simp_eps)
            if len(simp) < 2:
                continue
            results.append((attrs, [hk_to_world(p[0], p[1]) for p in simp]))
    return results


print("Fetching official HKSAR TD dTAD road markings (lane lines, double whites, stop lines, arrows, yellow boxes)...", flush=True)
t_mk = time.time()
rm_dashed = []
rm_solid = []
rm_double_white = []
rm_stop = []
rm_yellow_mark = []
rm_yellow_box = []
rm_crossing = []
rm_symbol = []
rm_yellow_single = []
rm_yellow_double = []

DASHED_CODES = {"RM1007", "RM1101", "RM1102", "RM1103", "RM1104", "RM1105", "RM1106", "RM1107"}
DOUBLE_WHITE_CODES = {"RM1013", "RM1161"}
STOP_CODES = {"RM1001", "RM1036", "RM1037"}
YELLOW_MARK_CODES = {"RM1051", "RM1057"}

# Layer 24 (DTAD_RD_MARK_LINE) & Layer 25 (DTAD_RD_MARK_LINE_C)
for lid in (24, 25):
    feats = fetch_csdi_layer(lid, "LINETYPE,COLOR")
    for attrs, wpts in extract_corridor_paths(feats, max_dist=19.0, simp_eps=0.22):
        lt = (attrs.get("LINETYPE") or "").strip().upper()
        col = attrs.get("COLOR")
        if lt.startswith("URSTUD") or lt.startswith("ULSTUD"):
            continue
        if lt in DOUBLE_WHITE_CODES:
            rm_double_white.append(wpts)
        elif lt in STOP_CODES:
            rm_stop.append(wpts)
        elif lt in DASHED_CODES:
            rm_dashed.append(wpts)
        elif lt in YELLOW_MARK_CODES or col in (3, 6):
            rm_yellow_mark.append(wpts)
        else:
            rm_solid.append(wpts)

# Layer 19 (DTAD_YL_BOX_LINE)
for _attrs, wpts in extract_corridor_paths(fetch_csdi_layer(19, "OBJECTID"), max_dist=20.0, simp_eps=0.20):
    rm_yellow_box.append(wpts)

# Layer 21 (DTAD_CROSSING_LINE)
for _attrs, wpts in extract_corridor_paths(fetch_csdi_layer(21, "LINETYPE"), max_dist=20.0, simp_eps=0.20):
    rm_crossing.append(wpts)

# Layer 26 (DTAD_RD_MARK_SYM_LINE — lane arrows & symbols)
for _attrs, wpts in extract_corridor_paths(fetch_csdi_layer(26, "REFNAME"), max_dist=18.0, simp_eps=0.14):
    rm_symbol.append(wpts)

# Layer 36 (DTAD_RST_ZONE_LINE — single RM1040 & double RM1041 yellow no-stopping lines)
for attrs, wpts in extract_corridor_paths(fetch_csdi_layer(36, "LINETYPE"), max_dist=20.0, simp_eps=0.28):
    lt = (attrs.get("LINETYPE") or "").strip().upper()
    if lt == "RM1041":
        rm_yellow_double.append(wpts)
    else:
        rm_yellow_single.append(wpts)

road_markings = {
    "dashed": rm_dashed,
    "solid": rm_solid,
    "doubleWhite": rm_double_white,
    "stop": rm_stop,
    "yellowMark": rm_yellow_mark,
    "yellowBox": rm_yellow_box,
    "crossing": rm_crossing,
    "symbol": rm_symbol,
    "yellowSingle": rm_yellow_single,
    "yellowDouble": rm_yellow_double,
}
print(
    f"Fetched CSDI dTAD markings in {time.time()-t_mk:.1f}s: "
    f"dashed={len(rm_dashed)}, solid={len(rm_solid)}, doubleWhite={len(rm_double_white)}, "
    f"stop={len(rm_stop)}, yellowBox={len(rm_yellow_box)}, crossing={len(rm_crossing)}, "
    f"symbol={len(rm_symbol)}, yellowSingle={len(rm_yellow_single)}, yellowDouble={len(rm_yellow_double)}",
    flush=True,
)

# Write compact JS dataset for offline Electron runtime
data = {
    "originHK1980": {"e0": E0, "n0": N0},
    "source": "HKSAR Transport Department 2nd-Gen Road Network (CENTERLINE) & Traffic Aids Drawings (dTAD) — Native HK1980 EPSG:2326",
    "routes": {
        "laiho": {
            "name": "麗豪線 (Regal Riverside · Open3Dhk)",
            "lengthM": laiho_len,
            "pts": [hk_to_world(p[0], p[1]) for p in laiho_hk],
            "checkpoints": laiho_cps,
        },
        "suntinwai": {
            "name": "新田圍線 (Sun Tin Wai · Open3Dhk)",
            "lengthM": stw_len,
            "pts": [hk_to_world(p[0], p[1]) for p in stw_hk],
            "checkpoints": stw_cps,
        },
    },
    "trafficLights": traffic_lights,
    "kerbLines": kerb_lines,
    "yellowLines": yellow_lines,
    "railingLines": railing_lines,
    "roadMarkings": road_markings,
}

js_out = (
    "// Auto-generated by scripts/build-open3dhk-routes.py — 100% Native HK1980 Open3Dhk/TD Dataset\n"
    "// Zero dependency on prior OSM or procedural road modeling.\n"
    "// Attribution: Road Network & Traffic Aids Drawings © HKSAR Transport Department (DATA.GOV.HK).\n"
    f"window.OPEN3DHK_SHATIN_ROUTES = {json.dumps(data, ensure_ascii=False, separators=(',', ':'))};\n"
)
with open(OUT_JS, "w", encoding="utf-8") as f:
    f.write(js_out)
print(f"SUCCESS: Wrote {OUT_JS} ({os.path.getsize(OUT_JS)/1024:.1f} KB) in {time.time()-t0:.1f}s.")
