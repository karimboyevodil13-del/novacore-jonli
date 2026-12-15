#!/usr/bin/env python3
"""Toshkent yo'l grafini OpenStreetMap'dan tayyorlaydi (Issue #2).

Natija: web/data/roads-tashkent.demo.json — DEMO simulyatori uchun ixcham graf.
Ma'lumot: (c) OpenStreetMap contributors, ODbL 1.0.

Ishlatish:
    python tools/build-road-graph.py                 # Overpass'dan yuklab oladi
    python tools/build-road-graph.py --input raw.json  # oldindan yuklangan Overpass JSON
Faqat standart kutubxona kerak.
"""
import argparse, json, math, sys, urllib.parse, urllib.request
from collections import defaultdict, deque

BBOX = (41.19, 69.13, 41.42, 69.43)  # janub, g'arb, shimol, sharq (KAD atrofi)
CLASSES = {
    "motorway": 1, "trunk": 1, "motorway_link": 1, "trunk_link": 1,
    "primary": 2, "primary_link": 2,
    "secondary": 3, "secondary_link": 3,
    "tertiary": 4, "tertiary_link": 4,
    "unclassified": 5, "residential": 5,
}
ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]


def fetch(classes):
    s, w, n, e = BBOX
    rx = "|".join(sorted(classes))
    q = f'[out:json][timeout:180];way["highway"~"^({rx})$"]({s},{w},{n},{e});(._;>;);out body qt;'
    last = None
    for url in ENDPOINTS:
        try:
            data = urllib.parse.urlencode({"data": q}).encode()
            req = urllib.request.Request(url, data=data, headers={"User-Agent": "novacore-jonli-demo/1.0"})
            with urllib.request.urlopen(req, timeout=240) as r:
                return json.load(r)
        except Exception as ex:  # keyingi serverga o'tamiz
            last = ex
            print(f"[warn] {url}: {ex}", file=sys.stderr)
    raise SystemExit(f"Overpass ishlamadi: {last}")


def hav(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def build(raw, with_residential):
    allowed = {k: v for k, v in CLASSES.items() if with_residential or k != "residential"}
    pts, ways = {}, []
    for el in raw["elements"]:
        if el["type"] == "node":
            pts[el["id"]] = (el["lat"], el["lon"])
        elif el["type"] == "way":
            t = el.get("tags", {})
            hw = t.get("highway")
            if hw not in allowed:
                continue
            ow = t.get("oneway") in ("yes", "1", "true") or hw in ("motorway", "motorway_link") or t.get("junction") == "roundabout"
            rev = t.get("oneway") == "-1"
            nd = el["nodes"][::-1] if rev else el["nodes"]
            ways.append((nd, allowed[hw], ow or rev))

    use = defaultdict(int)
    for nd, _, _ in ways:
        for i, n in enumerate(nd):
            use[n] += 2 if i in (0, len(nd) - 1) else 1

    idx, nodes, edges = {}, [], []

    def nid(n):
        if n not in idx:
            idx[n] = len(nodes)
            p = pts[n]
            nodes.append([round(p[0], 5), round(p[1], 5)])
        return idx[n]

    for nd, cls, ow in ways:
        nd = [n for n in nd if n in pts]
        if len(nd) < 2:
            continue
        start, geom = nd[0], [pts[nd[0]]]
        for n in nd[1:]:
            geom.append(pts[n])
            if use[n] >= 2 or n == nd[-1]:
                length = sum(hav(geom[i], geom[i + 1]) for i in range(len(geom) - 1))
                if length > 1:
                    mid = [c for p in geom[1:-1] for c in (round(p[0], 5), round(p[1], 5))]
                    edges.append([nid(start), nid(n), cls, 1 if ow else 0, round(length), mid])
                start, geom = n, [pts[n]]
    return nodes, edges


def largest_component(nodes, edges):
    adj = defaultdict(list)
    for e in edges:
        adj[e[0]].append(e[1]); adj[e[1]].append(e[0])
    seen, best = set(), set()
    for s in range(len(nodes)):
        if s in seen or s not in adj:
            continue
        comp, q = {s}, deque([s])
        seen.add(s)
        while q:
            u = q.popleft()
            for v in adj[u]:
                if v not in seen:
                    seen.add(v); comp.add(v); q.append(v)
        if len(comp) > len(best):
            best = comp
    remap, out_nodes = {}, []
    for i in sorted(best):
        remap[i] = len(out_nodes); out_nodes.append(nodes[i])
    out_edges = [[remap[e[0]], remap[e[1]]] + e[2:] for e in edges if e[0] in best and e[1] in best]
    return out_nodes, out_edges


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", help="Overpass JSON fayli")
    ap.add_argument("--out", default="web/data/roads-tashkent.demo.json")
    ap.add_argument("--residential", action="store_true", help="mahalla ko'chalarini ham qo'shish (fayl ancha katta)")
    a = ap.parse_args()
    with_res = a.residential
    raw = json.load(open(a.input)) if a.input else fetch([k for k in CLASSES if with_res or k != "residential"])
    nodes, edges = largest_component(*build(raw, with_res))
    out = {
        "schema": "novacore-road-graph/1",
        "attribution": "(c) OpenStreetMap contributors, ODbL 1.0",
        "bbox": BBOX,
        "note": "DEMO simulyatori uchun soddalashtirilgan yo'l grafi. edge = [from, to, class 1-5, oneway, metr, [oraliq lat,lon,...]]",
        "nodes": nodes,
        "edges": edges,
    }
    with open(a.out, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    size = len(open(a.out, "rb").read())
    print(f"nodes={len(nodes)} edges={len(edges)} bytes={size}")
    if size > 8_000_000:
        print("[warn] fayl 8 MB dan katta — --residential'siz ishga tushiring", file=sys.stderr)


if __name__ == "__main__":
    main()
