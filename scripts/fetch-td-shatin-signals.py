#!/usr/bin/env python3
"""
Compile official HKSAR Transport Department dTAD (2nd Gen) surveyed Traffic Lights
(DTAD_TRAFFIC_LIGHT_PT.gml) and White Stop / Give-Way Lines (DTAD_RD_MARK_LINE.gml)
for Sha Tin HKSM Bus Exam routes (麗豪線 & 新田圍線) into a compact offline JS asset:
  src/renderer/assets/shatin-td-signals.js

- Calibrated to v2.2's exact (<0.07m) EPSG:2326 affine frame.
- Pairs every signalized approach with its exact surveyed white stop line (RM1011/RM1009/RM1001)
  and flanking Primary (P01/P03L/P04R/P07L/P08R) + far-side Secondary (S01/S04R/S07L/S08R) poles.
- Guarantees every 3D signal pole sits strictly outside drivable road asphalt (zero lane intrusion).
- Preserves official HK TD junction controller IDs (NT244, NT050, NT067, etc.) for live timing.

Attribution: Data from Transport Department, HKSAR Government (DATA.GOV.HK / CSDI).
"""
import importlib.util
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
OUT_JS = os.path.join(REPO_DIR, "src", "renderer", "assets", "shatin-td-signals.js")

# Exact v2.2 Stable affine calibration from HK1980 (EPSG:2326) -> v2.2 local (x, z)
E0_V22 = 839683.45
N0_V22 = 827101.372
AX = (0.9995159, 0.0000970, -1.0694592)
AZ = (0.0001246, -1.0052700, 2.3155539)
E_MIN, E_MAX = 836750.0, 840050.0
N_MIN, N_MAX = 825200.0, 828000.0

BASE_URL = "https://static.data.gov.hk/td/traffic-aids-drawings-v2/"
RE_ATTR = re.compile(r'<gen:(?:string|int|double)Attribute name="([^"]+)">')
RE_VAL = re.compile(r'<gen:value>([^<]*)</gen:value>')
RE_POS = re.compile(r'<gml:pos>([^<]+)</gml:pos>')
RE_POSLIST = re.compile(r'<gml:posList[^>]*>([^<]+)</gml:posList>')

PRIM_REFS = {"P01", "P02", "P03L", "P04R", "P07L", "P08R"}
SEC_REFS = {"S01", "S02", "S03L", "S04R", "S07L", "S08R"}


def hk_to_v22(e, n):
    de = e - E0_V22
    dn = n - N0_V22
    return (AX[0] * de + AX[1] * dn + AX[2], AZ[0] * de + AZ[1] * dn + AZ[2])


def load_v22_env():
    spec = importlib.util.spec_from_file_location(
        "fmod", os.path.join(REPO_DIR, "scripts", "fetch-open3dhk-v22-world.py")
    )
    fmod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fmod)
    rpts, _d2r, dist_to_edge, _polys = fmod.load_v22_routes_and_footprints()

    # Load exact ordered route segments & existing CSDI NT### junction controller refs
    js = subprocess.check_output(
        [
            "node",
            "-e",
            """
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync('src/renderer/shatin-osm-routes.js', 'utf8'), ctx);
vm.runInNewContext(fs.readFileSync('src/renderer/shatin-csdi-data.js', 'utf8'), ctx);
const out = { routes: {}, csdiSigs: ctx.window.SHATIN_CSDI_DATA.signals || [] };
for (const rk of ['laiho', 'suntinwai']) {
  const segs = []; let cum = 0;
  for (const w of ctx.window.SHATIN_OSM_ROUTES[rk]) {
    const fl = w.fl || 2, ol = w.ol || 0, tot = fl + ol;
    let lw = 3.30;
    if (w.hw === 'primary_link' && fl === 1) lw = 4.20;
    else if (w.j === 'roundabout' || (w.hw === 'primary_link' && fl === 2)) lw = 3.55;
    else if (ol > 0 && tot >= 4) lw = 3.20;
    else if (tot >= 4) lw = 3.15;
    const hw = (tot * lw) / 2;
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i], b = w.pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l > 0.4) {
        segs.push({
          ax: a[0], az: a[1], bx: b[0], bz: b[1],
          tx: dx / l, tz: dz / l, rx: -dz / l, rz: dx / l,
          nm: w.nm || '', cum, len: l, fl, ol, hw, lw, j: w.j || ''
        });
        cum += l;
      }
    }
  }
  out.routes[rk] = segs;
}
console.log(JSON.stringify(out));
""",
        ],
        cwd=REPO_DIR,
        text=True,
    )
    data = json.loads(js)
    return dist_to_edge, data["routes"], data["csdiSigs"]


