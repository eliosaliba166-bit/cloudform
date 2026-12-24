"""Synthetic controls for the independent STL audit."""

import struct
import unittest

from verify_stl import audit, cross, subtract


def tetra(offset=(0, 0, 0), scale=1):
    points = [tuple(offset[i] + scale * p[i] for i in range(3))
              for p in ((0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1))]
    faces = [(0, 2, 1), (0, 1, 3), (0, 3, 2), (1, 2, 3)]
    return [tuple(points[i] for i in (face if scale > 0 else face[::-1]))
            for face in faces]


def binary(faces):
    import math

    result = bytearray(80) + struct.pack("<I", len(faces))
    for a, b, c in faces:
        normal = cross(subtract(b, a), subtract(c, a))
        length = math.hypot(*normal)
        normal = tuple(v / length for v in normal) if length else (0, 0, 0)
        result.extend(struct.pack("<12fH", *normal, *a, *b, *c, 0))
    return result


class AuditTests(unittest.TestCase):
    def test_closed_tetrahedron(self):
        result = audit(binary(tetra()))
        self.assertEqual(result["closedEdges"], 6)
        self.assertAlmostEqual(result["volumeMm3"], 1 / 6)

    def test_truncated(self):
        with self.assertRaisesRegex(ValueError, "length"):
            audit(binary(tetra())[:-1])

    def test_open_and_reversed_face(self):
        faces = tetra()
        for bad in (faces[:-1], [faces[0][::-1], *faces[1:]]):
            with self.assertRaisesRegex(ValueError, "edge"):
                audit(binary(bad))

    def test_separate_shells(self):
        with self.assertRaisesRegex(ValueError, "Disconnected"):
            audit(binary(tetra() + tetra((3, 3, 3))))

    def test_shells_touching_at_one_vertex(self):
        with self.assertRaisesRegex(ValueError, "Pinched"):
            audit(binary(tetra() + tetra(scale=-1)))

    def test_wrong_normal_and_degenerate_face(self):
        data = binary(tetra())
        struct.pack_into("<3f", data, 84, 0, 0, 1)
        with self.assertRaisesRegex(ValueError, "normal"):
            audit(data)
        with self.assertRaisesRegex(ValueError, "Degenerate"):
            audit(binary([((0, 0, 0),) * 3]))


if __name__ == "__main__":
    unittest.main()
