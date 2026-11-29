"""Prepare the four base molecules (and a derived uracil) for the Builder.

For each molecule this script:
  1. finds every atom (element + centre) and the bond graph,
  2. names the Watson-Crick atoms by chemistry rules (e.g. adenine N6, N1),
  3. lays the molecule flat in a canonical frame:
       z = ring-plane normal, +x = Watson-Crick edge (faces the partner),
       purines: C6 side at +y, pyrimidines: C4 side at -y, so partners line up,
  4. scales it to real size (ring bond 0.138 nm) and colours vertices by element
     (carbon tinted by base),
  5. removes the hydrogen on the glycosidic nitrogen (N9 / N1), where the sugar binds.
Uracil is made from thymine by replacing its methyl group with a hydrogen.

Outputs models/base-<name>.glb (one mesh, vertex colours, nm) and models/bases.json
(atom positions used to draw the real hydrogen bonds).

Usage: python3 tools/prepare_bases.py <dir with adenine/thymine/guanine/cytosine.glb> models/
"""
import json
import sys
import numpy as np
import networkx as nx
import trimesh

SRC, OUT = sys.argv[1], sys.argv[2]
RING_BOND_NM = 0.138
EDU = {'k3050f8': 'N', 'k909090': 'C', 'kffffff': 'H', 'kff0d0d': 'O'}
NARA = {'azot': 'N', 'karbon': 'C', 'hidrojen': 'H', 'oksijen': 'O'}
COL = {'N': (0.31, 0.42, 1.0), 'O': (1.0, 0.23, 0.23), 'H': (0.95, 0.96, 0.98), 'bond': (0.80, 0.84, 0.88)}
TINT = {'A': 0x22c55e, 'T': 0xef4444, 'G': 0xf59e0b, 'C': 0x3b82f6, 'U': 0xf472b6}


def hex3(h):
    return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255


def load(path):
    """Return (vertices, normals, faces, vertex element labels, atoms)."""
    sc = trimesh.load(path, force='scene')
    V, Nn, F, L, atoms, off = [], [], [], [], [], 0
    for node in sc.graph.nodes_geometry:
        T, gname = sc.graph[node]
        g = sc.geometry[gname].copy()
        g.apply_transform(T)
        mat = getattr(getattr(g.visual, 'material', None), 'name', '') or ''
        name = node.lower()
        if 'atomu' in name:  # NaraXR naming: <element>_Atomu_[..._Bag_]...
            el = NARA[name.split('_')[0]]
            label = 'bond' if mat.startswith('09') else el
            if '_bag' not in name:
                atoms.append([el, g.bounds.mean(0), g.extents.max() / 2])
        else:  # Edumol: one mesh per element colour, atoms + half bonds
            el = EDU[mat]
            label = el
            w = g.copy()
            w.merge_vertices(merge_tex=True, merge_norm=True, digits_vertex=4)
            for c in w.split(only_watertight=False):
                e = np.sort(c.extents)
                if e[0] / e[2] > 0.85 and e[2] > (0.45 if el == 'H' else 0.65):
                    atoms.append([el, c.bounds.mean(0), e[2] / 2])
        V.append(g.vertices); Nn.append(g.vertex_normals); F.append(g.faces + off)
        L += [label] * len(g.vertices); off += len(g.vertices)
    # drop duplicate detections (bond caps that look like small spheres)
    uniq = []
    for a in sorted(atoms, key=lambda a: -a[2]):
        if all(np.linalg.norm(a[1] - b[1]) > max(a[2], b[2]) for b in uniq):
            uniq.append(a)
    return np.concatenate(V), np.concatenate(Nn), np.concatenate(F), np.array(L), uniq


def graph(atoms):
    P = np.array([a[1] for a in atoms])
    heavy = [i for i, a in enumerate(atoms) if a[0] != 'H']
    D = np.linalg.norm(P[:, None] - P[None], axis=2)
    nn = [np.sort(D[i, heavy])[1] for i in heavy]
    d0 = float(np.median(nn))
    G = nx.Graph()
    for i, a in enumerate(atoms):
        G.add_node(i, el=a[0])
    for i in heavy:
        for j in heavy:
            if i < j and D[i, j] < 1.3 * d0:
                G.add_edge(i, j)
    for i, a in enumerate(atoms):
        if a[0] == 'H':
            j = min(heavy, key=lambda k: D[i, k])
            G.add_edge(i, j)
    return G, d0


def el(G, i): return G.nodes[i]['el']
def nb(G, i, e=None): return [j for j in G[i] if e is None or el(G, j) == e]
def nH(G, i): return len(nb(G, i, 'H'))