def fetch_gml_shatin(fn, dist_to_edge):
    t0 = time.time()
    req = urllib.request.Request(BASE_URL + fn, headers={"User-Agent": "HKBusSim-dTAD/2.7"})
    out = []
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
            elif not in_obj:
                continue
            elif "</gen:GenericCityObject>" in line:
                in_obj = False
                if geoms:
                    e0, n0 = geoms[0][0]
                    if E_MIN <= e0 <= E_MAX and N_MIN <= n0 <= N_MAX:
                        v22 = []
                        near = False
                        for pts in geoms:
                            vp = [tuple(round(v, 2) for v in hk_to_v22(e, n)) for e, n in pts]
                            for px, pz in (vp[0], vp[len(vp) // 2], vp[-1]):
                                if dist_to_edge(px, pz, 18.0) <= 16.0:
                                    near = True
                                    break
                            v22.append(vp)
                        if near:
                            out.append((attrs, v22))
            elif "Attribute name=" in line:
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
                            geoms.append([(float(nums[i]), float(nums[i + 1])) for i in range(0, len(nums) - 1, 2)])
            elif "<gml:pos>" in line:
                m = RE_POS.search(line)
                if m:
                    nums = m.group(1).split()
                    if len(nums) >= 2:
                        e0, n0 = float(nums[0]), float(nums[1])
                        if E_MIN <= e0 <= E_MAX and N_MIN <= n0 <= N_MAX:
                            geoms.append([(e0, n0)])
    print(f"  [{fn}] kept {len(out)} Sha Tin features in {time.time() - t0:.1f}s", flush=True)
    return fn, out


def match_point_to_route_passes(x, z, segs, max_d=10.5):
    """Find all distinct longitudinal passes along a route where (x,z) falls within max_d."""
    passes = []
    in_win = False
    best = None
    for s in segs:
        dx = s["bx"] - s["ax"]
        dz = s["bz"] - s["az"]
        l2 = dx * dx + dz * dz
        t = max(0.0, min(1.0, ((x - s["ax"]) * dx + (z - s["az"]) * dz) / l2))
        px = s["ax"] + t * dx
        pz = s["az"] + t * dz
        d = math.hypot(x - px, z - pz)
        if d <= max_d:
            lat = (x - px) * s["rx"] + (z - pz) * s["rz"]
            cand = (d, s["cum"] + t * s["len"], px, pz, lat, s)
            if not in_win or d < best[0]:
                in_win = True
                best = cand
        elif in_win:
            passes.append(best)
            in_win = False
            best = None
    if in_win and best is not None:
        passes.append(best)
    return passes


def aspect_from_ref(refname):
    if refname.endswith("L"):
        return "L"
    if refname.endswith("R"):
        return "R"
    return "C"


def nudge_pole_off_road(px, pz, rx, rz, lat_sign, dist_to_edge, min_clear=0.60):
    """Ensure every 3D pole sits strictly outside drivable road asphalt (>= min_clear)."""
    if dist_to_edge(px, pz, 2.0) >= min_clear:
        return round(px, 2), round(pz, 2), True
    # Nudge strictly outward in the pole's lateral side (left: -1, right: +1)
    sgn = -1.0 if lat_sign < 0 else 1.0
    for step in (0.35, 0.70, 1.05, 1.45, 1.85, 2.30, 2.80):
        nx = px + rx * sgn * step
        nz = pz + rz * sgn * step
        if dist_to_edge(nx, nz, 2.0) >= min_clear:
            return round(nx, 2), round(nz, 2), True
    return round(px, 2), round(pz, 2), False


def compile_route_signals(rk, segs, csdi_sigs, raw_lights, raw_lines, dist_to_edge):
    # 1. Extract all ground vehicle traffic light poles
    poles = []
    for a, geoms in raw_lights:
        if a.get("ELEVATION", "") != "":
            continue
        rn = a.get("REFNAME", "")
        if rn not in PRIM_REFS and rn not in SEC_REFS:
            continue
        p = geoms[0][0]
        try:
            ang = float(a.get("ANGLE", 0) or 0) % 360.0
        except ValueError:
            ang = 0.0
        poles.append({
            "x": p[0], "z": p[1], "ref": rn,
            "isPrim": rn in PRIM_REFS,
            "aspect": aspect_from_ref(rn),
            "ang": ang,
        })

    # 2. Extract all transverse white stop lines (RM1011 / RM1009 / RM1001) on this route
    stop_anchors = []
    for a, geoms in raw_lines:
        if a.get("ELEVATION", "") != "":
            continue
        lt = a.get("LINETYPE", "")
        if lt not in ("RM1011", "RM1009", "RM1001"):
            continue
        for seg in geoms:
            if len(seg) < 2:
                continue
            p0, p1 = seg[0], seg[-1]
            L = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
            if not (2.4 <= L <= 22.0):
                continue
            mx, mz = (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5
            if dist_to_edge(mx, mz, 2.5) > 1.0:
                continue
            lx, lz = (p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L
            passes = match_point_to_route_passes(mx, mz, segs, max_d=10.5)
            for d, rdist, cpx, cpz, lat, s in passes:
                if "迴旋處" in s["nm"] or s["j"] == "roundabout":
                    continue
                # Must be roughly perpendicular to road forward tangent
                if abs(lx * s["tx"] + lz * s["tz"]) > 0.42:
                    continue
                # Reject lines strictly on opposite carriageway far outside our forward lanes
                fwd_left = -s["hw"]
                fwd_right = -s["hw"] + s["fl"] * s["lw"]
                if lat < fwd_left - 2.6 or lat > fwd_right + 2.8:
                    continue
                # Require at least 1 primary or secondary traffic light pole within 24m
                # (filters out non-signalized stop/parking bars)
                has_pole = any(math.hypot(pl["x"] - mx, pl["z"] - mz) <= 24.0 for pl in poles)
                if not has_pole and lt == "RM1001":
                    continue
                stop_anchors.append({
                    "rdist": rdist,
                    "x": mx, "z": mz,
                    "cx": cpx, "cz": cpz,
                    "tx": s["tx"], "tz": s["tz"],
                    "rx": s["rx"], "rz": s["rz"],
                    "nm": s["nm"], "s": s,
                    "lt": lt,
                    "rawLine": [p0, p1],
                    "priority": 2 if lt in ("RM1011", "RM1009") else 1,
                    "csdiRef": "", "csdiKind": "S",
                })

    # 3. Also match all existing official HK TD junction nodes (csdiData.signals)
    #    so junctions where dTAD omitted RM1011 (e.g. Tai Chung Kiu Rd / NT368 / NT154 / NT076)
    #    still get their EXACT surveyed dTAD P* primary poles + pole-aligned white stop line!
    csdi_anchors = []
    for cs in csdi_sigs:
        if not cs or cs.get("d") == "backward":
            continue
        sx, sz = cs["x"], cs["z"]
        passes = match_point_to_route_passes(sx, sz, segs, max_d=5.2)
        if not passes:
            continue
        passes.sort(key=lambda p: p[0])
        chosen = [passes[0]]
        for p in passes[1:]:
            if p[0] <= 2.4 and p[0] <= passes[0][0] + 0.8:
                chosen.append(p)
        for d, rdist, cpx, cpz, lat, s in chosen:
            if "迴旋處" in s["nm"] or s["j"] == "roundabout":
                continue
            csdi_anchors.append({
                "rdist": rdist, "x": sx, "z": sz,
                "cx": cpx, "cz": cpz,
                "tx": s["tx"], "tz": s["tz"],
                "rx": s["rx"], "rz": s["rz"],
                "nm": s["nm"], "s": s,
                "ref": cs.get("r", ""), "kind": cs.get("k", "S"),
            })

    # Attach nearest CSDI NT### ref to every RM1011/RM1009 stop anchor within 32m
    for sa in stop_anchors:
        best_c = None
        bd = 32.0
        for ca in csdi_anchors:
            dd = abs(ca["rdist"] - sa["rdist"])
            if dd < bd and math.hypot(ca["x"] - sa["x"], ca["z"] - sa["z"]) <= 35.0:
                bd = dd
                best_c = ca
        if best_c:
            sa["csdiRef"] = best_c["ref"]
            sa["csdiKind"] = best_c["kind"]

    # Deduplicate stop_anchors within 26m along route (prefer RM1011/RM1009)
    stop_anchors.sort(key=lambda a: a["rdist"])
    merged = []
    for sa in stop_anchors:
        if not merged or sa["rdist"] - merged[-1]["rdist"] >= 26.0:
            merged.append(sa)
        elif sa["priority"] > merged[-1]["priority"]:
            merged[-1] = sa

    # Add CSDI junctions not already covered within 32m by an exact RM1011/RM1009 stop line
    # AND snap them directly to their flanking surveyed dTAD P* primary pole pair!
    csdi_anchors.sort(key=lambda a: (0 if a["kind"] == "S" else 1, a["rdist"]))
    for ca in csdi_anchors:
        if any(abs(m["rdist"] - ca["rdist"]) < 32.0 for m in merged):
            continue
        # Only keep mid-block crossing 'C' if >= 42m from any existing signal,
        # and skip same-street same-ref far-side crossing within 58m of its parent junction 'S'
        if ca["kind"] == "C":
            if any(abs(m["rdist"] - ca["rdist"]) < 42.0 for m in merged):
                continue
            if ca["ref"] and any(
                m["csdiRef"] == ca["ref"] and m["nm"] == ca["nm"] and 0 < (ca["rdist"] - m["rdist"]) < 58.0
                for m in merged
            ):
                continue
        # Look for flanking P* primary poles within 18m along this approach
        s = ca["s"]
        near_p = []
        for pl in poles:
            if not pl["isPrim"]:
                continue
            dx = pl["x"] - ca["cx"]
            dz = pl["z"] - ca["cz"]
            along = dx * s["tx"] + dz * s["tz"]
            lat = dx * s["rx"] + dz * s["rz"]
            if -16.0 <= along <= 16.0 and (-s["hw"] - 4.5 <= lat <= s["hw"] + 4.5):
                near_p.append((along, lat, pl))
        if not near_p:
            continue
        # Snap stop line to 0.9m behind median along-offset of the closest P* pair
        near_p.sort(key=lambda item: abs(item[0]))
        top_alongs = [item[0] for item in near_p[:2]]
        snap_along = (sum(top_alongs) / len(top_alongs)) - 0.9
        nx = ca["cx"] + s["tx"] * snap_along
        nz = ca["cz"] + s["tz"] * snap_along
        merged.append({
            "rdist": ca["rdist"] + snap_along,
            "x": nx, "z": nz,
            "cx": nx, "cz": nz,
            "tx": s["tx"], "tz": s["tz"],
            "rx": s["rx"], "rz": s["rz"],
            "nm": s["nm"], "s": s,
            "lt": "POLE_SNAP",
            "rawLine": None,
            "priority": 1,
            "csdiRef": ca["ref"],
            "csdiKind": ca["kind"],
        })

    merged.sort(key=lambda a: a["rdist"])

    # 4. For each merged signalized approach, attach COMPLETE 4-corner HK traffic lights:
    #    前左 (Near-Left P) + 前右 (Near-Right P) + 後左 (Far-Left S) + 後右 (Far-Right S)
    #    Prefer exact surveyed official TD P*/S* poles first, then fill any missing corner strictly off-road!
    out_signals = []
    for idx_m, m in enumerate(merged):
        s = m["s"]
        tx, tz = m["tx"], m["tz"]
        rx, rz = m["rx"], m["rz"]
        cx, cz = m["cx"], m["cz"]
        fwd_left = -s["hw"]
        fwd_right = -s["hw"] + s["fl"] * s["lw"]
        # On 2-way roads without a central island, right-side poles sit beyond the full road right edge
        right_kerb_lat = s["hw"] if s["ol"] > 0 else fwd_right
        mid_lat = (fwd_left + fwd_right) * 0.5
        next_gap = (merged[idx_m + 1]["rdist"] - m["rdist"]) if idx_m + 1 < len(merged) else 999.0
        max_sec_along = min(42.0, max(12.0, next_gap - 9.0))

        # Gather official surveyed candidate P* (primary: along in [-2.8, +5.5]m) & S* (secondary: along in [+7.0, max_sec_along])
        prim_L = []
        prim_R = []
        sec_L = []
        sec_R = []
        for pl in poles:
            dx = pl["x"] - cx
            dz = pl["z"] - cz
            along = dx * tx + dz * tz
            lat = dx * rx + dz * rz
            if pl["isPrim"] and -2.8 <= along <= 5.5:
                if fwd_left - 5.5 <= lat < mid_lat:
                    prim_L.append((abs(along - 0.9) + abs(lat - (fwd_left - 0.9)) * 0.35, pl, lat))
                elif mid_lat <= lat <= right_kerb_lat + 6.2:
                    prim_R.append((abs(along - 0.9) + abs(lat - (right_kerb_lat + 0.9)) * 0.35, pl, lat))
            elif (not pl["isPrim"]) and 7.0 <= along <= max_sec_along:
                if fwd_left - 7.5 <= lat <= fwd_left + 1.5:
                    sec_L.append((abs(along - 20.0) * 0.30 + abs(lat - (fwd_left - 1.1)) * 0.45, pl, lat))
                elif right_kerb_lat - 1.5 <= lat <= right_kerb_lat + 7.5:
                    sec_R.append((abs(along - 20.0) * 0.30 + abs(lat - (right_kerb_lat + 1.1)) * 0.45, pl, lat))

        chosen_poles = []
        slot_filled = {"PL": False, "PR": False, "SL": False, "SR": False}

        def try_add_pole(px, pz, role, aspect, side_sgn, min_clr=0.68):
            npx, npz, ok = nudge_pole_off_road(px, pz, rx, rz, side_sgn, dist_to_edge, min_clear=min_clr)
            if not ok:
                return False
            if any(math.hypot(npx - cp[0], npz - cp[1]) < 2.0 for cp in chosen_poles):
                return False
            chosen_poles.append([npx, npz, role, aspect, "L" if side_sgn < 0 else "R"])
            return True

        for slot_key, bucket, role, side_sgn in (
            ("PL", prim_L, "P", -1.0),
            ("PR", prim_R, "P", 1.0),
            ("SL", sec_L, "S", -1.0),
            ("SR", sec_R, "S", 1.0),
        ):
            if not bucket:
                continue
            bucket.sort(key=lambda item: item[0])
            for _, pl, _ in bucket[:3]:
                if try_add_pole(pl["x"], pl["z"], role, pl["aspect"], side_sgn, min_clr=0.62):
                    slot_filled[slot_key] = True
                    break

        # Fill any missing Near-Left (前左) or Near-Right (前右) primary pole strictly off-road
        for slot_key, base_lat, side_sgn in (
            ("PL", fwd_left - 1.05, -1.0),
            ("PR", right_kerb_lat + 1.05, 1.0),
        ):
            if slot_filled[slot_key]:
                continue
            for clr_try in (0.72, 0.52):
                for along_try in (1.1, 0.4, 2.2, -0.5, 3.4):
                    px = cx + tx * along_try + rx * base_lat
                    pz = cz + tz * along_try + rz * base_lat
                    if try_add_pole(px, pz, "P", "C", side_sgn, min_clr=clr_try):
                        slot_filled[slot_key] = True
                        break
                if slot_filled[slot_key]:
                    break

        # Fill any missing Far-Left (後左) or Far-Right (後右) secondary pole across the junction/crossing strictly off-road
        is_crossing = (m["csdiKind"] == "C")
        sec_alongs = (10.5, 13.5, 16.5, 20.0, 24.0, 8.5) if is_crossing else (18.0, 22.0, 26.5, 31.0, 14.0, 36.0)
        sec_alongs = [a for a in sec_alongs if a <= max_sec_along]
        if not sec_alongs:
            sec_alongs = [min(12.0, max_sec_along)]

        for slot_key, base_lat, side_sgn in (
            ("SL", fwd_left - 1.15, -1.0),
            ("SR", right_kerb_lat + 1.15, 1.0),
        ):
            if slot_filled[slot_key]:
                continue
            placed = False
            for clr_try in (0.75, 0.52):
                for along_try in sec_alongs:
                    for extra_lat in (0.0, 1.0, 2.2, 3.6):
                        lat_try = base_lat + side_sgn * extra_lat
                        px = cx + tx * along_try + rx * lat_try
                        pz = cz + tz * along_try + rz * lat_try
                        if dist_to_edge(px, pz, 2.5) >= clr_try:
                            if try_add_pole(px, pz, "S", "C", side_sgn, min_clr=clr_try):
                                slot_filled[slot_key] = True
                                placed = True
                                break
                    if placed:
                        break
                if placed:
                    break

        if not chosen_poles:
            continue

        # Exact surveyed stop line clipped cleanly to forward carriageway width
        if m["rawLine"] is not None:
            p0, p1 = m["rawLine"]
            # Project rawLine endpoints to lateral coords; clip to [fwd_left+0.12, fwd_right-0.12]
            # while keeping the EXACT surveyed longitudinal position & skew angle!
            sx0, sz0 = p0[0], p0[1]
            sx1, sz1 = p1[0], p1[1]
            l0 = (sx0 - cx) * rx + (sz0 - cz) * rz
            l1 = (sx1 - cx) * rx + (sz1 - cz) * rz
            if l0 > l1:
                sx0, sz0, sx1, sz1 = sx1, sz1, sx0, sz0
                l0, l1 = l1, l0
            lo_clip = fwd_left + 0.14
            hi_clip = fwd_right - 0.14
            span = max(0.01, l1 - l0)
            t0 = max(0.0, min(1.0, (lo_clip - l0) / span))
            t1 = max(0.0, min(1.0, (hi_clip - l0) / span))
            if t1 - t0 >= 0.25:
                bar_p0 = [round(sx0 + (sx1 - sx0) * t0, 2), round(sz0 + (sz1 - sz0) * t0, 2)]
                bar_p1 = [round(sx0 + (sx1 - sx0) * t1, 2), round(sz0 + (sz1 - sz0) * t1, 2)]
            else:
                bar_p0 = [round(cx + rx * lo_clip, 2), round(cz + rz * lo_clip, 2)]
                bar_p1 = [round(cx + rx * hi_clip, 2), round(cz + rz * hi_clip, 2)]
        else:
            lo_clip = fwd_left + 0.14
            hi_clip = fwd_right - 0.14
            bar_p0 = [round(cx + rx * lo_clip, 2), round(cz + rz * lo_clip, 2)]
            bar_p1 = [round(cx + rx * hi_clip, 2), round(cz + rz * hi_clip, 2)]

        stop_x = round((bar_p0[0] + bar_p1[0]) * 0.5, 2)
        stop_z = round((bar_p0[1] + bar_p1[1]) * 0.5, 2)

        out_signals.append({
            "d": round(m["rdist"], 1),
            "sx": stop_x,
            "sz": stop_z,
            "tx": round(tx, 4),
            "tz": round(tz, 4),
            "bar": [bar_p0[0], bar_p0[1], bar_p1[0], bar_p1[1]],
            "ref": m["csdiRef"],
            "k": m["csdiKind"],
            "src": m["lt"],
            "nm": m["nm"],
            "poles": chosen_poles,
        })

    return out_signals


def compile_giveway_lines(raw_lines, dist_to_edge):
    """Extract official surveyed Give-Way double broken white lines (RM1013 / RM1004)."""
    gw = []
    for a, geoms in raw_lines:
        if a.get("ELEVATION", "") != "":
            continue
        lt = a.get("LINETYPE", "")
        if lt not in ("RM1013", "RM1004"):
            continue
        for seg in geoms:
            if len(seg) < 2:
                continue
            p0, p1 = seg[0], seg[-1]
            L = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
            if not (2.4 <= L <= 22.0):
                continue
            mx, mz = (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5
            if dist_to_edge(mx, mz, 2.0) <= 1.0:
                gw.append([round(p0[0], 2), round(p0[1], 2), round(p1[0], 2), round(p1[1], 2)])
    return gw


def compile_klboll(raw_lights, dist_to_edge):
    """Extract official HK Keep-Left illuminated bollards (KLBOLL) strictly off drivable road."""
    out = []
    for a, geoms in raw_lights:
        if a.get("ELEVATION", "") != "" or a.get("REFNAME", "") != "KLBOLL":
            continue
        p = geoms[0][0]
        d = dist_to_edge(p[0], p[1], 6.0)
        if 0.65 <= d <= 5.5:
            # Deduplicate within 1.5m
            if not any(math.hypot(p[0] - o[0], p[1] - o[1]) < 1.5 for o in out):
                try:
                    ang = round(float(a.get("ANGLE", 0) or 0) % 360.0, 1)
                except ValueError:
                    ang = 0.0
                out.append([round(p[0], 2), round(p[1], 2), ang])
    return out


def main():
    t0 = time.time()
    sig_cache = None
    mark_cache = None
    if "--from-cache" in sys.argv:
        idx = sys.argv.index("--from-cache")
        if idx + 2 < len(sys.argv):
            sig_cache = sys.argv[idx + 1]
            mark_cache = sys.argv[idx + 2]

    print("1/3 Loading v2.2 Sha Tin routes & CSDI junction controller IDs...", flush=True)
    dist_to_edge, routes, csdi_sigs = load_v22_env()

    if sig_cache and mark_cache and os.path.exists(sig_cache) and os.path.exists(mark_cache):
        print("2/3 Loading cached Sha Tin dTAD signal & line JSONs...", flush=True)
        with open(sig_cache, "r", encoding="utf-8") as f:
            raw_lights = json.load(f)["DTAD_TRAFFIC_LIGHT_PT.gml"]
        with open(mark_cache, "r", encoding="utf-8") as f:
            raw_lines = json.load(f)["DTAD_RD_MARK_LINE.gml"]
    else:
        print("2/3 Streaming DTAD_TRAFFIC_LIGHT_PT.gml & DTAD_RD_MARK_LINE.gml...", flush=True)
        fetched = {}
        with ThreadPoolExecutor(max_workers=2) as ex:
            futs = [
                ex.submit(fetch_gml_shatin, "DTAD_TRAFFIC_LIGHT_PT.gml", dist_to_edge),
                ex.submit(fetch_gml_shatin, "DTAD_RD_MARK_LINE.gml", dist_to_edge),
            ]
            for f in as_completed(futs):
                fn, items = f.result()
                fetched[fn] = items
        raw_lights = fetched["DTAD_TRAFFIC_LIGHT_PT.gml"]
        raw_lines = fetched["DTAD_RD_MARK_LINE.gml"]

    print("3/3 Compiling surveyed traffic lights, stop lines, give-way lines & bollards...", flush=True)
    laiho_sigs = compile_route_signals("laiho", routes["laiho"], csdi_sigs, raw_lights, raw_lines, dist_to_edge)
    stw_sigs = compile_route_signals("suntinwai", routes["suntinwai"], csdi_sigs, raw_lights, raw_lines, dist_to_edge)
    giveway_lines = compile_giveway_lines(raw_lines, dist_to_edge)
    klbolls = compile_klboll(raw_lights, dist_to_edge)

    # Audit zero-intrusion guarantee
    intruding = 0
    for grp in (laiho_sigs, stw_sigs):
        for sig in grp:
            for pl in sig["poles"]:
                if dist_to_edge(pl[0], pl[1], 2.0) < 0.50:
                    intruding += 1

    print(f"\n=== 麗豪線 (laiho): {len(laiho_sigs)} official signalized approaches ===", flush=True)
    for s in laiho_sigs:
        ptxt = ", ".join(f"{p[2]}{p[4]}({p[3]})" for p in s["poles"])
        print(f"  d={s['d']:6.0f}m {s['ref'] or '---':5s}({s['k']}) {s['src']:9s} {s['nm'][:18]:18s} | poles=[{ptxt}]")

    print(f"\n=== 新田圍線 (suntinwai): {len(stw_sigs)} official signalized approaches ===", flush=True)
    for s in stw_sigs:
        ptxt = ", ".join(f"{p[2]}{p[4]}({p[3]})" for p in s["poles"])
        print(f"  d={s['d']:6.0f}m {s['ref'] or '---':5s}({s['k']}) {s['src']:9s} {s['nm'][:18]:18s} | poles=[{ptxt}]")

    print(f"\nGive-Way double broken lines: {len(giveway_lines)}, Keep-Left bollards: {len(klbolls)}, Poles intruding on road: {intruding}", flush=True)

    # Strip verbose street name from compact JS payload (simulator already knows street name)
    def pack(arr):
        return [
            {
                "d": s["d"], "sx": s["sx"], "sz": s["sz"],
                "tx": s["tx"], "tz": s["tz"],
                "bar": s["bar"], "ref": s["ref"], "k": s["k"],
                "poles": s["poles"],
            }
            for s in arr
        ]

    payload = {
        "source": "HKSAR Transport Department dTAD (2nd Gen) via DATA.GOV.HK / CSDI",
        "routes": {
            "laiho": pack(laiho_sigs),
            "suntinwai": pack(stw_sigs),
        },
        "giveWayLines": giveway_lines,
        "klBollards": klbolls,
    }
    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("// Official HKSAR Transport Department dTAD (2nd Gen) Sha Tin Surveyed Traffic Lights & Stop Lines\n")
        f.write("// Data attribution: Transport Department, HKSAR Government (DATA.GOV.HK / CSDI, EPSG:2326)\n")
        f.write("window.SHATIN_TD_SIGNALS = ")
        json.dump(payload, f, separators=(",", ":"), ensure_ascii=False)
        f.write(";\n")
    kb = os.path.getsize(OUT_JS) / 1024.0
    print(f"\nWrote {OUT_JS} ({kb:.1f} KB) in {time.time() - t0:.1f}s.", flush=True)


if __name__ == "__main__":
    main()
