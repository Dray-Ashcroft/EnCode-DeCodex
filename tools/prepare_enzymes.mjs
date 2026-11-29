// Split the polymerase models into movable parts, so the app can animate them.
//   Pol III (protein only, see strip_pol3_dna.mjs): one part per subunit, found by colour
//     green = alpha (polymerase), orange = epsilon (proofreading), tan = theta, blue = beta clamp
//   Pol I (Klenow fragment, one chain): three spatial domains found by k-means on the
//     ribbon pieces (approximating the 3'->5' exonuclease, palm/fingers and thumb domains)
// Each part becomes one named node; its pieces are merged inside it.
// Usage: node tools/prepare_enzymes.mjs pol3|pol1 in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds, join, prune, quantize, simplify, weld, flatten, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const [kind, src, dst] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(src);
await doc.transform(flatten());
const scene = doc.getRoot().listScenes()[0];
const items = [];
scene.listChildren().forEach((n) => {
  if (!n.getMesh()) return;
  const b = getBounds(n);
  const prim = n.getMesh().listPrimitives()[0];
  const col = prim.getAttribute('COLOR_0');
  const e = col ? col.getElement(0, []).map((x) => (x > 1 ? x / 255 : x)) : [1, 1, 1];
  items.push({ n, c: b.min.map((v, k) => (v + b.max[k]) / 2), col: e });
});

let groups = {};
if (kind === 'pol3') {
  const cls = ([r, g, b]) => (g > 0.9 && r < 0.2 ? 'alpha' : r > 0.9 && g > 0.4 && g < 0.6 ? 'epsilon' : b > 0.85 && r < 0.5 ? 'beta' : 'theta');
  items.forEach((it) => { const k = cls(it.col); (groups[k] = groups[k] || []).push(it); });
} else {
  // k-means (k = 3) on piece centres, seeded from the extremes of the longest axis
  const pts = items.map((it) => it.c);
  const ext = [0, 1, 2].map((a) => Math.max(...pts.map((p) => p[a])) - Math.min(...pts.map((p) => p[a])));
  const ax = ext.indexOf(Math.max(...ext));
  const sorted = [...pts].sort((p, q) => p[ax] - q[ax]);
  let cent = [sorted[0], sorted[Math.floor(sorted.length / 2)], sorted[sorted.length - 1]].map((p) => [...p]);
  let lab = [];
  for (let it = 0; it < 30; it++) {
    lab = pts.map((p) => { let best = 0, bd = Infinity; cent.forEach((c, k) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); if (d < bd) { bd = d; best = k; } }); return best; });
    cent = cent.map((c, k) => { const m = pts.filter((_, i) => lab[i] === k); return m.length ? [0, 1, 2].map((a) => m.reduce((s, p) => s + p[a], 0) / m.length) : c; });
  }
  const names = ['domain_a', 'domain_b', 'domain_c'];
  items.forEach((it, i) => { const k = names[lab[i]]; (groups[k] = groups[k] || []).push(it); });
}

for (const [name, list] of Object.entries(groups)) {
  const g = doc.createNode(name);
  scene.addChild(g);
  list.forEach((it) => { scene.removeChild(it.n); it.n.setName(''); g.addChild(it.n); });
  console.log(name, list.length, 'pieces');
}
await MeshoptSimplifier.ready;
await doc.transform(
  dedup(), join({ keepNamed: true }), weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.4, error: 0.003 }),
  prune(), quantize(),
);
scene.listChildren().forEach((n) => console.log('node', n.getName(), n.listChildren().length, 'mesh children'));
await io.write(dst, doc);