def name_atoms(G, base):
    """Return dict of named atoms (indices) for the Watson-Crick edge."""
    ring5 = [c for c in nx.cycle_basis(G) if len(c) == 5]
    n = {}
    if base == 'A':
        n['N6'] = next(i for i in G if el(G, i) == 'N' and nH(G, i) == 2)
        n['C6'] = nb(G, n['N6'], 'C')[0]
        n['N1'] = next(j for j in nb(G, n['C6'], 'N') if j != n['N6'])
        n['N9'] = next(i for c in ring5 for i in c if el(G, i) == 'N' and nH(G, i) == 1)
        n['key'] = n['N6']
    elif base == 'G':
        n['O6'] = next(i for i in G if el(G, i) == 'O')
        n['C6'] = nb(G, n['O6'], 'C')[0]
        n['N1'] = next(j for j in nb(G, n['C6'], 'N'))
        n['C2'] = next(j for j in nb(G, n['N1'], 'C') if j != n['C6'])
        n['N2'] = next(j for j in nb(G, n['C2'], 'N') if nH(G, j) == 2)
        n['N9'] = next(i for c in ring5 for i in c if el(G, i) == 'N' and nH(G, i) == 1)
        n['key'] = n['O6']
    elif base in ('T', 'U'):
        n['O4'], n['O2'] = None, None
        n['C5'] = next(i for i in G if el(G, i) == 'C' and any(nH(G, j) == 3 for j in nb(G, i, 'C'))) \
            if base == 'T' else None
        carbonyl = [i for i in G if el(G, i) == 'C' and nb(G, i, 'O')]
        n['N3'] = next(i for i in G if el(G, i) == 'N' and all(c in G[i] for c in carbonyl))
        # C4 is the carbonyl carbon next to C5 (the methyl-bearing carbon)
        n['C4'] = next(c for c in carbonyl if (n['C5'] in G[c] if n['C5'] is not None else True))
        n['C2'] = next(c for c in carbonyl if c != n['C4'])
        n['O4'] = nb(G, n['C4'], 'O')[0]
        n['O2'] = nb(G, n['C2'], 'O')[0]
        n['N1'] = next(j for j in nb(G, n['C2'], 'N') if j != n['N3'])
        n['key'] = n['O4']
    elif base == 'C':
        n['N4'] = next(i for i in G if el(G, i) == 'N' and nH(G, i) == 2)
        n['C4'] = nb(G, n['N4'], 'C')[0]
        n['N3'] = next(j for j in nb(G, n['C4'], 'N') if j != n['N4'])
        n['C2'] = next(j for j in nb(G, n['N3'], 'C') if j != n['C4'])
        n['O2'] = nb(G, n['C2'], 'O')[0]
        n['N1'] = next(j for j in nb(G, n['C2'], 'N') if j != n['N3'])
        n['key'] = n['N4']
    return n


WC = {  # (atom, role) along the Watson-Crick edge
    'A': [('N6', 'donor'), ('N1', 'acceptor')],
    'G': [('O6', 'acceptor'), ('N1', 'donor'), ('N2', 'donor')],
    'T': [('O4', 'acceptor'), ('N3', 'donor')],
    'U': [('O4', 'acceptor'), ('N3', 'donor')],
    'C': [('N4', 'donor'), ('N3', 'acceptor'), ('O2', 'acceptor')],
}
GLYCO = {'A': 'N9', 'G': 'N9', 'T': 'N1', 'U': 'N1', 'C': 'N1'}


def capsule_faces(V, F, a, b, r):
    """Faces whose centroid lies within distance r of segment a-b."""
    c = V[F].mean(1)
    ab = b - a
    t = np.clip(((c - a) @ ab) / (ab @ ab), 0, 1)
    d = np.linalg.norm(c - (a + t[:, None] * ab), axis=1)
    return d < r


