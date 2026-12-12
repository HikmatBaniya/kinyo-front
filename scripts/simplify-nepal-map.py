"""Turn the downloaded Nepal GeoJSON into one small SVG-ready JSON for the dashboard.
Projects lon/lat to a flat map (x scaled by cos of Nepal's mid latitude), simplifies each ring
with Douglas-Peucker, drops tiny islands and rounds to 1 decimal."""
import json, math, sys

src_states, src_districts, out = sys.argv[1:4]
TOL = float(sys.argv[4]) if len(sys.argv) > 4 else 0.9
W = 1000.0
NAMES = {"1": "Koshi", "2": "Madhesh", "3": "Bagmati", "4": "Gandaki", "5": "Lumbini", "6": "Karnali", "7": "Sudurpashchim"}

states = json.load(open(src_states, encoding="utf-8"))["features"]
districts = json.load(open(src_districts, encoding="utf-8"))["features"]

def rings(f):
    g = f["geometry"]
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    for poly in polys:
        for ring in poly:
            yield ring

pts = [p for f in districts for r in rings(f) for p in r]
lon0, lon1 = min(p[0] for p in pts), max(p[0] for p in pts)
lat0, lat1 = min(p[1] for p in pts), max(p[1] for p in pts)
k = math.cos(math.radians((lat0 + lat1) / 2))
sx = W / ((lon1 - lon0) * k)
H = (lat1 - lat0) * sx
proj = lambda p: ((p[0] - lon0) * k * sx, (lat1 - p[1]) * sx)

def dp(points, tol):
    if len(points) < 3:
        return points
    keep = [False] * len(points); keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = points[a], points[b]
        dx, dy = x2 - x1, y2 - y1
        n = math.hypot(dx, dy) or 1e-9
        best, idx = -1, None
        for i in range(a + 1, b):
            x, y = points[i]
            d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / n
            if d > best:
                best, idx = d, i
        if best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, kk in zip(points, keep) if kk]

def dp_ring(ring, tol):
    """A closed ring starts and ends on the same point; simplify it as two open halves."""
    r = ring[:-1] if ring[0] == ring[-1] else ring
    if len(r) < 4:
        return ring
    far = max(range(len(r)), key=lambda i: (r[i][0] - r[0][0]) ** 2 + (r[i][1] - r[0][1]) ** 2)
    a = dp(r[: far + 1], tol)
    b = dp(r[far:] + [r[0]], tol)
    return a[:-1] + b


def area(r):
    return abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))) / 2

def path(f):
    parts, best, cen = [], 0, (0, 0)
    for ring in rings(f):
        r = dp_ring([proj(p) for p in ring], TOL)
        a = area(r)
        if len(r) < 4 or a < 2:
            continue
        if a > best:  # label at the centre of the biggest ring
            best, cen = a, (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))
        parts.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in r[:-1]) + "Z")
    return "".join(parts), [round(cen[0], 1), round(cen[1], 1)]

out_data = {
    "viewBox": f"0 0 {W:.0f} {H:.0f}",
    "credit": "Boundaries: geoJSON-Nepal by Saugat Acharya (MIT licence), simplified.",
    "provinces": [], "districts": [],
}
for f in sorted(states, key=lambda f: f["properties"]["ADM1_EN"]):
    code = f["properties"]["ADM1_EN"]
    d, c = path(f)
    out_data["provinces"].append({"code": code, "name": NAMES[code], "d": d, "c": c})
for f in sorted(districts, key=lambda f: f["properties"]["DIST_EN"]):
    p = f["properties"]
    d, c = path(f)
    out_data["districts"].append({"name": p["DIST_EN"], "province": p["ADM1_EN"], "d": d, "c": c})

json.dump(out_data, open(out, "w", encoding="utf-8"), separators=(",", ":"))
print("districts", len(out_data["districts"]), "provinces", len(out_data["provinces"]), "viewBox", out_data["viewBox"])
