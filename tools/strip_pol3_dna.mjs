// Remove the DNA that comes with "DNA pol III polymerization mode" (cmenorsalvan, CC BY 4.0),
// keeping only the protein (alpha, epsilon, theta subunits and the beta clamp).
// The DNA is found as the red/blue atom sticks (O, N) plus any tan backbone parts lying
// along their common axis. Usage: node tools/strip_pol3_dna.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, getBounds } from '@gltf-transform/functions';

const [src, dst] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
const scene = doc.getRoot().listScenes()[0];

const items = [];
scene.traverse((node) => {
  const mesh = node.getMesh();
  if (!mesh) return;
  const b = getBounds(node);
  const c = b.min.map((v, k) => (v + b.max[k]) / 2);
  const mat = mesh.listPrimitives()[0].getMaterial();
  items.push({ node, c, mat: mat ? mat.getName() : '' });
});

// DNA axis from the O (red) and N (blue) atom sticks: principal component
const dnaAtoms = items.filter((it) => it.mat === 'material_2' || it.mat === 'material_3');
const mean = [0, 1, 2].map((k) => dnaAtoms.reduce((s, it) => s + it.c[k], 0) / dnaAtoms.length);
const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
dnaAtoms.forEach((it) => { const d = it.c.map((v, k) => v - mean[k]); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += d[a] * d[b]; });
let v = [0.3, 1, 0.2];
for (let i = 0; i < 100; i++) { const w = [0, 1, 2].map((a) => C[a][0] * v[0] + C[a][1] * v[1] + C[a][2] * v[2]); const n = Math.hypot(...w); v = w.map((x) => x / n); }
const distToAxis = (p) => { const d = p.map((x, k) => x - mean[k]); const t = d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; return Math.hypot(...d.map((x, k) => x - t * v[k])); };

let removed = 0;
items.forEach((it) => {
  const isAtom = it.mat === 'material_2' || it.mat === 'material_3';
  const nearAxis = distToAxis(it.c) < 13; // DNA radius is ~10 A
  if (isAtom || ((it.mat === 'material_1' || it.mat === 'light_0') && nearAxis)) { it.node.dispose(); removed++; }
});
await doc.transform(prune());
console.log(`removed ${removed} DNA parts; axis`, v.map((x) => x.toFixed(3)).join(','), 'centre', mean.map((x) => x.toFixed(1)).join(','));
console.log(JSON.stringify({ axis: v, centre: mean }));
await io.write(dst, doc);
