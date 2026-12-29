#!/usr/bin/env python3
"""Turn a GPX file into site/route-data.js.

    python3 tools/build-route.py route.gpx land.geojson

land.geojson is Natural Earth's ne_10m_land.geojson (public domain):
https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
"""
import json, math, re, sys
from pathlib import Path

# Shown only when the route passes within MAX_KM of the place.
PLACES = [
    ("Aarhus", 56.1567, 10.2108), ("Udbyhøj", 56.6106, 10.3036), ("Hadsund", 56.7147, 10.1168),
    ("Støvring", 56.8853, 9.8393), ("Aggersund", 56.9997, 9.2935),
    ("Fjerritslev", 57.0885, 9.2664), ("Thisted", 56.9553, 8.6949), ("Agger", 56.7836, 8.2361),
    ("Thyborøn", 56.6985, 8.2130), ("Lemvig", 56.5486, 8.3102), ("Ulfborg", 56.2680, 8.3220),
    ("Ringkøbing", 56.0901, 8.2440), ("Skjern", 55.9500, 8.4930), ("Grindsted", 55.7570, 8.9270),
    ("Vejle", 55.7093, 9.5357), ("Horsens", 55.8607, 9.8503), ("Odder", 55.9731, 10.1530),
    ("Billund", 55.7308, 9.1153), ("Tørring", 55.8517, 9.4830), ("Skanderborg", 56.0343, 9.9318),
    ("Randers", 56.4607, 10.0364), ("Hammel", 56.2576, 9.8631), ("Hornslet", 56.3155, 10.3203),
]
# Shown on the map for orientation only.
TOWNS = [("Aalborg", 57.0488, 9.9217), ("Viborg", 56.4532, 9.4020), ("Skive", 56.5667, 9.0271),
         ("Herning", 56.1362, 8.9766), ("Holstebro", 56.3601, 8.6161), ("Silkeborg", 56.1697, 9.5451),
         ("Randers", 56.4607, 10.0364), ("Kolding", 55.4904, 9.4722), ("Esbjerg", 55.4760, 8.4594)]
MAX_KM = 4.5
R_UNITS = 400

gpx, land = Path(sys.argv[1]).read_text(), json.loads(Path(sys.argv[2]).read_text())
raw = [(float(a), float(b), float(e)) for a, b, e in
       re.findall(r'<trkpt lat="([\d.-]+)" lon="([\d.-]+)">\s*<ele>([\d.-]+)</ele>', gpx)]

def hav(a, b):
    p, q = math.radians(a[0]), math.radians(b[0])
    h = math.sin((q - p) / 2) ** 2 + math.cos(p) * math.cos(q) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 12742.0176 * math.asin(math.sqrt(h))

cum = [0.0]
for a, b in zip(raw, raw[1:]):
    cum.append(cum[-1] + hav(a, b))
total = cum[-1]

lat0 = sum(p[0] for p in raw) / len(raw)
lon0 = sum(p[1] for p in raw) / len(raw)
kx, ky = 111.32 * math.cos(math.radians(lat0)), 111.2
km = lambda lat, lon: ((lon - lon0) * kx, (lat0 - lat) * ky)

# Even samples along the road, then the best-fit circle (least squares on the radius).
def at(d):
    lo, hi = 0, len(cum) - 1
    while hi - lo > 1:
        m = (lo + hi) // 2
        if cum[m] <= d: lo = m
        else: hi = m
    t = (d - cum[lo]) / ((cum[hi] - cum[lo]) or 1)
    return [raw[lo][i] + t * (raw[hi][i] - raw[lo][i]) for i in range(3)]

N = 1040
samp = [at(total * i / N) for i in range(N + 1)]
P = [km(s[0], s[1]) for s in samp]
cx = cy = 0.0
for _ in range(500):
    d = [math.hypot(x - cx, y - cy) for x, y in P]
    R = sum(d) / len(d)
    cx += 2 * sum((1 - R / k) * (x - cx) for (x, y), k in zip(P, d)) / len(P)
    cy += 2 * sum((1 - R / k) * (y - cy) for (x, y), k in zip(P, d)) / len(P)
