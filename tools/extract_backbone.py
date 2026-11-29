"""Extract the two sugar-phosphate backbone strands from
"Professional realistic DNA Fragment 3D model" (Eclipse-studios, CC BY 4.0)
and store each one *straightened*, so the app can bend it onto any helix.

Output mesh coordinates per vertex:
  x = arc length along the strand (nm, starting at 0)
  y = offset along the radial (outward) direction
  z = offset along the binormal (tangent x radial)
Normals are stored in the same (tangent, radial, binormal) basis.
Triangles are sorted by arc length so the app can reveal a strand
progressively with a draw range.

Usage: python3 tools/extract_backbone.py fragment.glb models/backbone-fragment.glb
"""
import sys
import numpy as np
import trimesh

SRC, DST = sys.argv[1], sys.argv[2]
TARGET_RADIUS = 1.0   # nm, backbone radius in the app
THICKNESS = 0.85      # slim the beads a little relative to the helix

mesh = trimesh.load(SRC, force='scene').to_geometry()
axis = int(np.argmax(mesh.extents))
yz = [i for i in range(3) if i != axis]
# reorder to (axis, a, b) so the helix runs along x
P = mesh.vertices[:, [axis] + yz]
mesh = trimesh.Trimesh(P, mesh.faces, process=False)

# backbone beads are the large components; rung beads are small
beads = [c for c in mesh.split(only_watertight=False) if c.extents.max() > 1.2]
cent = np.array([b.vertices.mean(0) for b in beads])
theta = np.arctan2(cent[:, 2], cent[:, 1])
R = np.hypot(cent[:, 1], cent[:, 2]).mean()

# twist rate from neighbouring beads (same strand = nearest in x with small angle step)
order = np.argsort(cent[:, 0])
steps = []
for i, j in zip(order[:-1], order[1:]):
    dx = cent[j, 0] - cent[i, 0]
    dth = (theta[j] - theta[i] + np.pi) % (2 * np.pi) - np.pi
    if 0.3 < dx and abs(dth) < 0.5:
        steps.append(dth / dx)
omega = float(np.median(steps))

# split beads into two strands by helical phase
phase = (theta - omega * cent[:, 0]) % (2 * np.pi)
ref = phase[0]
d = np.abs(((phase - ref) + np.pi) % (2 * np.pi) - np.pi)
strand_of = (d > np.pi / 2).astype(int)
print(f'R={R:.3f} omega={omega:.4f} rad/unit beads={len(beads)} per strand={np.bincount(strand_of)}')

k = TARGET_RADIUS / R
speed = np.sqrt(1 + (R * omega) ** 2)  # arc length per unit x


def straighten(bead_ids):
    ph = phase[bead_ids]
    phi = np.angle(np.exp(1j * ph).mean())
    verts, norms, faces, off = [], [], [], 0
    for b in bead_ids:
        m = beads[b]
        v = m.vertices
        x = v[:, 0].copy()
        for _ in range(6):  # Newton: closest point on the centreline
            ang = phi + omega * x
            C = np.stack([x, R * np.cos(ang), R * np.sin(ang)], 1)
            dC = np.stack([np.ones_like(x), -R * omega * np.sin(ang), R * omega * np.cos(ang)], 1)
            ddC = np.stack([np.zeros_like(x), -R * omega ** 2 * np.cos(ang), -R * omega ** 2 * np.sin(ang)], 1)
            f = ((C - v) * dC).sum(1)
            fp = (dC * dC).sum(1) + ((C - v) * ddC).sum(1)
            x = x - f / fp
        ang = phi + omega * x
        C = np.stack([x, R * np.cos(ang), R * np.sin(ang)], 1)
        T = np.stack([np.ones_like(x), -R * omega * np.sin(ang), R * omega * np.cos(ang)], 1)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        N = np.stack([np.zeros_like(x), np.cos(ang), np.sin(ang)], 1)
        B = np.cross(T, N)
        D = v - C
        s = x * speed + (D * T).sum(1)
        a = (D * N).sum(1)
        bb = (D * B).sum(1)
        n = m.vertex_normals
        verts.append(np.stack([s * k, a * k * THICKNESS, bb * k * THICKNESS], 1))
        norms.append(np.stack([(n * T).sum(1), (n * N).sum(1), (n * B).sum(1)], 1))
        faces.append(m.faces + off)
        off += len(v)
    V = np.concatenate(verts); Nn = np.concatenate(norms); F = np.concatenate(faces)
    V[:, 0] -= V[:, 0].min()
    F = F[np.argsort(V[F, 0].mean(1))]
    return trimesh.Trimesh(V, F, vertex_normals=Nn, process=False)


scene = trimesh.Scene()
for s in (0, 1):
    m = straighten(np.where(strand_of == s)[0])
    print(f'strand{s + 1}: {len(m.vertices)} verts, length {m.vertices[:, 0].max():.2f} nm')
    scene.add_geometry(m, geom_name=f'strand{s + 1}', node_name=f'strand{s + 1}')
scene.export(DST)