def process(base, path):
    V, Nn, F, L, atoms = load(path)
    G, d0 = graph(atoms)
    P = np.array([a[1] for a in atoms])
    R = np.array([a[2] for a in atoms])
    names = name_atoms(G, base if base != 'U' else 'T')
    keep = np.ones(len(F), bool)

    if base == 'U':  # replace the methyl group of thymine with a hydrogen
        cm = next(j for j in nb(G, names['C5'], 'C') if nH(G, j) == 3)
        for h in nb(G, cm, 'H'):
            keep &= ~capsule_faces(V, F, P[cm], P[h], R[h] * 1.1)
        keep &= ~capsule_faces(V, F, (P[cm] + P[names['C5']]) / 2, P[cm], R[cm] * 1.1)
        # copy the C6-H6 hydrogen (outer half bond + sphere) onto C5, pointing at the old methyl
        c6 = next(j for j in nb(G, names['C5'], 'C') if j != cm and j != names['C4'])
        h6 = nb(G, c6, 'H')[0]
        src = capsule_faces(V, F, (P[c6] + P[h6]) / 2, P[h6], R[h6] * 1.1)
        u0 = (P[h6] - P[c6]) / np.linalg.norm(P[h6] - P[c6])
        u1 = (P[cm] - P[names['C5']]) / np.linalg.norm(P[cm] - P[names['C5']])
        rot = trimesh.geometry.align_vectors(u0, u1)[:3, :3]
        idx = np.unique(F[src])
        remap = {o: len(V) + k for k, o in enumerate(idx)}
        newV = (V[idx] - P[c6]) @ rot.T + P[names['C5']]
        newN = Nn[idx] @ rot.T
        V = np.concatenate([V, newV]); Nn = np.concatenate([Nn, newN]); L = np.concatenate([L, L[idx]])
        F = np.concatenate([F, np.vectorize(remap.get)(F[src])])
        keep = np.concatenate([keep, np.ones(src.sum(), bool)])
        # move the methyl carbon record to the new hydrogen for later steps
        atoms[cm] = ['H', P[names['C5']] + u1 * np.linalg.norm(P[h6] - P[c6]), R[h6]]
        P[cm] = atoms[cm][1]

    # remove the hydrogen where the sugar attaches
    gN = names[GLYCO[base]]
    gH = nb(G, gN, 'H')[0]
    keep &= ~capsule_faces(V, F, (P[gN] + P[gH]) / 2, P[gH], R[gH] * 1.1)
    F = F[keep]

    # canonical frame
    heavy = np.array([i for i, a in enumerate(atoms) if a[0] != 'H'])
    c = P[heavy].mean(0)
    _, _, vt = np.linalg.svd(P[heavy] - c)
    z = vt[2]
    wc_idx = [names[a] for a, _ in WC[base]]
    wc = P[wc_idx].mean(0)
    # edge direction through the Watson-Crick atoms; +x is its in-plane normal, away from the ring centre
    e = np.linalg.svd(P[wc_idx] - wc)[2][0]
    e -= z * (e @ z); e /= np.linalg.norm(e)
    x = np.cross(e, z)
    if (wc - c) @ x < 0:
        x = -x
    y = np.cross(z, x)
    key_y = (P[names['key']] - c) @ y
    want_positive = base in ('A', 'G')
    if (key_y > 0) != want_positive:
        y, z = -y, -z
    M = np.stack([x, y, z])
    s = RING_BOND_NM / d0
    to_local = lambda p: ((p - wc) @ M.T) * s
    Vl = to_local(V)
    Nl = Nn @ M.T

    colors = np.array([COL[l] if l in COL else (0.54, 0.58, 0.65) for l in L], float)
    tint = 0.3 * np.array([0.54, 0.58, 0.65]) + 0.7 * hex3(TINT[base])
    colors[L == 'C'] = tint

    used = np.unique(F)
    remap = -np.ones(len(Vl), int); remap[used] = np.arange(len(used))
    mesh = trimesh.Trimesh(Vl[used], remap[F], vertex_normals=Nl[used], process=False,
                           vertex_colors=np.c_[(colors[used] * 255).astype(np.uint8), np.full(len(used), 255, np.uint8)])

    meta = {'wc': [], 'glyco': to_local(P[gN]).round(4).tolist(),
            'xmin': float(Vl[used][:, 0].min()), 'xmax': float(Vl[used][:, 0].max())}
    for a, role in WC[base]:
        i = names[a]
        item = {'atom': a, 'el': atoms[i][0], 'role': role, 'pos': to_local(P[i]).round(4).tolist()}
        if role == 'donor':
            # the hydrogen that points along the Watson-Crick edge (largest x)
            hs = nb(G, i, 'H')
            h = max(hs, key=lambda k: to_local(P[k])[0])
            item['h'] = to_local(P[h]).round(4).tolist()
        meta['wc'].append(item)
    return mesh, meta


FILES = {'A': 'adenine', 'T': 'thymine', 'G': 'guanine', 'C': 'cytosine', 'U': 'thymine'}
NAMES = {'A': 'adenine', 'T': 'thymine', 'G': 'guanine', 'C': 'cytosine', 'U': 'uracil'}
allmeta = {}
for b in 'ATGCU':
    mesh, meta = process(b, f'{SRC}/{FILES[b]}.glb')
    mesh.export(f'{OUT}/base-{NAMES[b]}.glb')
    allmeta[b] = meta
    print(b, len(mesh.vertices), 'verts', [(w['atom'], w['role'], w['pos']) for w in meta['wc']])
json.dump(allmeta, open(f'{OUT}/bases.json', 'w'), indent=1)
