"""Audit a binary STL without third-party packages. Run with --help for usage."""

import argparse
import json
import math
import struct
from collections import defaultdict
from pathlib import Path


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def subtract(a, b):
    return tuple(x - y for x, y in zip(a, b))


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def component_size(graph, start):
    seen, pending = {start}, [start]
    while pending:
        for neighbor in graph[pending.pop()]:
            if neighbor not in seen:
                seen.add(neighbor)
                pending.append(neighbor)
    return len(seen)


def audit(data):
    if len(data) < 84:
        raise ValueError("Truncated STL header")
    count = struct.unpack_from("<I", data, 80)[0]
    if not 0 < count <= 250_000 or len(data) != 84 + count * 50:
        raise ValueError("Invalid binary STL length or triangle count")

    edges = defaultdict(list)
    links = defaultdict(list)
    adjacency = defaultdict(set)
    volume6 = 0.0
    for index in range(count):
        record = struct.unpack_from("<12fH", data, 84 + 50 * index)
        if not all(math.isfinite(v) for v in record[:12]) or record[12] != 0:
            raise ValueError(f"Invalid values in triangle {index}")
        normal = record[:3]
        a, b, c = record[3:6], record[6:9], record[9:12]
        face_normal = cross(subtract(b, a), subtract(c, a))
        if math.hypot(*face_normal) < 1e-12:
            raise ValueError(f"Degenerate triangle {index}")
        if abs(math.hypot(*normal) - 1) > 1e-4 or dot(normal, face_normal) <= 0:
            raise ValueError(f"Invalid normal in triangle {index}")
        volume6 += dot(a, cross(b, c))
        for vertex, first, second in ((a, b, c), (b, c, a), (c, a, b)):
            edge = tuple(sorted((vertex, first)))
            edges[edge].append(1 if vertex < first else -1)
            adjacency[vertex].add(first)
            adjacency[first].add(vertex)
            links[vertex].append((first, second))

    if any(len(directions) != 2 or sum(directions) != 0 for directions in edges.values()):
        raise ValueError("Open or inconsistently oriented edge")
    if component_size(adjacency, next(iter(adjacency))) != len(adjacency):
        raise ValueError("Disconnected surface")

    # Edge checks alone miss two shells that touch at one vertex.
    for pairs in links.values():
        ring = defaultdict(list)
        for first, second in pairs:
            ring[first].append(second)
            ring[second].append(first)
        if any(len(neighbors) != 2 for neighbors in ring.values()):
            raise ValueError("Non-manifold vertex")
        if component_size(ring, next(iter(ring))) != len(ring):
            raise ValueError("Pinched vertex")
    if volume6 <= 0:
        raise ValueError("Surface must have positive signed volume")
    bounds = [(min(v[axis] for v in adjacency), max(v[axis] for v in adjacency))
              for axis in range(3)]
    return {"status": "pass", "triangles": count, "vertices": len(adjacency),
            "closedEdges": len(edges), "boundsMm": bounds, "volumeMm3": volume6 / 6}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stl", type=Path, help="Binary STL file in millimetres")
    args = parser.parse_args()
    try:
        result = audit(args.stl.read_bytes())
    except (OSError, ValueError, struct.error) as error:
        raise SystemExit(f"STL audit failed: {error}") from error
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