off = [abs(math.hypot(x - cx, y - cy) - R) for x, y in P]

S = R_UNITS / R
unit = lambda lat, lon: ((km(lat, lon)[0] - cx) * S, (km(lat, lon)[1] - cy) * S)

def simplify(pts, tol):
    keep = {0, len(pts) - 1}; stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        L = math.hypot(x2 - x1, y2 - y1); best, bi = tol, None
        for i in range(a + 1, b):
            x, y = pts[i]
            e = abs((x2-x1)*(y1-y) - (x1-x)*(y2-y1)) / L if L > 1e-9 else math.hypot(x-x1, y-y1)
            if e > best: best, bi = e, i
        if bi: keep.add(bi); stack += [(a, bi), (bi, b)]
    return [pts[i] for i in sorted(keep)]

X, Y = 1800, 1600
def clip(ring):
    for ax, lim, sg in ((0, -X, 1), (0, X, -1), (1, -Y, 1), (1, Y, -1)):
        out = []
        for a, b in zip(ring, ring[1:] + ring[:1]):
            ia, ib = (a[ax] - lim) * sg >= 0, (b[ax] - lim) * sg >= 0
            if ia: out.append(a)
            if ia != ib:
                t = (lim - a[ax]) / (b[ax] - a[ax])
                out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
        ring = out
        if len(ring) < 3: return []
    return ring

d = []
for f in land["features"]:
    g = f["geometry"]
    for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
        for ring in poly:
            r = clip([unit(c[1], c[0]) for c in ring[:-1]])
            if len(r) < 3: continue
            r = simplify(r + r[:1], .5)
            if len(r) > 3: d.append("M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in r) + "Z")

places = []
for name, la, lo in PLACES:
    best = min(range(N), key=lambda i: hav(samp[i], (la, lo)))
    if hav(samp[best], (la, lo)) <= MAX_KM:
        places.append([name, 0 if name == "Aarhus" else round(total * best / N, 1)])
places.sort(key=lambda p: p[1])

ele = [s[2] for s in samp]
# Full height from each low point to the next high point. Dips and bumps under 5 m are noise.
climb, low, high, rising = 0.0, raw[0][2], raw[0][2], False
for _, _, e in raw:
    if rising:
        high = max(high, e)
        if e <= high - 5: climb += high - low; low, rising = e, False
    else:
        low = min(low, e)
        if e >= low + 5: high, rising = e, True
if rising: climb += high - low

data = dict(km=round(total), radiusKm=round(R, 1),
            climb=int(round(climb, -2)), top=round(max(ele)), avgOff=round(sum(off) / len(off), 1),
            places=places, towns=[[n, *(round(v) for v in unit(a, b))] for n, a, b in TOWNS],
            pts=[[round(v, 1) for v in unit(s[0], s[1])] for s in samp],
            ele=[round(max(0, e)) for e in ele], land="".join(d))
site = Path(__file__).resolve().parent.parent / "site"
out = site / "route-data.js"
out.write_text("// Made by tools/build-route.py. Do not edit by hand.\nconst ROUTE = "
               + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
# The same route for the zoomable map: exact to about 4 metres, with a mark for every 5 km.
back = lambda x, y: [round(lon0 + x / kx, 5), round(lat0 - y / ky, 5)]
flat = [km(p[0], p[1]) for p in raw]
detail = dict(center=back(cx, cy), radiusKm=round(R, 2),
              marks=[[k, *back(*km(*at(k)[:2]))] for k in range(5, int(total), 5)],
              pts=[back(*p) for p in simplify(flat[:len(flat) // 2 + 1], .004) + simplify(flat[len(flat) // 2:], .004)[1:]])
(site / "map").mkdir(exist_ok=True)
(site / "map" / "route-line.js").write_text("// Made by tools/build-route.py. Do not edit by hand.\nconst LINE = "
                                            + json.dumps(detail, separators=(",", ":")) + ";\n")
print(len(detail["pts"]), "points in the zoomable map")
print({k: v for k, v in data.items() if k not in ("pts", "ele", "land")}, out.stat().st_size)
