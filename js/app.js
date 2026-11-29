/* EnCode DeCodex · Interactive 3D DNA Simulator
   Three.js scene with four views of DNA:
   - Normal view: base-pair model built in code from the sequence (B-DNA geometry)
   - Builder view: attach real base molecules (GLB) pair by pair
   Model credits and licences are listed in the Models tab and README. */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const V3 = THREE.Vector3;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

/* ------------------------------------------------------------
   CONFIGURATION (1 scene unit = 1 nm)
------------------------------------------------------------ */
const RISE = 0.338;                       // nm per base pair
const BP_PER_TURN = 10.5;
const TWIST = (2 * Math.PI) / BP_PER_TURN; // 34.3 degrees
const R_P = 1.0;                           // backbone (phosphate) radius: 2 nm diameter
const R_S = 0.86;                          // sugar radius
const PHI = THREE.MathUtils.degToRad(150); // angular gap across the minor groove
const RUNG = 2 * R_S * Math.sin(PHI / 2);  // sugar to sugar distance
const GAP = 0.3;                           // hydrogen-bond gap between paired bases
const HALF = RUNG / 2 - GAP / 2;           // distance from sugar to base tip
const RING_R = 0.16;                       // ring circumradius
const TX_SPEED = 2.0;                      // base pairs per second
const BUBBLE = 2.4;                        // half-width of the transcription bubble (bp)
const MRNA_X = 2.9;                        // x of the released mRNA strand

const HEX = {
  A: 0x22c55e, T: 0xef4444, G: 0xf59e0b, C: 0x3b82f6, U: 0xf472b6,
  coding: 0x8fa7ff, template: 0x5eead4, mrna: 0xc084fc, newdna: 0xf1f5f9, hb: 0xf1f5f9, dims: 0xfde68a,
};
const CSSC = (h) => '#' + h.toString(16).padStart(6, '0');
const NAME = { A: 'Adenine', T: 'Thymine', G: 'Guanine', C: 'Cytosine', U: 'Uracil' };
const COMP = { A: 'T', T: 'A', G: 'C', C: 'G' };
const isPurine = (b) => b === 'A' || b === 'G';
const hBonds = (b) => (b === 'G' || b === 'C' ? 3 : 2);
const toRNA = (s) => s.replace(/T/g, 'U');

/* Standard genetic code */
const AA1 = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
const AA3 = { F: 'Phe', L: 'Leu', S: 'Ser', Y: 'Tyr', '*': 'Stop', C: 'Cys', W: 'Trp', P: 'Pro', H: 'His', Q: 'Gln',
  R: 'Arg', I: 'Ile', M: 'Met', T: 'Thr', N: 'Asn', K: 'Lys', V: 'Val', A: 'Ala', D: 'Asp', E: 'Glu', G: 'Gly' };
const codonAA = (c) => { const o = 'UCAG'; return AA1[16 * o.indexOf(c[0]) + 4 * o.indexOf(c[1]) + o.indexOf(c[2])]; };

const DEFAULT_SEQ = 'ATGGCTAGCAAGTTCGACTGA';

/* ------------------------------------------------------------
   STATE
------------------------------------------------------------ */
const S = {
  model: 'normal', seq: DEFAULT_SEQ,
  rotate: false, labels: false, hbonds: true, dims: false, key: false,
  sel: -1, tx: null, tl: null, rep: null, focus: -1, dimBases: false, mode: 'helix', strand: 'both',
  orig: DEFAULT_SEQ, lastMut: null, lesson: -1,
};

/* ------------------------------------------------------------
   RENDERER, SCENE, CAMERA
------------------------------------------------------------ */
const host = $('#canvas-host');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
host.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = 'label-layer';
host.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(4, 6, 5); scene.add(key);
const fill = new THREE.DirectionalLight(0x9db4ff, 0.6); fill.position.set(-5, -2, -4); scene.add(fill);
scene.add(new THREE.AmbientLight(0xffffff, 0.15));

const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 300);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.autoRotateSpeed = 1.5;
controls.minDistance = 1.5;
controls.maxDistance = 45;

/* Rim light from behind: gives atoms and rings the soft edge glow of molecular renders */
const rim = new THREE.DirectionalLight(0xbcd0ff, 0.9); rim.position.set(-2, 3, -7); scene.add(rim);
{
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(256, 230, 20, 256, 256, 360);
  g.addColorStop(0, '#111a33'); g.addColorStop(0.55, '#0a1022'); g.addColorStop(1, '#05080f');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const bg = new THREE.CanvasTexture(c); bg.colorSpace = THREE.SRGBColorSpace;
  scene.background = bg;
}

const ro = new ResizeObserver(() => {
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
});
ro.observe(host);

const roots = { normal: new THREE.Group(), builder: new THREE.Group() };
scene.add(roots.normal, roots.builder);
roots.builder.visible = false;

/* ------------------------------------------------------------
   SHARED GEOMETRY AND MATERIALS
------------------------------------------------------------ */
/* Procedural surface: tileable noise turned into a normal map and a roughness
   map, giving every part a fine, slightly bumpy molecular-surface finish */
function surfaceMaps(size = 256) {
  const rnd = (() => { let a = 1234567; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const H = new Float32Array(size * size);
  [[8, 0.5], [16, 0.3], [32, 0.2]].forEach(([g, w]) => {
    const grid = Array.from({ length: g * g }, rnd);
    const at = (i, j) => grid[((j + g) % g) * g + ((i + g) % g)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = (x / size) * g, fy = (y / size) * g, i = Math.floor(fx), j = Math.floor(fy);
      const tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = at(i, j) * (1 - sx) * (1 - sy) + at(i + 1, j) * sx * (1 - sy) + at(i, j + 1) * (1 - sx) * sy + at(i + 1, j + 1) * sx * sy;
      H[y * size + x] += v * w;
    }
  });
  const mk = (fn) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d'), img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) fn(img.data, (y * size + x) * 4, x, y);
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  };
  const h = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  const normal = mk((d, o, x, y) => {
    const dx = (h(x + 1, y) - h(x - 1, y)) * 6, dy = (h(x, y + 1) - h(x, y - 1)) * 6;
    const l = Math.hypot(dx, dy, 1);
    d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (-dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255;
  });
  const rough = mk((d, o, x, y) => { const v = 120 + h(x, y) * 90; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255; });
  return { normal, rough };
}
const SURF = surfaceMaps();
const SURF_KIND = {};
function surface(kind) {
  if (!SURF_KIND[kind]) {
    const rep = kind === 'tube' ? [70, 2] : [7, 7];
    const n = SURF.normal.clone(), r = SURF.rough.clone();
    [n, r].forEach((t) => { t.repeat.set(...rep); t.needsUpdate = true; });
    SURF_KIND[kind] = { normalMap: n, roughnessMap: r };
  }
  return SURF_KIND[kind];
}
const pmat = (color, o = {}) => {
  const { surf = 'small', ...rest } = o;
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.42, metalness: 0.04, clearcoat: 0.35, clearcoatRoughness: 0.4,
    sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff),
    ...(surf ? { ...surface(surf), normalScale: new THREE.Vector2(0.55, 0.55) } : {}),
    ...rest,
  });
};

function ringPts(cx, cy, r, n, rot) {
  const p = [];
  for (let k = 0; k < n; k++) {
    const a = rot + (k * 2 * Math.PI) / n;
    p.push(new THREE.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a)));
  }
  return p;
}
const EXT = { depth: 0.07, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 2 };

/* Pyrimidine: one hexagon, tip at HALF */
const PYR_START = HALF - 2 * RING_R;
const pyrGeo = new THREE.ExtrudeGeometry([new THREE.Shape(ringPts(HALF - RING_R, 0, RING_R, 6, 0))], EXT);
pyrGeo.translate(0, 0, -0.035);

/* Purine: hexagon fused to a pentagon (imidazole) on the sugar side */
const hexCx = HALF - RING_R * Math.cos(Math.PI / 6);
const edgeX = hexCx - RING_R * Math.cos(Math.PI / 6);
const pentR = 0.8507 * RING_R, pentA = 0.6882 * RING_R;
const pentPts = [36, 108, 180, 252, 324].map((d) => {
  const a = THREE.MathUtils.degToRad(d);
  return new THREE.Vector2(edgeX - pentA + pentR * Math.cos(a), pentR * Math.sin(a));
});
const PUR_START = edgeX - pentA - pentR;
const purGeo = new THREE.ExtrudeGeometry([
  new THREE.Shape(ringPts(hexCx, 0, RING_R, 6, Math.PI / 6)),
  new THREE.Shape(pentPts),
], EXT);
purGeo.translate(0, 0, -0.035);

const sugarGeo = new THREE.ExtrudeGeometry(new THREE.Shape(ringPts(0, 0, 0.1, 5, Math.PI / 2)),
  { depth: 0.06, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
sugarGeo.translate(0, 0, -0.03);
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
const phosGeo = new THREE.SphereGeometry(0.15, 20, 14);
const dashGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.055, 6).rotateZ(Math.PI / 2);

/* Cylinder from a to b (local space) */
function rod(a, b, r, material) {
  const m = new THREE.Mesh(unitCyl, material);
  const d = new V3().subVectors(b, a);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(r, d.length(), r);
  m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize());
  return m;
}

/* Hydrogen bonds: n dashed lines across the gap, in a base frame */
function hBondGroup(n, material) {
  const g = new THREE.Group();
  const ys = n === 3 ? [-0.1, 0, 0.1] : [-0.06, 0.06];
  const x0 = HALF - 0.01, x1 = RUNG - HALF + 0.01;
  ys.forEach((y) => {
    for (let k = 0; k < 3; k++) {
      const d = new THREE.Mesh(dashGeo, material);
      d.position.set(x0 + ((k + 0.5) / 3) * (x1 - x0), y, 0);
      g.add(d);
    }
  });
  return g;
}

/* Screen-space declutter: labels that would overlap are pushed apart vertically (bigger ones keep their place). */
let _dcFrame = 0;
function declutterLabels() {
  if (++_dcFrame % 2) return;
  const els = [...labelRenderer.domElement.querySelectorAll('.lbl-tag, .lbl-pol, .lbl-end')]
    .filter((e) => e.style.display !== 'none' && e.offsetParent !== null);
  const boxes = els.map((e) => {
    const r = e.getBoundingClientRect(), m = parseFloat(e.dataset.dy || 0);
    return { e, x0: r.left - 3, x1: r.right + 3, y0: r.top - m - 2, y1: r.bottom - m + 2, dy: 0, w: r.width };
  }).sort((a, b) => b.w - a.w);
  const placed = [];
  const st = $('#status'); // the status card is an obstacle labels must avoid
  if (st && st.classList.contains('show')) { const r = st.getBoundingClientRect(); placed.push({ x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, dy: 0 }); }
  boxes.forEach((b) => {
    for (let k = 0; k < 8; k++) {
      const hit = placed.find((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 + b.dy < o.y1 + o.dy && b.y1 + b.dy > o.y0 + o.dy);
      if (!hit) break;
      const up = (b.y0 + b.y1) <= (hit.y0 + hit.y1);
      b.dy = up ? hit.y0 + hit.dy - b.y1 : hit.y1 + hit.dy - b.y0;
    }
    placed.push(b);
    const prev = parseFloat(b.e.dataset.dy || 0), dy = prev + (b.dy - prev) * 0.35; // eased, no jitter
    b.e.dataset.dy = dy.toFixed(2);
    b.e.style.marginTop = dy.toFixed(1) + 'px';
  });
}
function cssLabel(text, cls, color) {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  if (color) { el.style.color = color; el.style.borderColor = color + '88'; }
  return new CSS2DObject(el);
}

/* ------------------------------------------------------------
   HELIX GEOMETRY HELPERS
------------------------------------------------------------ */
let N = 0;
const tAt = (u) => ((N - 1) / 2 - u) * TWIST;
const yAt = (u) => ((N - 1) / 2 - u) * RISE;
// Right-handed helix with +Y as the axis
const polar = (r, a, y) => new V3(r * Math.cos(a), y, -r * Math.sin(a));
const angleOf = (s, u) => tAt(u) + (s === 2 ? PHI : 0);
const UP = new V3(0, 1, 0);

function frameQuat(xDir) {
  const x = xDir.clone().setY(0).normalize();
  const y = new V3().crossVectors(UP, x);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, UP));
}

/* One nucleotide drawn in its own frame: origin at sugar, +x toward the partner base */
function nucleotide(base, backboneColor, q, sugarPos, anchorWorld, useMol = false) {
  const g = new THREE.Group();
  g.position.copy(sugarPos);
  g.quaternion.copy(q);
  const bbMat = pmat(backboneColor, { roughness: 0.45 });
  const baseMat = pmat(HEX[base], { emissive: HEX[base], emissiveIntensity: 0.06 });

  const sugar = new THREE.Mesh(sugarGeo, bbMat); g.add(sugar);
  const purine = isPurine(base);
  const start = purine ? PUR_START : PYR_START;
  let stick, ring;
  if (useMol) { // real molecule (used for mRNA, so uracil appears as uracil)
    ring = moleculeMesh(base);
    stick = rod(new V3(0.07, 0, 0), glycoPoint(base), 0.03, bbMat);
  } else {
    stick = rod(new V3(0.07, 0, 0), new V3(start + 0.01, 0, 0), 0.035, baseMat);
    ring = new THREE.Mesh(purine ? purGeo : pyrGeo, baseMat);
  }
  g.add(stick, ring);

  // linker from sugar out to the backbone tube
  const inv = q.clone().invert();
  const anchorLocal = anchorWorld.clone().sub(sugarPos).applyQuaternion(inv);
  g.add(rod(new V3(), anchorLocal, 0.04, bbMat));

  const label = cssLabel(base, 'lbl-base', CSSC(HEX[base]));
  label.userData.fade = true;
  label.position.set(useMol ? HALF + META[base].xmin / 2 : purine ? (HALF + start) / 2 : HALF - RING_R, 0, 0.16);
  g.add(label);

  g.userData = { base, baseMat, bbMat, ring, stick, label, anchorLocal };
  return g;
}

/* ------------------------------------------------------------
   BUILD THE BASE-PAIR MODEL
------------------------------------------------------------ */
const P = { pairs: [], tubes: {}, phos: { 1: [], 2: [] }, ends: [], dims: null, pol: null, mrna: [], mrnaTube: null, mrnaEnds: [], pick: [] };

function clearGroup(g) {
  g.traverse((o) => {
    if (o.isCSS2DObject) o.element.remove();
    if (o.userData.shared) return;
    if (o.geometry && ![pyrGeo, purGeo, sugarGeo, unitCyl, phosGeo, dashGeo].includes(o.geometry)) o.geometry.dispose();
    if (o.material && o.material.dispose) o.material.dispose();
  });
  g.clear();
}

function buildHelix(seq) {
  clearGroup(roots.normal);
  S.focus = -1; S.dimBases = false;
  N = seq.length;
  Object.assign(P, { pairs: [], tubes: {}, phos: { 1: [], 2: [] }, ends: [], mrna: [], mrnaTube: null, mrnaEnds: [], pick: [] });
  const root = roots.normal;

  for (let i = 0; i < N; i++) {
    const b1 = seq[i], b2 = COMP[b1];
    const S1 = polar(R_S, angleOf(1, i), yAt(i));
    const S2 = polar(R_S, angleOf(2, i), yAt(i));
    const A1 = polar(R_P, angleOf(1, i), yAt(i));
    const A2 = polar(R_P, angleOf(2, i), yAt(i));
    const q1 = frameQuat(new V3().subVectors(S2, S1));
    const q2 = frameQuat(new V3().subVectors(S1, S2));
    const g1 = nucleotide(b1, HEX.coding, q1, S1, A1);
    const g2 = nucleotide(b2, HEX.template, q2, S2, A2);
    const mid = S1.clone().add(S2).multiplyScalar(0.5);
    const out1 = S1.clone().sub(mid).setY(0).normalize();
    const out2 = S2.clone().sub(mid).setY(0).normalize();

    const hbMat = new THREE.MeshBasicMaterial({ color: HEX.hb, transparent: true, opacity: 0.9 });
    const hb = hBondGroup(hBonds(b1), hbMat);
    hb.position.copy(S1); hb.quaternion.copy(q1);

    const labL = cssLabel(b1, 'lbl-seq', CSSC(HEX[b1]));
    const labR = cssLabel(b2, 'lbl-seq', CSSC(HEX[b2]));
    root.add(g1, g2, hb, labL, labR);
    const pair = { i, b1, b2, g1, g2, hb, hbMat, labL, labR, S1, S2, q1, q2, mid, out1, out2,
      off1: new V3(), off2: new V3() };
    [g1, g2].forEach((g) => { g.userData.ring.userData.pair = i; g.userData.stick.userData.pair = i; P.pick.push(g.userData.ring, g.userData.stick); });
    P.pairs.push(pair);
  }

  // backbone tubes and phosphates
  [1, 2].forEach((s) => {
    const mat = pmat(s === 1 ? HEX.coding : HEX.template, { roughness: 0.34, surf: 'tube' });
    const tube = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    P.tubes[s] = tube; root.add(tube);
    const pm = pmat(s === 1 ? 0xc7d2fe : 0xccfbf1, { roughness: 0.25 });
    for (let i = 0; i < N; i++) {
      const u = s === 1 ? i - 0.5 : i + 0.5;
      const m = new THREE.Mesh(phosGeo, pm);
      m.userData.u = u;
      P.phos[s].push(m); root.add(m);
    }
  });

  // 5' and 3' end labels (strands are antiparallel)
  const endDefs = [
    [1, -0.9, "Coding 5′"], [1, N - 0.1, "3′"], [2, -0.9, "3′"], [2, N - 0.1, "Template 5′"],
  ];
  P.heads = [['Coding 5′→3′', HEX.coding], ['Template 3′→5′', HEX.template]].map(([t, c]) => {
    const l = cssLabel(t, 'lbl-head', CSSC(c)); root.add(l); return l;
  });
  endDefs.forEach(([s, u, t]) => {
    const l = cssLabel(t, 'lbl-end', CSSC(s === 1 ? HEX.coding : HEX.template));
    l.userData.strand = s;
    l.position.copy(polar(R_P + 0.15, angleOf(s, u), yAt(u)));
    l.userData.cat = 'end';
    P.ends.push(l); root.add(l);
  });

  buildDims();
  buildPolymerase();
  updateBackbones();
  applyVisibility();
}

function backbonePoint(s, u) {
  const p = polar(R_P, angleOf(s, u), yAt(u));
  const k = Math.min(Math.max(u, 0), N - 1);
  const i0 = Math.floor(k), i1 = Math.min(i0 + 1, N - 1), f = k - i0;
  const key = s === 1 ? 'off1' : 'off2';
  return p.add(P.pairs[i0][key].clone().lerp(P.pairs[i1][key], f));
}

function tubeGeo(points, r) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, Math.max(8, points.length * 3), r, 10, false);
}

function updateBackbones() {
  [1, 2].forEach((s) => {
    const pts = [];
    for (let u = -0.6; u <= N - 0.4 + 1e-6; u += 0.25) pts.push(backbonePoint(s, u));
    P.tubes[s].geometry.dispose();
    P.tubes[s].geometry = tubeGeo(pts, 0.095);
    P.phos[s].forEach((m) => m.position.copy(backbonePoint(s, m.userData.u)));
  });
  P.pairs.forEach((p) => {
    p.g1.position.copy(p.S1).add(p.off1);
    p.g2.position.copy(p.S2).add(p.off2);
  });
}

/* Measure overlay: pitch, diameter, rise, grooves */
function buildDims() {
  const g = new THREE.Group();
  const lm = new THREE.LineBasicMaterial({ color: HEX.dims, transparent: true, opacity: 0.9 });
  const seg = (a, b) => { const geo = new THREE.BufferGeometry().setFromPoints([a, b]); g.add(new THREE.Line(geo, lm)); };
  const label = (t, p, cx = 0.5) => { const l = cssLabel(t, 'lbl-dim'); l.position.copy(p); l.center.set(cx, 0.5); l.userData.cat = 'dims'; g.add(l); };

  const turnBp = Math.min(BP_PER_TURN, N - 1);
  const yTop = yAt(0), yBot = yAt(turnBp);
  const x = R_P + 0.45;
  seg(new V3(x, yTop, 0), new V3(x, yBot, 0));
  seg(new V3(x - 0.12, yTop, 0), new V3(x + 0.12, yTop, 0));
  seg(new V3(x - 0.12, yBot, 0), new V3(x + 0.12, yBot, 0));
  label(turnBp >= BP_PER_TURN ? 'One turn ≈ 3.4–3.6 nm · 10–10.5 bp' : 'Rise ' + (turnBp * 0.34).toFixed(1) + ' nm', new V3(x + 0.18, (yTop + yBot) / 2, 0), 0);

  const yd = yAt(N - 1) - 0.45;
  seg(new V3(-R_P, yd, 0), new V3(R_P, yd, 0));
  seg(new V3(-R_P, yd - 0.1, 0), new V3(-R_P, yd + 0.1, 0));
  seg(new V3(R_P, yd - 0.1, 0), new V3(R_P, yd + 0.1, 0));
  label('Diameter 2 nm', new V3(0, yd - 0.28, 0));

  if (N > 3) {
    const i = N - 2;
    const xr = -R_P - 0.4;
    seg(new V3(xr, yAt(i), 0), new V3(xr, yAt(i + 1), 0));
    label('0.34 nm per bp', new V3(xr - 0.18, (yAt(i) + yAt(i + 1)) / 2, 0), 1);
  }
  const im = Math.floor(N / 2);
  const aMinor = tAt(im) + PHI / 2;
  label('Minor groove', polar(R_P + 1.0, aMinor, yAt(im)));
  label('Major groove', polar(R_P + 1.0, aMinor + Math.PI, yAt(im + 2)));
  g.userData.isDims = true;
  P.dims = g;
  roots.normal.add(g);
}

function buildPolymerase() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshPhysicalMaterial({
    color: 0xa855f7, roughness: 0.25, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
    emissive: 0x6d28d9, emissiveIntensity: 0.25,
  }));
  m.scale.set(1.6, 1.3, 1.6);
  m.visible = false;
  m.renderOrder = 5;
  const l = cssLabel('RNA polymerase', 'lbl-pol');
  l.position.set(0, 1.25, 0);
  l.userData.cat = 'pol';
  m.add(l);
  P.pol = m;
  roots.normal.add(m);
}

/* ------------------------------------------------------------
   VISIBILITY AND SELECTION
------------------------------------------------------------ */
function applyVisibility() {
  const proc = S.model === 'normal';
  const st = S.strand;
  let anyLab = false;
  P.pairs.forEach((p) => {
    const show = proc && (S.focus >= 0 ? p.i === S.focus : (S.labels || st !== 'both'));
    anyLab = anyLab || show;
    // letters sit on the bases themselves, so each letter is unmistakably its own base
    p.labL.visible = p.labR.visible = false;
    p.g1.visible = st !== 'template';
    p.g2.visible = st !== 'coding';
    p.g1.userData.label.visible = show && st !== 'template';
    p.g2.userData.label.visible = show && st !== 'coding';
    [p.g1.userData.label, p.g2.userData.label].forEach((l) => l.element.classList.toggle('sel', p.i === S.sel));
    p.hb.visible = S.hbonds && st === 'both';
  });
  if (P.tubes[1]) {
    P.tubes[1].visible = st !== 'template'; P.tubes[2].visible = st !== 'coding';
    P.phos[1].forEach((m) => (m.visible = st !== 'template')); P.phos[2].forEach((m) => (m.visible = st !== 'coding'));
  }
  if (P.heads) {
    const all = S.focus < 0 && anyLab && st === 'both' && S.mode !== 'replication';
    P.heads[0].visible = P.heads[1].visible = false; // strand names now sit at each strand's 5′ end
  }
  P.mrna.forEach((m) => { m.lab.visible = false; m.g.userData.label.visible = proc && S.labels && m.g.visible && m.g.scale.x > 0.6; m.hb.visible = S.hbonds; });
  P.ends.forEach((l) => (l.visible = proc && (st === 'both' || (st === 'coding') === (l.userData.strand === 1))));
  P.mrnaEnds.forEach((l) => (l.visible = proc && !!S.tx && S.tx.done));
  if (P.dims) {
    P.dims.visible = proc && S.dims;
    P.dims.traverse((o) => { if (o.isCSS2DObject) o.visible = proc && S.dims; });
  }
  if (P.pol) P.pol.children[0].visible = proc && P.pol.visible;
  const bv = S.model === 'builder';
  roots.builder.traverse((o) => {
    if (!o.isCSS2DObject) return;
    o.visible = bv && (o.userData.cat === 'bend' || (o.userData.cat === 'bpair' && S.labels));
  });
  B.pairs.forEach((p) => { if (p.hb) p.hb.visible = S.hbonds; });
  if (B.marker) B.marker.visible = bv && B.pairs.length < CAP;
}

function selectPair(i) {
  S.sel = i;
  P.pairs.forEach((p) => {
    const on = p.i === i;
    [p.g1, p.g2].forEach((g) => { g.userData.baseMat.emissiveIntensity = on ? 0.75 : 0.06; });
  });
  renderPairCard();
  renderStrands();
}

/* ------------------------------------------------------------
   TRANSCRIPTION
------------------------------------------------------------ */
const sm = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };

async function startTranscription() {
  if (S.mode !== 'transcription') await switchMode('transcription', { autostart: false });
  stopReplication(false);
  stopTranscription(false);
  clearFocus(false);
  if (!B.geo) { try { await loadBases(); } catch (e) { return; } }
  if (S.tx) return;
  const root = roots.normal;
  const rna = toRNA(S.seq);
  const qCol = frameQuat(new V3(-1, 0, 0));
  P.mrna = P.pairs.map((p, i) => {
    const base = rna[i];
    const A1 = polar(R_P, angleOf(1, i), yAt(i));
    const g = nucleotide(base, HEX.mrna, p.q1, p.S1, A1, true);
    const hbMat = new THREE.MeshBasicMaterial({ color: HEX.hb, transparent: true, opacity: 0 });
    const hb = hBondGroup(hBonds(base), hbMat);
    g.add(hb);
    g.scale.setScalar(0.001);
    g.visible = false;
    const lab = cssLabel(base, 'lbl-seq', CSSC(HEX[base]));
    lab.visible = false;
    root.add(g, lab);
    return { g, hb, hbMat, lab, from: p.S1.clone(), qFrom: p.q1.clone(), to: new V3(MRNA_X, yAt(i), 0), qTo: qCol };
  });
  P.mrnaTube = new THREE.Mesh(new THREE.BufferGeometry(), pmat(HEX.mrna, { roughness: 0.34, surf: 'tube' }));
  root.add(P.mrnaTube);
  P.mrnaEnds = [["mRNA 5′", -1.1], ["3′", N - 0.1]].map(([t, u]) => {
    const l = cssLabel(t, 'lbl-end', CSSC(HEX.mrna));
    l.position.set(MRNA_X + 0.25, yAt(u), 0);
    l.visible = false;
    root.add(l);
    return l;
  });
  S.tx = { p: -1.6, end: N - 1 + BUBBLE + 3.2, playing: true, phase: 'init', done: false };
  P.pol.visible = true;
  loadEnzyme('rnap2').then((m) => {
    if (!S.tx || P.rnap) return;
    P.rnap = enzymeNode(m, 'rnap2', 0xa855f7);
    P.rnap.children[1].userData.cat = 'pol';
    const tl = cssLabel('TFIIB', 'lbl-pol'); tl.userData.cat = 'pol'; P.rnap.userData.tfLabel = tl;
    P.rnap.traverse((o) => { if (o.userData.motion && o.userData.motion.nm === 'tfiib') { P.rnap.userData.tf = o; o.add(tl); } });
    roots.normal.add(P.rnap);
  }).catch(() => {});
  $('#t-tx').classList.add('on');
  $('#tx-play').textContent = 'Pause';
  updateRail();
  updateLegend();
  applyVisibility();
  fitView(true);
}

function stopTranscription(refit = true) {
  stopTranslation(false);
  if (!S.tx && !P.mrna.length) return;
  P.mrna.forEach((m) => { roots.normal.remove(m.g, m.lab); clearGroup(m.g); m.lab.element.remove(); });
  if (P.mrnaTube) { roots.normal.remove(P.mrnaTube); P.mrnaTube.geometry.dispose(); P.mrnaTube.material.dispose(); }
  P.mrnaEnds.forEach((l) => roots.normal.remove(l));
  P.mrna = []; P.mrnaTube = null; P.mrnaEnds = [];
  P.pairs.forEach((p) => { p.off1.set(0, 0, 0); p.off2.set(0, 0, 0); p.hb.scale.setScalar(1); p.hbMat.opacity = 0.9; });
  P.pol.visible = false;
  if (P.rnap) { roots.normal.remove(P.rnap); P.rnap.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); }); P.rnap = null; }
  S.tx = null;
  updateBackbones();
  $('#t-tx').classList.remove('on');
  $('#tx-play').textContent = 'Start transcription';
  updateRail();
  setStatus('');
  updateLegend();
  applyVisibility();
  renderTranscription();
  if (refit) fitView(true);
}

function stepTranscription(dt) {
  const T = S.tx;
  if (!T || !T.playing) return;
  T.p = Math.min(T.p + TX_SPEED * dt, T.end);
  const p = T.p;

  P.pairs.forEach((pr, i) => {
    const b = sm((BUBBLE - Math.abs(p - i)) / 1.2) * (p < T.end - 1.5 ? 1 : 0);
    const spread = pr.out1.clone().applyAxisAngle(UP, 0.7);
    pr.off1.copy(spread).multiplyScalar(0.95 * b);
    pr.off2.copy(pr.out2).multiplyScalar(0.12 * b);
    pr.hbMat.opacity = 0.9 * (1 - b);
    pr.hb.scale.setScalar(Math.max(0.001, 1 - b));

    const m = P.mrna[i];
    const made = sm((p - i + 0.6) / 0.8);
    const e = sm((p - i - BUBBLE - 0.2) / 2.4);
    m.g.visible = made > 0.01;
    m.g.scale.setScalar(Math.max(0.001, made));
    const arc = pr.out1.clone().applyAxisAngle(UP, -0.9).multiplyScalar(Math.sin(Math.PI * e) * 0.9);
    m.g.position.lerpVectors(m.from, m.to, e).add(arc);
    m.g.quaternion.slerpQuaternions(m.qFrom, m.qTo, e);
    m.hbMat.opacity = 0.9 * made * (1 - sm(e * 3));
    m.g.userData.label.visible = false;
    m.lab.visible = false; m.g.userData.label.visible = S.labels && m.g.visible && made > 0.6;
  });
  P.mrnaEnds.forEach((l) => (l.visible = T.done));
  updateBackbones();

  // mRNA backbone through the synthesised nucleotides
  mrnaTubeUpdate();

  // polymerase follows the bubble
  const k = Math.min(Math.max(p, 0), N - 1);
  const i0 = Math.floor(k), i1 = Math.min(i0 + 1, N - 1);
  const mid = P.pairs[i0].mid.clone().lerp(P.pairs[i1].mid, k - i0);
  P.pol.position.set(mid.x * 1.6, yAt(p), mid.z * 1.6);
  const vis = sm((p + 1.6) / 1.0) * (1 - sm((p - (N - 1 + BUBBLE)) / 1.5));
  P.pol.visible = vis > 0.02;
  P.pol.material.opacity = (P.rnap ? 0.07 : 0.16) * vis;
  P.pol.children[0].visible = !P.rnap && P.pol.visible && vis > 0.5;
  if (P.rnap) { // RNA polymerase II sits just outside the bubble, so the bases stay visible
    // fixed side, opposite the new mRNA and slightly behind, so it never hides the open bubble
    P.rnap.position.set(-Math.sign(MRNA_X || 1) * (R_P + 0.75), yAt(p), -1.2);
    P.rnap.visible = vis > 0.05;
    P.rnap.scale.setScalar(0.6 + 0.4 * vis);
    P.rnap.children[1].visible = P.rnap.visible && vis > 0.5;
    animateEnzyme(P.rnap, ((p % 1) + 1) % 1, p > 0.4 && p < N - 0.5);
    const tf = P.rnap.userData.tf;
    if (tf) { // TFIIB helps start transcription, then leaves once the RNA chain is a few bases long
      const leave = sm((p - 1.2) / 2.2), d = tf.userData.motion.dir;
      tf.position.x += d[0] * leave * 2.5; tf.position.y += d[1] * leave * 2.5 + leave * 1.5; tf.position.z += d[2] * leave * 2.5;
      tf.scale.setScalar(Math.max(0.001, 1 - leave));
      tf.visible = leave < 0.98;
      P.rnap.userData.tfLabel.visible = tf.visible && leave < 0.5;
    }
  }

  const phase = p < 0.4 ? 'init' : p < N - 0.5 ? 'elong' : 'term';
  if (phase !== T.phase || T.lastCount !== Math.floor(p)) {
    T.phase = phase; T.lastCount = Math.floor(p);
    const msg = { init: 'Initiation · TFIIB helps RNA polymerase II bind the promoter and open the helix',
      elong: 'Elongation · TFIIB leaves; RNA polymerase II adds ribonucleotides 5′ → 3′',
      term: 'Termination · mRNA released, DNA rewinds' }[phase];
    setStatus(msg);
    renderTranscription();
  }
  if (p >= T.end && !T.done) {
    T.done = true; T.playing = false;
    P.pol.visible = false;
    if (P.rnap) P.rnap.visible = false;
    P.mrnaEnds.forEach((l) => (l.visible = S.model === 'normal'));
    setStatus('Transcription complete · mRNA ready for translation', 3500);
    $('#tx-play').textContent = 'Replay';
    updateRail();
    renderTranscription();
  }
}

/* ------------------------------------------------------------
   FOCUS MODE · tap a pair to zoom in and dim the rest
------------------------------------------------------------ */
function fade(m, f) {
  const t = f < 1;
  if (m.transparent !== t) m.needsUpdate = true;
  m.transparent = t; m.opacity = f; m.depthWrite = !t;
}
function applyFocusDim() {
  const i = S.focus;
  P.pairs.forEach((p) => {
    const f = i < 0 || p.i === i ? 1 : 0.1;
    [p.g1, p.g2].forEach((g) => {
      fade(g.userData.baseMat, S.dimBases ? 0.12 : f);
      fade(g.userData.bbMat, f);
    });
    if (!S.tx && !S.rep) p.hbMat.opacity = 0.9 * (S.dimBases ? 0.1 : f);
  });
  const fb = i < 0 ? 1 : 0.12;
  [1, 2].forEach((s) => { fade(P.tubes[s].material, fb); if (P.phos[s][0]) fade(P.phos[s][0].material, fb); });
  applyVisibility();
}
function focusPair(i) {
  if (S.tx || S.rep || i < 0) return;
  S.focus = i;
  applyFocusDim();
  const p = P.pairs[i];
  const target = p.mid.clone();
  const side = new V3(0, 1, 0).applyQuaternion(p.q1);
  if (side.dot(camera.position.clone().sub(target)) < 0) side.negate();
  const to = target.clone().addScaledVector(side, 3.3).add(new V3(0, 2.4, 0));
  fitAnim = { t: 0, p0: camera.position.clone(), p1: to, c0: controls.target.clone(), c1: target };
  S.rotate = false; applyRotate();
}
function clearFocus(refit = true) {
  if (S.focus < 0 && !S.dimBases) return;
  S.focus = -1; S.dimBases = false;
  applyFocusDim();
  if (refit) fitView(true);
}

/* ------------------------------------------------------------
   MUTATIONS · change one base, see the codon and amino acid change
------------------------------------------------------------ */
/* Where a base sits in the reading frame that starts at the first AUG */
function frameInfo(seq, i) {
  const rna = toRNA(seq), a = rna.indexOf('AUG');
  if (a < 0) return { where: 'none' };
  if (i < a) return { where: 'before', a };
  let stop = rna.length;
  for (let k = a; k + 3 <= rna.length; k += 3) if (codonAA(rna.slice(k, k + 3)) === '*') { stop = k + 3; break; }
  if (i >= stop) return { where: 'after', a };
  const k = Math.floor((i - a) / 3), start = a + 3 * k;
  if (start + 3 > rna.length) return { where: 'partial', a };
  return { where: 'in', a, k, start, pos: i - start };
}
function mutationEffect(oldSeq, newSeq, i) {
  const f = frameInfo(oldSeq, i);
  if (f.where === 'none') return { type: 'No protein', text: 'There is no AUG start codon, so this mRNA is not translated.' };
  if (f.where === 'before') {
    const na = toRNA(newSeq).indexOf('AUG');
    return na >= 0 && na < f.a
      ? { type: 'New start codon', text: 'This change creates an earlier AUG, so translation would start sooner and may shift the reading frame.' }
      : { type: 'Outside the gene', text: 'This base lies before the start codon, so the protein does not change.' };
  }
  if (f.where === 'after' || f.where === 'partial') return { type: 'Outside the gene', text: 'This base lies after the stop codon, so the protein does not change.' };
  const c0 = toRNA(oldSeq.slice(f.start, f.start + 3)), c1 = toRNA(newSeq.slice(f.start, f.start + 3));
  const a0 = codonAA(c0), a1 = codonAA(c1);
  const base = { codon: f.k + 1, c0, c1, a0: AA3[a0], a1: AA3[a1] };
  if (f.k === 0 && a1 !== 'M') return { ...base, type: 'Start lost', text: 'The start codon is gone, so translation cannot begin here.' };
  if (a0 === a1) return { ...base, type: 'Silent', text: 'The codon still codes for the same amino acid, so the protein does not change.' };
  if (a1 === '*') return { ...base, type: 'Nonsense', text: 'A stop codon appears early, so the protein is cut short.' };
  if (a0 === '*') return { ...base, type: 'Stop lost', text: 'The stop codon is gone, so translation runs on.' };
  return { ...base, type: 'Missense', text: `One amino acid changes: ${AA3[a0]} becomes ${AA3[a1]}.` };
}
function mutate(i, nb) {
  if (S.seq[i] === nb) return;
  stopAllProcesses();
  const old = S.seq, s = old.slice(0, i) + nb + old.slice(i + 1);
  S.lastMut = { i, ...mutationEffect(old, s, i) };
  S.seq = s;
  $('#seq-in').value = s;
  const keep = S.focus === i;
  buildHelix(s);
  renderAll();
  selectPair(i);
  if (keep) { S.focus = i; applyFocusDim(); }
  setStatus(`${S.lastMut.type} mutation`, 2200);
}
function stopAllProcesses() {
  stopTranslation(false);
  stopTranscription(false);
  stopReplication(false);
}

/* ------------------------------------------------------------
   TRANSLATION · ribosome reads codons, tRNAs bring amino acids
------------------------------------------------------------ */
const TL_PER = 1.6;            // seconds per codon
const RNA_PAIR = { A: 'U', U: 'A', G: 'C', C: 'G' };
const anticodon = (c) => [...c].map((b) => RNA_PAIR[b]).join('');

function codonList() {
  const rna = toRNA(S.seq);
  const a = rna.indexOf('AUG');
  if (a < 0) return null;
  const out = [];
  for (let k = a; k + 3 <= rna.length; k += 3) {
    const c = rna.slice(k, k + 3), aa = codonAA(c);
    out.push({ k, c, aa });
    if (aa === '*') break;
  }
  return out;
}

async function startTranslation() {
  if (S.mode !== 'transcription') await switchMode('transcription', { autostart: false });
  stopReplication(false);
  if (!S.tx || !S.tx.done) {
    if (!S.tx) await startTranscription();
    if (!S.tx) return;
    S.tx.p = S.tx.end - 0.01; S.tx.playing = true;
    await new Promise((r) => { const t = setInterval(() => { if (!S.tx || S.tx.done) { clearInterval(t); r(); } }, 40); });
    if (!S.tx) return;
  }
  const codons = codonList();
  if (!codons) { setStatus('No start codon (AUG) in this mRNA, so nothing is translated', 3500); return; }
  stopTranslation(false);
  const root = roots.normal;
  const glass = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.15 });
  const ribo = new THREE.Group();
  const small = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), glass(0x5eead4, 0.2)); small.scale.set(0.55, 0.85, 0.75); small.position.x = 0.45;
  const large = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), glass(0x38bdf8, 0.18)); large.scale.set(0.85, 1.1, 0.95); large.position.set(1.45, 0.1, 0);
  ribo.add(small, large);
  const rl = cssLabel('Ribosome', 'lbl-pol'); rl.position.set(1.45, 1.35, 0); rl.userData.cat = 'tl'; ribo.add(rl);
  ribo.position.set(MRNA_X, yAt(codons[0].k + 1), 0);
  root.add(ribo);

  const trna = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.55, 6, 14), pmat(0xfda4af, { roughness: 0.4 }));
  body.rotation.z = Math.PI / 2; body.position.x = 0.38; trna.add(body);
  const tLabel = cssLabel('', 'lbl-tag'); tLabel.position.set(0.05, -0.25, 0); tLabel.userData.cat = 'tl'; trna.add(tLabel);
  trna.visible = false;
  root.add(trna);

  const tube = new THREE.Mesh(new THREE.BufferGeometry(), pmat(0xa5b4fc, { roughness: 0.4 }));
  root.add(tube);
  S.tl = { t: 0, codons, beads: [], ribo, small, large, trna, tLabel, tube, turn: 0, rel: 0, done: false, playing: true, phase: '' };
  $('#t-tl').classList.add('on');
  $('#tl-play').textContent = 'Pause';
  updateLegend();
  fitView(true);
  renderTranslation();
}

function stopTranslation(refit = true) {
  const L = S.tl;
  if (!L) return;
  [L.ribo, L.trna, L.tube, ...L.beads].forEach((o) => { roots.normal.remove(o); clearGroup(o); });
  P.mrna.forEach((m) => m.g.quaternion.copy(m.qTo));
  S.tl = null;
  mrnaTubeUpdate();
  $('#t-tl').classList.remove('on');
  $('#tl-play').textContent = 'Start translation';
  setStatus('');
  updateLegend();
  renderTranslation();
  if (refit) fitView(true);
}

function mrnaTubeUpdate() {
  if (!P.mrnaTube) return;
  const pts = P.mrna.filter((m) => m.g.visible && m.g.scale.x > 0.5).map((m) => m.g.localToWorld(m.g.userData.anchorLocal.clone()));
  P.mrnaTube.geometry.dispose();
  P.mrnaTube.geometry = pts.length >= 2 ? tubeGeo(pts, 0.085) : new THREE.BufferGeometry();
}

function stepTranslation(dt) {
  const L = S.tl;
  if (!L || !L.playing) return;
  const qFace = frameQuat(new V3(1, 0, 0));
  // 1. turn the mRNA bases to face the ribosome side
  if (L.turn < 1) {
    L.turn = Math.min(1, L.turn + dt / 0.8);
    P.mrna.forEach((m) => m.g.quaternion.slerpQuaternions(m.qTo, qFace, sm(L.turn)));
    mrnaTubeUpdate();
    return;
  }
  L.t += dt;
  const n = L.codons.length;
  const k = Math.min(Math.floor(L.t / TL_PER), n - 1);
  const f = Math.min((L.t - k * TL_PER) / TL_PER, 1);
  const c = L.codons[k];
  const yc = (j) => yAt(L.codons[Math.min(j, n - 1)].k + 1);
  const stop = c.aa === '*';
  const last = k === n - 1;

  // ribosome slides one codon after each peptide bond
  const move = last ? 0 : sm((f - 0.62) / 0.33);
  const ry = yc(k) + (yc(k + 1) - yc(k)) * move;
  L.ribo.position.y = ry;

  // incoming tRNA (or release factor) pairs with the codon
  const site = new V3(MRNA_X + HALF + 0.32, yc(k), 0);
  const far = site.clone().add(new V3(2.4, 1.4, 0));
  const inT = sm(f / 0.38), outT = sm((f - 0.62) / 0.3);
  L.trna.visible = !L.done && f < 0.95;
  L.trna.position.lerpVectors(far, site, inT).add(new V3(1.6, 1.2, 0).multiplyScalar(outT));
  L.trna.children[0].material.opacity = 1;
  if (L.tLabel.userData.k !== k) {
    L.tLabel.userData.k = k;
    L.tLabel.element.textContent = stop ? 'Release factor' : `tRNA 3′-${anticodon(c.c)}-5′`;
    L.trna.children[0].material.color.setHex(stop ? 0x94a3b8 : 0xfda4af);
  }

  // amino acid rides on the tRNA, then joins the chain
  if (!stop && f >= 0.5 && L.beads.length <= k) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), pmat(k === 0 ? 0x34d399 : 0xa5b4fc, { roughness: 0.3 }));
    const lb = cssLabel(AA3[c.aa], 'lbl-aa'); lb.position.set(0, 0.24, 0); lb.userData.cat = 'tl'; bead.add(lb);
    roots.normal.add(bead);
    L.beads.unshift(bead);
    renderTranslation();
  }
  if (stop && f >= 0.5) L.rel = Math.min(1, L.rel + dt / 1.6);

  const exit = new V3(MRNA_X + 2.3, ry + 0.55, 0);
  const drift = new V3(1.2, 1.4, 0).multiplyScalar(sm(L.rel));
  L.beads.forEach((b, j) => {
    b.position.set(exit.x + 0.34 * j, exit.y + 0.2 * Math.sin(0.9 * j) + 0.06 * j, 0.25 * Math.cos(0.9 * j) - 0.25).add(drift);
  });
  if (L.beads.length >= 2) {
    L.tube.geometry.dispose();
    L.tube.geometry = tubeGeo(L.beads.map((b) => b.position.clone()), 0.04);
  }
  if (L.rel > 0) {
    L.small.position.x = 0.45 - 0.6 * sm(L.rel);
    L.large.position.x = 1.45 + 0.6 * sm(L.rel);
    [L.small, L.large].forEach((m) => (m.material.opacity = 0.2 * (1 - sm(L.rel))));
  }

  const phase = k === 0 && f < 0.6 ? 'init' : stop || (last && f > 0.9) ? 'term' : 'elong';
  if (phase !== L.phase) {
    L.phase = phase;
    setStatus({ init: 'Initiation · ribosome finds the start codon AUG',
      elong: 'Elongation · tRNAs bring amino acids, codon by codon',
      term: stop ? 'Termination · stop codon, the protein is released' : 'End of mRNA reached' }[phase]);
    renderTranslation();
  }
  if (!L.done && (stop ? L.rel >= 1 : last && f >= 1)) {
    L.done = true; L.playing = false; L.trna.visible = false;
    setStatus(`Translation complete · ${L.beads.length} amino acids`, 3500);
    $('#tl-play').textContent = 'Replay';
    renderTranslation();
  }
  applyVisibility();
}

/* ------------------------------------------------------------
   REPLICATION · base by base
   Time t runs in "fork units" (the fork reaches base i at t = i).
   1. Helicase opens the fork.
   2. Primase lays a 2-nt RNA primer: once at the 5′ end of the leading
      strand, and at the 5′ end of every Okazaki fragment.
   3. DNA polymerase III extends each primer one base at a time, 5′ → 3′:
      toward the fork on the leading strand, away from it on the lagging.
   4. Joining, one primer at a time: DNA polymerase I swaps each RNA base
      for DNA (U → T), leaving a nick that DNA ligase seals.
   New bases are always the complement of the template base they face:
   leading strand = coding-strand bases (opposite the old template strand),
   lagging strand = template-strand bases (opposite the old coding strand).
------------------------------------------------------------ */
const REP_D = 1.75;      // daughter helices end at x = ±REP_D
const OKAZAKI = 5;       // bases per Okazaki fragment
const PRIMER = 2;        // RNA primer length (nt)
const REP_SPEED = 1.3;   // fork speed, base pairs per second
const LAG_STEP = 0.5;    // fork units per lagging-strand base
const POL1_STEP = 0.8;   // seconds per base swapped by Pol I
const LIG_TIME = 1.1;    // seconds to seal one nick
const POP = 0.35;        // fork units for a base to snap in

const ENZYMES = {
  pol3: { file: (window.DECODEX_MODELS || {}).pol3 || 'models/dna-pol3.glb', size: 3.0, name: 'DNA polymerase III', parts: ['alpha', 'epsilon', 'theta', 'beta'] },
  pol1: { file: (window.DECODEX_MODELS || {}).pol1 || 'models/dna-pol1.glb', size: 2.3, name: 'DNA polymerase I', parts: ['domain_a', 'domain_b', 'domain_c'] },
  rnap2: { file: (window.DECODEX_MODELS || {}).rnap2 || 'models/rna-pol2.glb', size: 2.6, name: 'RNA polymerase II', parts: ['clamp', 'jaw', 'stalk', 'tfiib'] },
};

/* Part motion through one catalytic cycle (phase 0 → 1 per base added):
   open → closes on the incoming nucleotide (0–0.3) → bond forms (held) → reopens to step on (0.6–0.95).
   Pol III: alpha (polymerase) closes; epsilon (proofreading) swings out of the way and back;
   theta drifts with epsilon; the beta clamp slides one step along the DNA.
   Pol I: its three domains close around the DNA together, each by a different amount. */
const MOTION = {
  // rot: hinge swing at close (rad) · idle: slow breathing · f: its frequency · lag: delay behind alpha · k: spring stiffness
  alpha:    { rot: 0.70, idle: 0.10, f: 1.1, k: 60 },
  epsilon:  { rot: -0.85, idle: 0.12, f: 1.6, lag: 0.08, k: 45 },
  theta:    { rot: 0.60, idle: 0.12, f: 2.1, lag: 0.15, k: 35 },
  beta:     { slide: 0.16, spin: 0.6, idle: 0.08, f: 0.9, k: 50 },
  domain_a: { rot: 0.65, idle: 0.10, f: 1.3, k: 55 },             // exonuclease side
  domain_b: { rot: -0.50, idle: 0.09, f: 1.7, lag: 0.06, k: 45 },  // palm / fingers
  domain_c: { rot: 0.80, idle: 0.12, f: 1.0, lag: 0.12, k: 35 },   // thumb
  clamp:    { rot: 0.45, idle: 0.10, f: 0.9, k: 40 },              // Pol II clamp: swings shut over the DNA
  jaw:      { rot: -0.35, idle: 0.09, f: 1.4, lag: 0.1, k: 45 },   // jaw / lobe holds downstream DNA
  stalk:    { rot: 0.40, idle: 0.12, f: 1.1, lag: 0.18, k: 30 },   // Rpb4/7 stalk
  tfiib:    { rot: 0.15, idle: 0.06, f: 1.7, k: 50 },              // general transcription factor (leaves after initiation)
};
const _ax = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// smooth pseudo-noise: three incommensurate sines, so breathing never repeats exactly
const wander = (t, f, s) => Math.sin(t * f + s) + 0.5 * Math.sin(t * f * 1.73 + s * 2.1) + 0.25 * Math.sin(t * f * 3.11 + s * 0.7);
function animateEnzyme(node, phase, active) {
  const time = performance.now() / 1000;
  const dt = Math.min(Math.max(time - (node.userData.t || time), 0), 0.05); node.userData.t = time;
  node.traverse((o) => {
    const mo = o.userData.motion;
    if (!mo) return;
    const M = MOTION[mo.nm] || {};
    const ph = phase - (M.lag || 0);
    const close = active ? sm(ph / 0.3) * (1 - sm((ph - 0.6) / 0.35)) : 0.35 + 0.25 * Math.sin(time * 1.2 + mo.seed);
    // target pose, followed through a damped spring: parts lag, overshoot slightly, settle — like real domains
    const target = close + (M.idle || 0) * wander(time, M.f || 1.5, mo.seed) / (M.rot ? Math.abs(M.rot) : 1);
    const k = M.k || 45, c = 2 * Math.sqrt(k) * 0.55; // under-damped
    if (mo.x === undefined) { mo.x = target; mo.v = 0; }
    mo.v += (k * (target - mo.x) - c * mo.v) * dt;
    mo.x += mo.v * dt;
    o.position.fromArray(mo.hinge);
    if (M.rot) {
      _ax.fromArray(mo.axis);
      _q.setFromAxisAngle(_ax, M.rot * mo.x);
      _q2.setFromAxisAngle(_ax.fromArray(mo.axis2), M.rot * 0.25 * (mo.x - close)); // a little off-axis sway
      o.quaternion.copy(_q).multiply(_q2);
    }
    if (M.slide !== undefined) {
      _ax.set(0, 1, 0);
      _q.setFromAxisAngle(_ax, (M.spin || 0) * (mo.x - 0.5));
      _q2.setFromAxisAngle(_ax.set(1, 0, 0), (M.idle || 0) * wander(time, M.f, mo.seed + 1));
      o.quaternion.copy(_q).multiply(_q2);
      o.position.y += mo.span * M.slide * ((active ? sm(phase) : 0.5) - 0.5);
    }
  });
}
const enzymeCache = {};
function loadEnzyme(key) {
  const E = ENZYMES[key];
  if (enzymeCache[key]) return enzymeCache[key];
  enzymeCache[key] = new Promise((res, rej) => gltfLoader.load(E.file, (g) => {
    const m = g.scene;
    m.traverse((o) => { if (o.isMesh) { o.material.roughness = 0.5; o.material.metalness = 0; o.userData.shared = true; } });
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new V3()), c = box.getCenter(new V3());
    // each subunit / domain gets a pivot at its own centre, so it can move on its own
    ENZYMES[key].parts.forEach((nm) => {
      const n = m.getObjectByName(nm);
      if (!n) return;
      const pc = new THREE.Box3().setFromObject(n).getCenter(new V3());
      const dir = pc.clone().sub(c);
      // hinge: where the part joins the core, so it swings like a lid instead of spinning in place
      const hinge = c.clone().add(dir.clone().multiplyScalar(0.3));
      const pivot = new THREE.Group();
      pivot.position.copy(hinge);
      n.parent.add(pivot);
      pivot.attach(n);
      const axis = new V3(0, 1, 0).cross(dir);
      if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
      axis.normalize();
      const axis2 = dir.clone().normalize().cross(axis).normalize();
      pivot.userData.motion = { nm, dir: dir.clone().normalize().toArray(), axis: axis.toArray(), axis2: axis2.toArray(), hinge: hinge.toArray(), span: Math.max(size.x, size.y, size.z), seed: pc.x * 3.1 + pc.z * 1.7 };
    });
    const inner = new THREE.Group(); inner.add(m); m.position.sub(c);
    inner.scale.setScalar(E.size / Math.max(size.x, size.y, size.z));
    res(inner);
  }, undefined, (err) => { delete enzymeCache[key]; rej(err); }));
  return enzymeCache[key];
}
function enzymeNode(model, key, color) {
  const g = new THREE.Group();
  g.add(model ? model.clone() : new THREE.Mesh(new THREE.SphereGeometry(ENZYMES[key].size * 0.3, 24, 16), pmat(color)));
  const l = cssLabel(ENZYMES[key].name, 'lbl-pol'); l.position.set(0, ENZYMES[key].size * 0.55, 0); l.userData.cat = 'rep'; g.add(l);
  g.visible = false;
  return g;
}
function markerNode(name, color, r) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), pmat(color, { roughness: 0.35, emissive: color, emissiveIntensity: 0.25 })));
  const l = cssLabel(name, 'lbl-pol'); l.position.set(0, r + 0.25, 0); l.userData.cat = 'rep'; g.add(l);
  g.visible = false;
  return g;
}

async function startReplication() {
  if (S.mode !== 'replication') await switchMode('replication', { autostart: false });
  stopTranslation(false);
  stopTranscription(false);
  stopReplication(false);
  clearFocus(false);
  showLoader(true, 0.3, 'Loading DNA polymerases');
  let m3 = null, m1 = null;
  try { [m3, m1] = await Promise.all([loadEnzyme('pol3'), loadEnzyme('pol1')]); } catch (e) { /* simple shapes stand in */ }
  showLoader(false);
  if (S.mode !== 'replication' || S.rep) return;
  const root = roots.normal;

  // one record per base of each new strand; primer bases also get an RNA version
  const mkNt = (base, color, q, Sp, anchor) => {
    const g = nucleotide(base, color, q, Sp, anchor);
    const hbMat = new THREE.MeshBasicMaterial({ color: HEX.hb, transparent: true, opacity: 0 });
    g.add(hBondGroup(hBonds(base), hbMat));
    g.userData.hbMat = hbMat;
    g.userData.label.visible = false;
    g.scale.setScalar(0.001); g.visible = false;
    root.add(g);
    return g;
  };
  const strand = (key) => P.pairs.map((p, i) => {
    const lead = key === 'lead';
    const base = lead ? p.b1 : p.b2;
    const q = lead ? p.q1 : p.q2, Sp = lead ? p.S1 : p.S2;
    const anchor = polar(R_P, angleOf(lead ? 1 : 2, i), yAt(i));
    return { i, base, dna: mkNt(base, HEX.newdna, q, Sp, anchor), rna: null, primer: false, tAdd: 0, swap: 0 };
  });
  const lead = strand('lead'), lag = strand('lag');
  const addRNA = (x, key) => {
    const p = P.pairs[x.i], ld = key === 'lead';
    x.primer = true;
    x.rna = mkNt(toRNA(x.base), HEX.mrna, ld ? p.q1 : p.q2, ld ? p.S1 : p.S2, polar(R_P, angleOf(ld ? 1 : 2, x.i), yAt(x.i)));
  };

  // leading strand: primer at its 5′ end (top), then continuous toward the fork
  const PR = Math.min(PRIMER, N);
  lead.forEach((x) => { x.tAdd = x.i + 1.2; if (x.i < PR) addRNA(x, 'lead'); });
  // lagging strand: Okazaki fragments, each primed at its 5′ end (nearest the fork), made away from the fork
  const frags = [];
  for (let lo = 0; lo < N; lo += OKAZAKI) {
    const hi = Math.min(N - 1, lo + OKAZAKI - 1), order = [];
    for (let i = hi; i >= lo; i--) order.push(i);
    const pr = Math.min(PRIMER, order.length), s0 = hi + 1.5;
    order.forEach((i, j) => {
      const x = lag[i];
      x.tAdd = s0 + j * LAG_STEP + (j >= pr ? 0.3 : 0);
      x.frag = frags.length;
      if (j < pr) addRNA(x, 'lag');
    });
    frags.push({ lo, hi, order, pr });
  }
  const tEnd = Math.max(...lead.map((x) => x.tAdd), ...lag.map((x) => x.tAdd)) + 1.0;

  // joining jobs, top to bottom: Pol I swaps the primer bases (5′ → 3′), then ligase seals the nick
  const jobs = [];
  let jt = 0.4;
  const job = (key, idx, joinUp, nick) => {
    const j = { key, idx, joinUp, nick, start: jt };
    jt += idx.length * POL1_STEP + (nick !== null ? LIG_TIME : 0) + 0.5;
    jobs.push(j);
  };
  job('lead', [...Array(PR).keys()], null, PR < N ? PR - 1 : null);
  frags.forEach((fr) => {
    const idx = fr.order.slice(0, fr.pr), last = idx[idx.length - 1];
    job('lag', idx, fr.hi + 1 < N ? fr.hi : null, last - 1 >= fr.lo ? last - 1 : null);
  });

  const tubeMat = pmat(HEX.newdna, { roughness: 0.34, surf: 'tube' });
  const heli = helicaseNode();
  const enz = {
    pol3L: enzymeNode(m3, 'pol3', 0x22c55e), pol3G: enzymeNode(m3, 'pol3', 0x22c55e), pol1: enzymeNode(m1, 'pol1', 0xfb923c),
    primL: markerNode('Primase', 0xf472b6, 0.2), primG: markerNode('Primase', 0xf472b6, 0.2), lig: markerNode('DNA ligase', 0xa3e635, 0.26),
  };
  const spark = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 8, 32), new THREE.MeshBasicMaterial({ color: 0xd9f99d, transparent: true, opacity: 0 }));
  root.add(heli, spark, ...Object.values(enz));
  const tags = [['Leading strand', REP_D], ['Lagging strand', -REP_D]].map(([t, x]) => {
    const l = cssLabel(t, 'lbl-tag'); l.position.set(x + Math.sign(x) * (R_P + 0.35), yAt(-0.6), 0);
    l.center.set(x > 0 ? 0 : 1, 0.5); // grows outward, away from the other arm
    l.userData.cat = 'rep'; l.visible = false; root.add(l); return l;
  });
  S.rep = { t: -1.5, tEnd, J: 0, playing: true, lead, lag, frags, jobs, jEnd: jt, pools: { lead: [], lag: [] }, tubeMat,
    heli, enz, spark, tags, phase: '', done: false };
  $('#t-rep').classList.add('on');
  $('#rep-play').textContent = 'Pause';
  updateLegend();
  fitView(true);
  renderReplication();
}

function stopReplication(refit = true) {
  const R = S.rep;
  if (!R) return;
  const all = [...R.lead, ...R.lag].flatMap((x) => [x.dna, x.rna]).filter(Boolean);
  [...all, ...R.pools.lead, ...R.pools.lag, R.heli, R.spark, ...Object.values(R.enz), ...R.tags].forEach((o) => {
    roots.normal.remove(o); clearGroup(o);
  });
  P.pairs.forEach((p) => { p.off1.set(0, 0, 0); p.off2.set(0, 0, 0); p.hb.scale.setScalar(1); p.hbMat.opacity = 0.9; });
  S.rep = null;
  updateBackbones();
  $('#rep-count').textContent = '';
  $('#t-rep').classList.remove('on');
  $('#rep-play').textContent = 'Start replication';
  setStatus('');
  updateLegend();
  applyVisibility();
  renderReplication();
  if (refit) fitView(true);
}

/* DnaB helicase: a ring of six identical subunits, two tiers (larger C-terminal motor ring,
   smaller N-terminal collar). It encircles the lagging-strand template and moves 5'->3' along it,
   the subunits taking turns to grip the strand (a staircase that walks round the ring). */
function helicaseNode() {
  const g = new THREE.Group();
  const ring = new THREE.Group(); g.add(ring);
  const lobe = new THREE.SphereGeometry(1, 28, 18);
  const cols = [0xf59e0b, 0xfbbf24];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, sub = new THREE.Group();
    const ctd = new THREE.Mesh(lobe, pmat(cols[k % 2], { roughness: 0.42 }));
    ctd.scale.set(0.2, 0.17, 0.24); ctd.position.set(0.4, -0.1, 0);
    const ntd = new THREE.Mesh(lobe, pmat(cols[(k + 1) % 2], { roughness: 0.42 }));
    ntd.scale.set(0.15, 0.13, 0.17); ntd.position.set(0.36, 0.15, 0.09 * (k % 2 ? 1 : -1)); // N-collar pairs up (trimer of dimers)
    sub.add(ctd, ntd); sub.rotation.y = a; sub.userData.k = k;
    ring.add(sub);
  }
  const hl = cssLabel('DnaB helicase', 'lbl-pol'); hl.position.set(-0.75, 0, 0); hl.center.set(1, 0.5); hl.userData.cat = 'rep';
  g.add(hl); g.children.unshift(g.children.pop()); // label first: visibility code toggles children[0]
  g.userData.ring = ring;
  return g;
}
function animateHelicase(h, moving) {
  const time = performance.now() / 1000, ring = h.userData.ring;
  ring.rotation.y = time * (moving ? 0.9 : 0.2);
  ring.children.forEach((sub) => { // staircase: one subunit after another steps down the strand
    const w = Math.sin(time * (moving ? 5 : 1.5) - sub.userData.k * (Math.PI / 3));
    sub.position.y = 0.05 * w;
    sub.rotation.z = 0.12 * w;
    sub.children[0].scale.x = 0.2 * (1 + 0.06 * w);
  });
}
const _hy = new V3(0, 1, 0), _ht = new V3();
function stepReplication(dt) {
  const R = S.rep;
  if (!R || !R.playing) return;
  if (R.t < R.tEnd) R.t = Math.min(R.t + REP_SPEED * dt, R.tEnd);
  else R.J = Math.min(R.J + dt, R.jEnd);
  const t = R.t, J = R.J, joining = t >= R.tEnd;

  // 1. fork: parental strands separate behind the fork
  const e = (i) => sm((t - i) / 2.5);
  P.pairs.forEach((p, i) => {
    const s = e(i);
    p.off1.set(-REP_D * s, 0, 0);
    p.off2.set(REP_D * s, 0, 0);
    p.hbMat.opacity = 0.9 * (1 - sm(s * 2.5));
    p.hb.scale.setScalar(Math.max(0.001, 1 - sm(s * 2.5)));
  });
  updateBackbones();
  const posOf = (key, i) => (key === 'lead' ? P.pairs[i].S1.clone().add(P.pairs[i].off2) : P.pairs[i].S2.clone().add(P.pairs[i].off1));
  const axisX = (key, i) => (key === 'lead' ? 1 : -1) * REP_D * e(i);

  // 2. swap progress for primer bases (Pol I), from the joining clock
  R.jobs.forEach((jb) => jb.idx.forEach((i, s) => {
    (jb.key === 'lead' ? R.lead : R.lag)[i].swap = Math.min(Math.max((J - jb.start - s * POL1_STEP) / POL1_STEP, 0), 1);
  }));

  // 3. show each base: DNA pops in at tAdd; primer RNA pops in at tAdd and is later swapped for DNA
  const setNt = (g, k, pos) => {
    g.visible = k > 0.01;
    g.scale.setScalar(Math.max(0.001, k));
    g.position.copy(pos);
    g.userData.hbMat.opacity = 0.9 * k;
  };
  ['lead', 'lag'].forEach((key) => (key === 'lead' ? R.lead : R.lag).forEach((x) => {
    const born = sm((t - x.tAdd) / POP), pos = posOf(key, x.i);
    if (!x.primer) { setNt(x.dna, born, pos); return; }
    setNt(x.rna, born * (1 - sm(x.swap * 2)), pos);
    setNt(x.dna, sm(x.swap * 2 - 1), pos);
  }));

  // 4. backbone: one tube per covalently joined run of bases
  const joinedOf = (key) => {
    const jn = Array.from({ length: Math.max(N - 1, 0) }, (_, i) => key === 'lead' || R.lag[i].frag === R.lag[i + 1].frag);
    R.jobs.filter((jb) => jb.key === key).forEach((jb) => {
      if (J >= jb.start && jb.joinUp !== null) jn[jb.joinUp] = true;               // Pol I extends from the next fragment
      const swapped = jb.start + jb.idx.length * POL1_STEP;
      if (jb.nick !== null && J >= swapped - POL1_STEP * 0.5) jn[jb.nick] = J >= swapped + LIG_TIME; // nick, then sealed
    });
    return jn;
  };
  const shown = (x) => (x.rna && x.rna.visible && x.rna.scale.x > 0.5 ? x.rna : x.dna.visible && x.dna.scale.x > 0.5 ? x.dna : null);
  ['lead', 'lag'].forEach((key) => {
    const list = key === 'lead' ? R.lead : R.lag, jn = joinedOf(key), segs = [];
    let cur = [];
    list.forEach((x, i) => {
      const g = shown(x);
      if (!g || (cur.length && !jn[i - 1])) { if (cur.length) segs.push(cur); cur = []; }
      if (g) cur.push(g.localToWorld(g.userData.anchorLocal.clone()));
    });
    if (cur.length) segs.push(cur);
    const pool = R.pools[key];
    while (pool.length < segs.length) { const m = new THREE.Mesh(new THREE.BufferGeometry(), R.tubeMat); m.userData.shared = true; roots.normal.add(m); pool.push(m); }
    pool.forEach((m, k) => { m.geometry.dispose(); m.geometry = segs[k] && segs[k].length >= 2 ? tubeGeo(segs[k], 0.095) : new THREE.BufferGeometry(); });
  });

  // 5. enzymes beside the base they act on, on the outer side of their daughter helix
  const outside = (node, key, i, prev, k, gap, phase = 0) => {
    node.userData.cyc = phase; node.userData.active = true;
    const y = prev === null ? yAt(i) : yAt(prev) + (yAt(i) - yAt(prev)) * k;
    const sgn = key === 'lead' ? 1 : -1;
    node.position.set(axisX(key, i) + sgn * (R_P + gap), y, -0.45); // just behind the strand, so the new base stays in view
    node.rotation.set(0, sgn > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    node.visible = true;
  };
  const at = (node, key, i) => { node.position.copy(posOf(key, i)); node.visible = true; };
  Object.values(R.enz).forEach((n) => (n.visible = false));
  if (!joining) {
    const active = (list, step) => list.find((x) => t >= x.tAdd - 0.05 && t < x.tAdd + step);
    const lx = active(R.lead, 1);
    if (lx) {
      if (lx.primer) at(R.enz.primL, 'lead', lx.i);
      else outside(R.enz.pol3L, 'lead', lx.i, lx.i > 0 ? lx.i - 1 : null, sm((t - lx.tAdd + 0.05) / 0.3), ENZYMES.pol3.size * 0.22, Math.min(Math.max(t - lx.tAdd + 0.05, 0), 1));
    }
    const gx = active(R.lag, LAG_STEP + 0.3);
    if (gx) {
      if (gx.primer) at(R.enz.primG, 'lag', gx.i);
      else {
        const fr = R.frags[gx.frag], prev = gx.i + 1 <= fr.hi ? gx.i + 1 : null;
        outside(R.enz.pol3G, 'lag', gx.i, prev, sm((t - gx.tAdd + 0.05) / (LAG_STEP * 0.6)), ENZYMES.pol3.size * 0.22, Math.min(Math.max((t - gx.tAdd + 0.05) / LAG_STEP, 0), 1));
      }
    }
  } else {
    const jb = R.jobs.find((b) => J >= b.start - 0.4 && J < b.start + b.idx.length * POL1_STEP + (b.nick !== null ? LIG_TIME : 0));
    R.spark.material.opacity = 0;
    if (jb) {
      const swapped = jb.start + jb.idx.length * POL1_STEP;
      if (J < swapped) {
        const s = Math.min(Math.max(Math.floor((J - jb.start) / POL1_STEP), 0), jb.idx.length - 1);
        const prev = s > 0 ? jb.idx[s - 1] : null;
        outside(R.enz.pol1, jb.key, jb.idx[s], prev, sm((J - jb.start - s * POL1_STEP) / (POL1_STEP * 0.4)), ENZYMES.pol1.size * 0.25, Math.min(Math.max((J - jb.start - s * POL1_STEP) / POL1_STEP, 0), 1));
      } else if (jb.nick !== null) {
        const list = jb.key === 'lead' ? R.lead : R.lag;
        const a = shown(list[jb.nick]), b = shown(list[jb.nick + 1]);
        if (a && b) {
          const mid = a.localToWorld(a.userData.anchorLocal.clone()).add(b.localToWorld(b.userData.anchorLocal.clone())).multiplyScalar(0.5);
          R.enz.lig.position.copy(mid); R.enz.lig.visible = true;
          const k = (J - swapped) / LIG_TIME;
          R.enz.lig.scale.setScalar(1 + 0.15 * Math.sin(k * Math.PI * 4));
          if (k > 0.75) { R.spark.position.copy(mid); R.spark.lookAt(camera.position); R.spark.scale.setScalar(1 + (k - 0.75) * 8); R.spark.material.opacity = 1 - (k - 0.75) * 4; }
        }
      }
    }
  }

  ['pol3L', 'pol3G', 'pol1'].forEach((k) => { const n = R.enz[k]; if (n.visible) animateEnzyme(n, n.userData.cyc || 0, true); });

  // 6. helicase at the fork
  { // DnaB rides on the lagging-strand template (strand 1) just where the fork opens
    const f = Math.min(Math.max(t - 1.1, 0), N - 1.001), i0 = Math.floor(f), u = f - i0, i1 = Math.min(i0 + 1, N - 1);
    const pt = (i) => P.pairs[i].S1.clone().add(P.pairs[i].off1);
    const a = pt(i0), b = pt(i1);
    R.heli.position.copy(a).lerp(b, u);
    _ht.copy(b).sub(a); if (_ht.lengthSq() > 1e-6) R.heli.quaternion.setFromUnitVectors(_hy, _ht.normalize());
    animateHelicase(R.heli, t < N && R.playing);
  }
  R.heli.visible = t > -1 && t < N + 0.5;
  R.heli.children[0].visible = R.heli.visible && S.model === 'normal';
  R.tags.forEach((tg) => (tg.visible = S.model === 'normal' && t > 3));

  const count = (list) => list.filter((x) => shown(x)).length;
  const primersLeft = [...R.lead, ...R.lag].filter((x) => x.primer && x.swap < 1).length;
  $('#rep-count').textContent = `Bases added · leading ${count(R.lead)}/${N} · lagging ${count(R.lag)}/${N} · RNA primer bases left ${primersLeft}`;

  let phase = t < 1 ? 'unwind' : !joining ? 'copy' : J < R.jEnd ? 'join' : 'done';
  if (phase === 'done' && !R.done) { R.done = true; R.playing = false; $('#rep-play').textContent = 'Replay'; }
  if (phase !== R.phase) {
    R.phase = phase;
    setStatus({ unwind: 'DnaB helicase, a ring of six subunits, walks along one strand and unzips the helix',
      copy: 'Primase lays RNA primers; DNA polymerase III adds bases one by one, 5′ → 3′',
      join: 'DNA polymerase I replaces each RNA primer with DNA; DNA ligase seals the nick',
      done: 'Two DNA molecules, each half old and half new' }[phase], phase === 'done' ? 4000 : 0);
    renderReplication();
  }
}

/* ------------------------------------------------------------
   MODEL LOADING
------------------------------------------------------------ */
const MODEL_URL = window.DECODEX_MODELS || {}; // optional override of model locations
const gltfLoader = new GLTFLoader();

/* ------------------------------------------------------------
   BUILDER VIEW
   Base molecules are prepared offline (tools/prepare_bases.py):
   one coloured mesh each, real size, laid flat with the Watson-Crick
   edge on the +x side at x = 0. bases.json holds the donor and
   acceptor atoms used to draw the real hydrogen bonds.
------------------------------------------------------------ */
const BASE_FILES = {
  A: MODEL_URL.A || 'models/base-adenine.glb',
  T: MODEL_URL.T || 'models/base-thymine.glb',
  G: MODEL_URL.G || 'models/base-guanine.glb',
  C: MODEL_URL.C || 'models/base-cytosine.glb',
  U: MODEL_URL.U || 'models/base-uracil.glb',
};
const BASE_META_FILE = MODEL_URL.meta || 'models/bases.json';
const ELEM = { N: 0x4f6bff, O: 0xff3b3b, H: 0xf1f5f9 };
const CAP = 12;
const bAngle = (s, u) => ((CAP - 1) / 2 - u) * TWIST + (s === 2 ? PHI : 0);
const bY = (u) => ((CAP - 1) / 2 - u) * RISE;
let META = null;

/* Copy a (possibly quantized) GLB mesh into plain float attributes in its own frame */
function moleculeGeometry(scene3) {
  scene3.updateMatrixWorld(true);
  let mesh = null;
  scene3.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  const g = mesh.geometry, n = g.attributes.position.count;
  const P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), C3 = new Float32Array(n * 3);
  const v = new V3(), nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(mesh.matrixWorld); P3.set([v.x, v.y, v.z], i * 3);
    v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); N3.set([v.x, v.y, v.z], i * 3);
    c.fromBufferAttribute(g.attributes.color, i); C3.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P3, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N3, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(C3, 3));
  geo.setIndex(Array.from({ length: g.index.count }, (_, i) => g.index.getX(i)));
  return geo;
}

/* A real base molecule placed in a nucleotide frame (origin at sugar, +x to partner) */
function moleculeMesh(base) {
  const m = new THREE.Mesh(B.geo[base], molMat);
  m.userData.shared = true;
  m.position.x = HALF;
  return m;
}
const glycoPoint = (base) => new V3(...META[base].glyco).add(new V3(HALF, 0, 0));

const B = {
  geo: null, loading: null, pairs: [], pending: null, mistakes: 0, auto: false,
  busy: false, anims: [], guide: null, marker: null, bb: null, log: '',
};
const molMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.02, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff) });

function loadBases() {
  if (B.geo) return Promise.resolve(B.geo);
  if (B.loading) return B.loading;
  const keys = Object.keys(BASE_FILES);
  const done = {};
  const tick = () => showLoader(true, Object.keys(done).length / (keys.length + 1), 'Loading nucleotides');
  const bases = keys.map((k) => new Promise((res, rej) => {
    gltfLoader.load(BASE_FILES[k], (g) => { done[k] = moleculeGeometry(g.scene); tick(); res(); }, undefined, rej);
  }));
  const meta = fetch(BASE_META_FILE).then((r) => r.json()).then((j) => { META = j; });
  const backbone = new Promise((res, rej) => {
    gltfLoader.load(BACKBONE_FILE, (g) => { B.straight = straightStrands(g.scene); done.backbone = true; tick(); res(); }, undefined, rej);
  });
  B.loading = Promise.all([...bases, backbone, meta]).then(() => { delete done.backbone; B.geo = done; showLoader(false); return done; })
    .catch((e) => { showLoader(true, 0, 'Could not load the nucleotides. Check the connection and try again.'); B.loading = null; throw e; });
  showLoader(true, 0, 'Loading nucleotides');
  return B.loading;
}

/* ---- Backbone from the DNA fragment model ----
   The file holds each strand straightened (x = arc length, y = radial
   offset, z = binormal offset; see tools/extract_backbone.py).
   Here every vertex is bent onto the builder helix, so the real
   sugar-phosphate beads follow the exact B-DNA path. */
const BACKBONE_FILE = MODEL_URL.backbone || 'models/backbone-fragment.glb';
const ARC = Math.hypot(R_P * TWIST, RISE); // backbone length per base pair (nm)
const U0 = -0.6, UEND = CAP - 0.4;
const BB_THICK = 0.55; // slims the beads so the bases stay readable

function straightStrands(root) {
  root.updateMatrixWorld(true);
  const out = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    const key = /2/.test(o.name) ? 2 : 1;
    const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal;
    const P3 = new Float32Array(pos.count * 3), N3 = new Float32Array(pos.count * 3);
    const v = new V3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); P3.set([v.x, v.y, v.z], i * 3);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); N3.set([v.x, v.y, v.z], i * 3);
    }
    out[key] = { P3, N3, index: Uint32Array.from({ length: g.index.count }, (_, i) => g.index.getX(i)) };
  });
  return out;
}

function bendStrand(src, sn) {
  const n = src.P3.length / 3;
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3);
  const C = new V3(), T = new V3(), N = new V3(), Bn = new V3(), p = new V3(), q = new V3();
  for (let i = 0; i < n; i++) {
    const s0 = src.P3[i * 3], a = src.P3[i * 3 + 1] * BB_THICK, b = src.P3[i * 3 + 2] * BB_THICK;
    const u = U0 + s0 / ARC, ang = bAngle(sn, u);
    const cs = Math.cos(ang), sn_ = Math.sin(ang);
    C.set(R_P * cs, bY(u), -R_P * sn_);
    T.set(R_P * TWIST * sn_, -RISE, R_P * TWIST * cs).normalize();
    N.set(cs, 0, -sn_);
    Bn.crossVectors(T, N);
    p.copy(C).addScaledVector(N, a).addScaledVector(Bn, b);
    P.set([p.x, p.y, p.z], i * 3);
    q.set(0, 0, 0).addScaledVector(T, src.N3[i * 3]).addScaledVector(N, src.N3[i * 3 + 1]).addScaledVector(Bn, src.N3[i * 3 + 2]).normalize();
    Nn.set([q.x, q.y, q.z], i * 3);
  }
  const pos = new THREE.BufferAttribute(P, 3), nor = new THREE.BufferAttribute(Nn, 3), idx = new THREE.BufferAttribute(src.index, 1);
  const make = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setIndex(idx); return g; };
  // arc length of each triangle (triangles are pre-sorted by it)
  const triS = new Float32Array(src.index.length / 3);
  for (let t = 0; t < triS.length; t++) {
    triS[t] = (src.P3[src.index[t * 3] * 3] + src.P3[src.index[t * 3 + 1] * 3] + src.P3[src.index[t * 3 + 2] * 3]) / 3;
  }
  return { solid: make(), ghost: make(), triS };
}

function trisUpTo(triS, s) {
  let lo = 0, hi = triS.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (triS[m] <= s) lo = m + 1; else hi = m; }
  return lo * 3;
}

/* Ghost backbone showing where the strands will go, plus the growing solid one */
function buildGuide() {
  const root = roots.builder;
  const g = new THREE.Group();
  B.bb = {};
  [1, 2].forEach((sn) => {
    const bent = bendStrand(B.straight[sn] || B.straight[1], sn);
    const col = sn === 1 ? HEX.coding : HEX.template;
    bent.ghost.setDrawRange(0, trisUpTo(bent.triS, (UEND - U0) * ARC));
    const ghost = new THREE.Mesh(bent.ghost, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.09, depthWrite: false }));
    const solid = new THREE.Mesh(bent.solid, pmat(col, { roughness: 0.38, clearcoat: 0.5, surf: false }));
    bent.solid.setDrawRange(0, 0);
    ghost.userData.shared = solid.userData.shared = true;
    g.add(ghost);
    root.add(solid);
    B.bb[sn] = { mesh: solid, triS: bent.triS, cur: 0, target: 0 };
  });
  B.guide = g;
  root.add(g);
  const marker = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
  B.marker = marker;
  root.add(marker);
  [[1, -0.9, "5′"], [1, CAP - 0.1, "3′"], [2, -0.9, "3′"], [2, CAP - 0.1, "5′"]].forEach(([s, u, t]) => {
    const l = cssLabel(t, 'lbl-end', CSSC(s === 1 ? HEX.coding : HEX.template));
    l.position.copy(polar(R_P + 0.35, bAngle(s, u), bY(u)));
    l.userData.cat = 'bend';
    root.add(l);
  });
}

/* A nucleotide whose base is the real molecule */
function builderNucleotide(base, s, i) {
  const Sp = polar(R_S, bAngle(s, i), bY(i));
  const partner = polar(R_S, bAngle(3 - s, i), bY(i));
  const q = frameQuat(new V3().subVectors(partner, Sp));
  const inv = q.clone().invert();
  const g = new THREE.Group();
  g.position.copy(Sp); g.quaternion.copy(q);
  const bbMat = pmat(s === 1 ? HEX.coding : HEX.template, { roughness: 0.45 });
  // glycosidic link from the backbone bead to the base
  const anchor = polar(R_P, bAngle(s, i), bY(i)).sub(Sp).applyQuaternion(inv);
  g.add(rod(anchor, new V3(), 0.04, bbMat));
  const mol = moleculeMesh(base);
  g.add(mol);
  g.add(rod(new V3(), glycoPoint(base), 0.03, bbMat));
  const label = cssLabel(base, 'lbl-base', CSSC(HEX[base]));
  label.position.set(HALF + META[base].xmin / 2, 0, 0.2);
  label.userData.cat = 'blabel';
  label.visible = false;
  g.add(label);
  g.userData = { base, s, i, home: g.position.clone(), label, mol };
  return g;
}

/* Grow each backbone to cover the nucleotides placed so far */
function builderTubes() {
  if (!B.bb) return;
  const done = B.pairs.length;
  const n1 = done + (B.pending ? 1 : 0);
  [[1, n1], [2, done]].forEach(([sn, n]) => {
    B.bb[sn].target = n < 1 ? 0 : (Math.min(n - 1 + 0.45, UEND) - U0) * ARC;
  });
}

function placeMarker() {
  const i = B.pairs.length;
  if (i >= CAP) { B.marker.visible = false; return; }
  const s = B.pending ? 2 : 1;
  const p = polar(R_S - 0.25, bAngle(s, i), bY(i));
  B.marker.visible = S.model === 'builder';
  B.marker.position.copy(p);
  B.marker.rotation.set(Math.PI / 2, 0, 0);
  B.marker.material.color.setHex(s === 1 ? HEX.coding : HEX.template);
}

function animate(dur, update, done) { B.anims.push({ t: 0, dur, update, done }); }
const outward = (g) => new V3(g.userData.home.x, 0, g.userData.home.z).normalize();

function flyIn(g, after) {
  const home = g.userData.home.clone();
  const from = home.clone().addScaledVector(outward(g), 2.6).add(new V3(0, 0.6, 0));
  const q1 = g.quaternion.clone();
  const q0 = q1.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, 1.4));
  g.position.copy(from);
  animate(0.7, (e) => {
    const k = sm(e);
    g.position.lerpVectors(from, home, k);
    g.quaternion.slerpQuaternions(q0, q1, k);
    g.scale.setScalar(0.5 + 0.5 * k);
  }, after);
}

function bounceAway(g, after) {
  const home = g.userData.home.clone();
  const out = outward(g);
  const from = home.clone().addScaledVector(out, 2.6).add(new V3(0, 0.6, 0));
  const near = home.clone().addScaledVector(out, 0.55);
  g.position.copy(from);
  animate(0.55, (e) => { g.position.lerpVectors(from, near, sm(e)); g.scale.setScalar(0.5 + 0.5 * sm(e)); }, () => {
    animate(0.5, (e) => { g.position.copy(near).addScaledVector(out, Math.sin(e * Math.PI * 6) * 0.12 * (1 - e)); }, () => {
      animate(0.5, (e) => { g.position.lerpVectors(near, from, sm(e)); g.scale.setScalar(Math.max(0.001, 1 - e)); }, after);
    });
  });
}

/* Watson-Crick hydrogen bonds between named atoms: [purine atom, pyrimidine atom] */
const WC_PAIRS = { AT: [['N6', 'O4'], ['N1', 'N3']], GC: [['O6', 'N4'], ['N1', 'N3'], ['N2', 'O2']] };
function wcBonds(b1, b2) {
  const pur = isPurine(b1) ? b1 : b2, pyr = isPurine(b1) ? b2 : b1;
  const list = WC_PAIRS[pur === 'A' ? 'AT' : 'GC'];
  const atom = (b, n) => META[b].wc.find((w) => w.atom === n);
  return list.map(([x, y]) => ({ pur, pyr, a: atom(pur, x), b: atom(pyr, y) }));
}
function bondText(b1, b2) {
  return wcBonds(b1, b2).map(({ a, b }) => (a.role === 'donor' ? `${a.atom}–H···${b.atom}` : `${a.atom}···H–${b.atom}`)).join(', ');
}
const dashMatH = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const donorMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.45, depthWrite: false });
const accMat = new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.45, depthWrite: false });
const haloGeo = new THREE.SphereGeometry(0.042, 16, 12);
function dashedLine(a, b, mat, g) {
  const d = b.clone().sub(a), L = d.length(), n = Math.max(2, Math.round(L / 0.07));
  const q = new THREE.Quaternion().setFromUnitVectors(new V3(1, 0, 0), d.clone().normalize());
  for (let k = 0; k < n; k += 1) {
    if (k % 2) continue;
    const m = new THREE.Mesh(dashGeo, mat);
    m.position.copy(a).addScaledVector(d, (k + 0.5) / n);
    m.quaternion.copy(q);
    m.scale.set(L / n / 0.055, 1, 1);
    g.add(m);
  }
}

function addHBonds(pair) {
  const hb = new THREE.Group();
  hb.userData.mats = [];
  const molOf = { [pair.b1]: pair.g1.userData.mol, [pair.b2]: pair.g2.userData.mol };
  const world = (mol, p) => mol.localToWorld(new V3(...p));
  pair.g1.updateMatrixWorld(true); pair.g2.updateMatrixWorld(true);
  wcBonds(pair.b1, pair.b2).forEach(({ pur, pyr, a, b }) => {
    const [don, dMol, acc, aMol] = a.role === 'donor' ? [a, molOf[pur], b, molOf[pyr]] : [b, molOf[pyr], a, molOf[pur]];
    const h = world(dMol, don.h), x = world(aMol, acc.pos);
    dashedLine(h, x, dashMatH, hb);
    const hd = new THREE.Mesh(haloGeo, donorMat); hd.position.copy(h); hb.add(hd);
    const ha = new THREE.Mesh(haloGeo, accMat); ha.position.copy(x); hb.add(ha);
  });
  hb.traverse((o) => { if (o.isMesh) o.userData.shared = true; });
  hb.visible = S.hbonds;
  hb.scale.setScalar(1);
  roots.builder.add(hb);
  pair.hb = hb;
}

function mismatchReason(a, b) {
  if (isPurine(a) && isPurine(b)) return `${NAME[a]} and ${NAME[b]} are both purines. Two double rings are too wide for the 2 nm helix.`;
  if (!isPurine(a) && !isPurine(b)) return `${NAME[a]} and ${NAME[b]} are both pyrimidines. Two single rings leave a gap too wide for hydrogen bonds.`;
  const wob = (a + b === 'GT' || a + b === 'TG') ? ' (G–T can form a weak "wobble" pair, but it bends the helix and cells repair it.)' : '';
  return `${NAME[a]} and ${NAME[b]} fit in width, but their hydrogen-bond donors and acceptors do not match the Watson–Crick pattern.${wob}`;
}

function chooseBase(base) {
  if (B.busy || !B.geo || S.model !== 'builder' || !['A', 'T', 'G', 'C'].includes(base)) return;
  const i = B.pairs.length;
  if (i >= CAP) { B.log = 'The strand is full. Undo, clear, or send it to the Normal view.'; renderBuilder(); return; }
  B.busy = true;
  if (!B.pending) {
    const g = builderNucleotide(base, 1, i);
    roots.builder.add(g);
    applyVisibility();
    const lab = cssLabel(base, 'lbl-seq', CSSC(HEX[base])); lab.userData.cat = 'bpair'; g.add(lab);
    g.userData.seqLab = lab;
    B.pending = { b1: base, g1: g, i };
    B.log = `${NAME[base]} joined the coding strand.`;
    builderTubes();
    flyIn(g, () => {
      B.busy = false;
      if (B.auto) chooseBase(COMP[base]);
      else { placeMarker(); renderBuilder(); }
    });
    placeMarker();
    renderBuilder();
    return;
  }
  const b1 = B.pending.b1;
  const g = builderNucleotide(base, 2, i);
  roots.builder.add(g);
  applyVisibility();
  if (COMP[b1] === base) {
    const pair = { i, b1, b2: base, g1: B.pending.g1, g2: g };
    const lab2 = cssLabel(base, 'lbl-seq', CSSC(HEX[base])); lab2.userData.cat = 'bpair'; g.add(lab2);
    g.userData.seqLab = lab2;
    B.pairs.push(pair);
    B.pending = null;
    B.log = `${b1}–${base} paired with ${hBonds(b1)} hydrogen bonds: ${bondText(b1, base)}.`;
    builderTubes();
    placeMarker();
    renderBuilder();
    flyIn(g, () => { addHBonds(pair); B.busy = false; renderBuilder(); });
  } else {
    B.mistakes++;
    B.log = `${b1}–${base} cannot pair. ${mismatchReason(b1, base)}`;
    setStatus(`${b1}–${base} does not pair`, 1800);
    renderBuilder();
    bounceAway(g, () => { roots.builder.remove(g); clearGroup(g); B.busy = false; });
  }
}

function builderUndo() {
  if (B.busy) return;
  if (B.pending) {
    roots.builder.remove(B.pending.g1); clearGroup(B.pending.g1);
    B.pending = null;
  } else if (B.pairs.length) {
    const p = B.pairs.pop();
    [p.g1, p.g2, p.hb].forEach((o) => { if (o) { roots.builder.remove(o); clearGroup(o); } });
  }
  B.log = '';
  builderTubes(); placeMarker(); renderBuilder();
}

function builderClear() {
  if (B.busy) return;
  while (B.pairs.length || B.pending) builderUndo();
  B.mistakes = 0;
  renderBuilder();
}

function builderSeq() { return B.pairs.map((p) => p.b1).join(''); }

function renderBuilder() {
  const n = B.pairs.length;
  const step = B.pending ? 2 : 1;
  const prompt = n >= CAP ? 'Strand complete'
    : step === 1 ? `Pair ${n + 1} of ${CAP} · pick a base`
      : `Pick the partner for ${B.pending.b1}`;
  $('#tray-prompt').textContent = prompt;
  $$('#tray .nuc').forEach((b) => (b.disabled = n >= CAP || !B.geo));
  const seq1 = B.pairs.map((p) => tag(p.b1)).join('') + (B.pending ? tag(B.pending.b1) : '');
  const seq2 = B.pairs.map((p) => tag(p.b2)).join('');
  $('#b-strands').innerHTML = `<span class="tag">5′</span>${seq1 || '<span class="muted">·</span>'} 3′<br><span class="tag">3′</span>${seq2 || '<span class="muted">·</span>'} 5′`;
  $('#b-stats').innerHTML = `<div><b>${n}</b><span>pairs</span></div><div><b>${B.pairs.filter((p) => hBonds(p.b1) === 3).length}</b><span>G–C</span></div><div><b>${B.pairs.reduce((a, p) => a + hBonds(p.b1), 0)}</b><span>H-bonds</span></div><div><b>${B.mistakes}</b><span>mismatches</span></div>`;
  $('#b-log').textContent = B.log || 'Tap a round base button under the helix. Its partner must be complementary.';
  $('#b-send').disabled = n < 6;
  $('#b-undo').disabled = !n && !B.pending;
  $('#b-auto').classList.toggle('on', B.auto);
  $('#b-auto').setAttribute('aria-pressed', B.auto);
}

function stepBuilder(dt) {
  if (B.bb) [1, 2].forEach((sn) => {
    const b = B.bb[sn];
    if (Math.abs(b.target - b.cur) < 1e-3) return;
    b.cur += (b.target - b.cur) * Math.min(1, dt * 5);
    if (Math.abs(b.target - b.cur) < 0.005) b.cur = b.target;
    b.mesh.geometry.setDrawRange(0, trisUpTo(b.triS, b.cur));
  });
  if (B.marker && B.marker.visible) {
    const k = 1 + 0.12 * Math.sin(performance.now() / 260);
    B.marker.scale.setScalar(k);
  }
  for (let j = B.anims.length - 1; j >= 0; j--) {
    const a = B.anims[j];
    a.t = Math.min(1, a.t + dt / a.dur);
    a.update(a.t);
    if (a.t >= 1) { B.anims.splice(j, 1); if (a.done) a.done(); }
  }
}

async function enterBuilder() {
  try { await loadBases(); } catch (e) { return; }
  if (!B.guide) buildGuide();
  builderTubes();
  placeMarker();
  renderBuilder();
}

/* ------------------------------------------------------------
   VIEWS
------------------------------------------------------------ */
const MODES = {
  helix: { title: 'Double Helix', root: 'normal' },
  replication: { title: 'Replication', root: 'normal' },
  transcription: { title: 'Transcription & Translation', root: 'normal' },
  builder: { title: 'Builder', root: 'builder' },
};
const VIEWS = {
  normal: { title: 'Normal View', sub: 'Tap any base pair to inspect it' },
  builder: { title: 'Builder View', sub: 'Choose each nucleotide and attach it' },
};
const ORDER = ['helix', 'replication', 'transcription', 'builder'];

/* Modes share scenes: Helix, Replication and Transcription use the helix scene */
async function switchMode(mode, opts = {}) {
  S.mode = mode;
  document.body.dataset.mode = mode;
  $$('#model-switch button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  $$('.model-card').forEach((c) => c.classList.toggle('on', c.dataset.mode === mode));
  $('#view-title').textContent = MODES[mode].title;
  $$('[data-views]').forEach((b) => (b.disabled = !b.dataset.views.split(' ').includes(mode)));
  if (mode !== 'replication') stopReplication(false);
  if (mode !== 'transcription') stopTranscription(false);
  if (mode !== 'helix') setStrand('both');
  if (mode !== 'helix') { S.dims = false; $('#t-dims').classList.remove('on'); }
  const proc = mode === 'replication' || mode === 'transcription';
  if (proc) { clearFocus(false); if (window.matchMedia('(min-width: 861px)').matches) showTab('transcribe'); }
  else if ($('.tab[data-tab="transcribe"]').classList.contains('on')) showTab('inspect');
  await switchModel(MODES[mode].root);
  if (opts.autostart === false || S.mode !== mode) return;
  if (mode === 'replication' && !S.rep) startReplication();
  if (mode === 'transcription' && !S.tx) startTranscription();
}
function setStrand(st) {
  S.strand = st;
  $$('#strand-seg button').forEach((b) => b.classList.toggle('on', b.dataset.strand === st));
  if (st !== 'both') clearFocus(false);
  applyVisibility();
}

async function switchModel(key) {
  S.model = key;
  document.body.dataset.view = key;
  if (key !== 'normal') clearFocus(false);
  updateRail();
  hideTip();
  Object.keys(roots).forEach((k) => { if (roots[k]) roots[k].visible = k === key; });
  applyVisibility();
  updateLegend();
  applyRotate();
  if (key === 'builder') { await enterBuilder(); if (S.model !== key) return; }
  fitView(true);
}

function applyRotate() {
  controls.autoRotate = S.rotate;
  $('#t-rotate').classList.toggle('on', S.rotate);
}

let fitAnim = null;
function fitView(animate) {
  const root = roots[S.model];
  if (!root) return;
  const box = new THREE.Box3();
  if (S.model === 'normal') {
    box.setFromObject(P.tubes[1]).union(new THREE.Box3().setFromObject(P.tubes[2]));
    if (S.tx) box.expandByPoint(new V3(MRNA_X + 0.8, 0, 0));
    if (S.tl) box.expandByPoint(new V3(MRNA_X + 4.6, yAt(-1), 0)).expandByPoint(new V3(MRNA_X + 4.6, yAt(N), 0));
    if (S.rep) box.expandByPoint(new V3(REP_D + 3.4, 0, 0)).expandByPoint(new V3(-REP_D - 3.4, 0, 0));
  } else if (S.model === 'builder') {
    if (!B.guide) return;
    for (let u = U0; u <= UEND; u += 0.5) [1, 2].forEach((sn) => box.expandByPoint(polar(R_P + 0.3, bAngle(sn, u), bY(u))));
  } else box.setFromObject(root);
  const size = box.getSize(new V3()), ctr = box.getCenter(new V3());
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const bld = S.model === 'builder';
  const h = size.y * (bld ? 1.5 : 1.3), w = Math.max(size.x, size.z) * 1.3;
  ctr.y -= size.y * (bld ? 0.16 : 0.035);
  const dist = Math.max(h / 2 / Math.tan(fov / 2), w / 2 / (Math.tan(fov / 2) * camera.aspect)) + Math.max(size.x, size.z) / 2;
  const dir = (S.model === 'builder' ? new V3(0.3, 0.62, 1) : new V3(0.32, 0.14, 1)).normalize();
  const to = ctr.clone().addScaledVector(dir, dist);
  if (!animate) { camera.position.copy(to); controls.target.copy(ctr); return; }
  fitAnim = { t: 0, p0: camera.position.clone(), p1: to, c0: controls.target.clone(), c1: ctr };
}

/* ------------------------------------------------------------
   UI: overlays, legend, panel
------------------------------------------------------------ */
let statusTimer = 0;
/* Status card: one line when collapsed; tap to read the whole message. The chevron appears only
   when the message is longer than one line. The open/closed choice is kept between messages. */
let statusOpen = false;
function fitStatus() {
  const el = $('#status'), txt = el.querySelector('.st-text');
  if (!txt) return;
  el.classList.remove('open');
  const long = txt.scrollWidth > txt.clientWidth + 1;
  el.classList.toggle('long', long);
  el.classList.toggle('open', long && statusOpen);
  el.setAttribute('aria-expanded', String(long && statusOpen));
}
function setStatus(msg, ms) {
  const el = $('#status');
  clearTimeout(statusTimer);
  if (!msg) { el.classList.remove('show'); return; }
  if (!el.querySelector('.st-text')) {
    el.innerHTML = '<span class="st-text"></span><svg class="st-more" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    el.setAttribute('role', 'button'); el.tabIndex = 0;
    const flip = () => { if (!el.classList.contains('long')) return; statusOpen = !statusOpen; fitStatus(); };
    el.onclick = flip;
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); flip(); } };
    new ResizeObserver(() => fitStatus()).observe(el.parentElement);
  }
  el.querySelector('.st-text').textContent = msg;
  el.classList.add('show');
  fitStatus();
  if (ms) statusTimer = setTimeout(() => el.classList.remove('show'), ms);
}
function showLoader(on, f = 0, text = '') {
  $('#loader').hidden = !on;
  $('#loader-fill').style.width = Math.round(f * 100) + '%';
  if (text) $('#loader-text').textContent = text;
}

function updateLegend() {
  const el = $('#legend');
  el.classList.toggle('proc', S.model === 'normal');
  const row = (sw, t) => `<div class="row">${sw}<span>${t}</span></div>`;
  const sq = (c) => `<span class="sw" style="background:${CSSC(c)}"></span>`;
  const ln = (c) => `<span class="ln" style="background:${CSSC(c)}"></span>`;
  const ball = (c) => `<span class="ball" style="background:${CSSC(c)}"></span>`;
  let h = '';
  if (S.model === 'normal') {
    h = row(sq(HEX.A), 'Adenine') + row(sq(HEX.T), 'Thymine') + row(sq(HEX.G), 'Guanine') + row(sq(HEX.C), 'Cytosine') +
      (S.tx ? row(sq(HEX.U), 'Uracil') : '') +
      row(ln(HEX.coding), 'Coding strand') + row(ln(HEX.template), 'Template strand') +
      (S.tx ? row(ln(HEX.mrna), 'mRNA') : '') +
      (S.rep ? row(ln(HEX.newdna), 'New DNA strand') + row(sq(HEX.mrna), 'RNA primer (U in place of T)') + row(ball(0xf472b6), 'Primase') + row(ball(0xa3e635), 'DNA ligase') : '') +
      (S.tl ? row(ball(0x34d399), 'Methionine (start)') + row(ball(0xa5b4fc), 'Amino acid') + row(sq(0xfda4af), 'tRNA') : '');
  } else if (S.model === 'builder') {
    h = '<div class="ttl">Carbon by base</div>' + row(sq(HEX.A), 'Adenine') + row(sq(HEX.T), 'Thymine') + row(sq(HEX.G), 'Guanine') + row(sq(HEX.C), 'Cytosine') +
      '<div class="ttl">Other atoms</div>' + row(ball(ELEM.N), 'Nitrogen') + row(ball(ELEM.O), 'Oxygen') + row(ball(ELEM.H), 'Hydrogen') +
      '<div class="ttl">Hydrogen bonds</div>' + row(ball(0x60a5fa), 'Donor hydrogen') + row(ball(0xf87171), 'Acceptor atom');
  }
  el.innerHTML = h;
}

const tag = (b, i, sel, mut) => `<b class="b-${b}${sel ? ' sel' : ''}${mut ? ' mut' : ''}">${b}</b>`;
const mutated = (i) => S.orig.length === S.seq.length && S.orig[i] !== S.seq[i];
function renderStrands() {
  const s = S.seq;
  const top = [...s].map((b, i) => tag(b, i, i === S.sel, mutated(i))).join('');
  const bot = [...s].map((b, i) => tag(COMP[b], i, i === S.sel, mutated(i))).join('');
  $('#strands').innerHTML = `<span class="tag">5′</span>${top} 3′<br><span class="tag">3′</span>${bot} 5′`;
}

function renderPairCard() {
  const el = $('#pair-card');
  if (S.sel < 0 || S.sel >= N) {
    el.innerHTML = '<div class="empty">Tap a base pair in the helix to see its bases, ring type and hydrogen bonds.</div>';
    return;
  }
  const i = S.sel, b1 = S.seq[i], b2 = COMP[b1], n = hBonds(b1);
  const fr = frameInfo(S.seq, i);
  const where = fr.where === 'in' ? `codon ${fr.k + 1}, base ${fr.pos + 1}` : fr.where === 'before' ? 'before the start codon' : fr.where === 'none' ? 'no start codon' : 'after the stop codon';
  const kind = (b) => (isPurine(b) ? 'purine, double ring' : 'pyrimidine, single ring');
  el.innerHTML = `
    <div class="pair-top"><div class="card-h" style="margin:0">Base pair ${b1}–${b2}</div><span class="pos">${i + 1} of ${N}</span></div>
    <div class="pair-vis">
      <span class="bl" style="background:${CSSC(HEX[b1])}">${b1}</span>
      <span class="hb">${'<i></i>'.repeat(n)}</span>
      <span class="bl" style="background:${CSSC(HEX[b2])}">${b2}</span>
    </div>
    <dl class="pair-meta">
      <dt>Coding</dt><dd>${NAME[b1]} (${kind(b1)})</dd>
      <dt>Template</dt><dd>${NAME[b2]} (${kind(b2)})</dd>
      <dt>H-bonds</dt><dd>${n} hydrogen bonds</dd>
      <dt>mRNA</dt><dd>${toRNA(b1)} · ${where}</dd>
    </dl>
    <div class="mut-box">
      <div class="mut-h">Mutate this base</div>
      <div class="mut-row">${['A', 'T', 'G', 'C'].map((b) => `<button class="nuc sm${b === b1 ? ' on' : ''}" data-mut="${b}" style="--c:${CSSC(HEX[b])}" aria-label="Change to ${NAME[b]}" data-tip="${NAME[b]}">${b}</button>`).join('')}</div>
      ${mutCard(i)}
    </div>`;
}
function mutCard(i) {
  const m = S.lastMut;
  const restore = S.seq !== S.orig ? '<button class="btn ghost wide" id="mut-restore">Restore original sequence</button>' : '';
  if (!m || m.i !== i) return restore;
  const cls = { Silent: 'ok', 'Outside the gene': 'ok', Missense: 'warn', 'New start codon': 'warn', Nonsense: 'bad', 'Stop lost': 'bad', 'Start lost': 'bad', 'No protein': 'bad' }[m.type] || '';
  return `<div class="mut-fx ${cls}"><b>${m.type}</b>${m.c0 ? `<span class="mono">Codon ${m.codon}: ${m.c0} → ${m.c1} · ${m.a0} → ${m.a1}</span>` : ''}<span>${m.text}</span></div>${restore}`;
}

function renderComposition() {
  const s = S.seq, n = s.length, cnt = { A: 0, T: 0, G: 0, C: 0 };
  [...s].forEach((b) => { cnt[b]++; cnt[COMP[b]]++; });
  const tot = 2 * n, pct = (b) => (100 * cnt[b]) / tot;
  $('#comp').innerHTML = ['A', 'T', 'G', 'C'].map((b) => `
    <div class="bar-row"><span class="b-${b}">${NAME[b]}</span>
      <div class="bar"><span style="width:${pct(b)}%;background:${CSSC(HEX[b])}"></span></div>
      <span class="v">${pct(b).toFixed(1)}%</span></div>`).join('');
  const gc = pct('G') + pct('C');
  const pur = cnt.A + cnt.G, pyr = cnt.T + cnt.C;
  $('#chargaff').innerHTML = `
    <div><span class="ok">A = T</span> ${pct('A').toFixed(1)}% = ${pct('T').toFixed(1)}%</div>
    <div><span class="ok">G = C</span> ${pct('G').toFixed(1)}% = ${pct('C').toFixed(1)}%</div>
    <div>Purines : pyrimidines = ${pur} : ${pyr} (1 : 1)</div>
    <div>GC content ${gc.toFixed(1)}% · ${n} bp · ${(n / BP_PER_TURN).toFixed(1)} turns</div>`;
}

function renderTranscription() {
  const s = S.seq, rna = toRNA(s);
  const made = S.tx ? Math.max(0, Math.min(N, Math.floor(S.tx.p + 0.4))) : 0;
  const shown = S.tx && S.tx.done ? N : made;
  const mr = [...rna].map((b, i) => (i < shown ? tag(b) : '<b class="ph">·</b>')).join('');
  $('#tx-lines').innerHTML =
    `<span class="tag">Coding</span>5′ ${[...s].map((b) => tag(b)).join('')} 3′<br>` +
    `<span class="tag">Template</span>3′ ${[...s].map((b) => tag(COMP[b])).join('')} 5′<br>` +
    `<span class="tag">mRNA</span>5′ ${mr} 3′`;
  const ph = S.tx ? S.tx.phase : null;
  const order = ['init', 'elong', 'term'];
  $$('#steps li').forEach((li) => {
    const k = order.indexOf(li.dataset.step), cur = order.indexOf(ph);
    li.classList.toggle('now', !!S.tx && k === cur && !S.tx.done);
    li.classList.toggle('done', !!S.tx && (k < cur || S.tx.done));
  });
}

function renderTranslation() {
  const rna = toRNA(S.seq), L = S.tl;
  const list = codonList();
  const made = L ? L.beads.length : 0;
  const reading = L && !L.done ? Math.min(Math.floor(L.t / TL_PER), L.codons.length - 1) : -1;
  $('#codons').innerHTML = !list ? '<span class="muted small">No AUG start codon in this mRNA.</span>' : list.map((c, j) => {
    const cls = c.c === 'AUG' && j === 0 ? 'start' : c.aa === '*' ? 'stop' : '';
    const pending = L && j >= made && !(c.aa === '*' && L.done) ? ' pending' : '';
    return `<div class="codon ${cls}${pending}${j === reading ? ' now' : ''}"><div class="c">${c.c}</div><div class="ac">${anticodon(c.c)}</div><div class="aa">${AA3[c.aa]}</div></div>`;
  }).join('');
  const lead = list ? rna.indexOf('AUG') : -1;
  $('#protein').textContent = !list ? '—' : (L ? L.beads.slice().reverse().map((b) => b.children[0].element.textContent).join('–') : list.filter((c) => c.aa !== '*').map((c) => AA3[c.aa]).join('–')) || '…';
  $('#tl-note').textContent = !list ? '' : lead > 0 ? `Reading starts at the first AUG (base ${lead + 1}).` : 'Reading starts at AUG, then 3 bases at a time.';
  const ph = L ? L.phase : null, order = ['init', 'elong', 'term'];
  $$('#tl-steps li').forEach((li) => {
    const k = order.indexOf(li.dataset.step), cur = order.indexOf(ph);
    li.classList.toggle('now', !!L && k === cur && !L.done);
    li.classList.toggle('done', !!L && (k < cur || L.done));
  });
}
function renderReplication() {
  const R = S.rep, ph = R ? (R.phase === 'join' ? 'ligase' : R.phase) : null, order = ['unwind', 'copy', 'ligase', 'done'];
  $$('#rep-steps li').forEach((li) => {
    const k = order.indexOf(li.dataset.step), cur = order.indexOf(ph);
    li.classList.toggle('now', !!R && k === cur && !R.done);
    li.classList.toggle('done', !!R && (k < cur || R.done));
  });
}
function updateRail() {
  const tl = $('#t-tl');
  tl.disabled = S.mode !== 'transcription' || !(S.tx && S.tx.done);
}
function renderAll() { renderStrands(); renderPairCard(); renderComposition(); renderTranscription(); renderTranslation(); renderReplication(); }

/* ------------------------------------------------------------
   PICKING
------------------------------------------------------------ */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tip = $('#tooltip');
function pickAt(e) {
  if (S.model !== 'normal') return -1;
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(P.pick.filter((o) => o.parent.visible), false)[0];
  return hit ? hit.object.userData.pair : -1;
}
function hideTip() { tip.classList.remove('show'); renderer.domElement.style.cursor = ''; }
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 6) return;
  const i = pickAt(e);
  if (i >= 0) {
    selectPair(i);
    focusPair(i);
    if (window.matchMedia('(max-width: 860px)').matches === false) showTab('inspect');
  } else if (S.model === 'normal' && S.focus >= 0) {
    clearFocus();
    selectPair(-1);
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || e.buttons) { hideTip(); return; }
  const i = pickAt(e);
  if (i < 0) { hideTip(); return; }
  const b1 = S.seq[i], b2 = COMP[b1];
  const r = host.getBoundingClientRect();
  tip.textContent = `${b1}–${b2} · ${hBonds(b1)} H-bonds · pair ${i + 1}`;
  tip.style.left = e.clientX - r.left + 14 + 'px';
  tip.style.top = e.clientY - r.top + 14 + 'px';
  tip.classList.add('show');
  renderer.domElement.style.cursor = 'pointer';
});
renderer.domElement.addEventListener('pointerleave', hideTip);

/* ------------------------------------------------------------
   CONTROLS
------------------------------------------------------------ */
function toggle(id, k, after) {
  S[k] = !S[k];
  $(id).classList.toggle('on', S[k]);
  applyVisibility();
  if (after) after();
}
$('#t-rotate').onclick = () => { S.rotate = !S.rotate; applyRotate(); };
$('#t-labels').onclick = () => toggle('#t-labels', 'labels');
$('#t-hbonds').onclick = () => toggle('#t-hbonds', 'hbonds');
$('#t-dims').onclick = () => toggle('#t-dims', 'dims');
$('#t-tx').onclick = () => $('#tx-play').click();
$('#t-key').onclick = () => { S.key = !S.key; $('#t-key').classList.toggle('on', S.key); $('#legend').classList.toggle('show', S.key); };
$('#t-reset').onclick = () => { clearFocus(false); fitView(true); };
$('#t-rep').onclick = () => $('#rep-play').click();
$('#t-tl').onclick = () => (S.tl ? stopTranslation() : startTranslation());
$('#t-lesson').onclick = () => (S.lesson >= 0 ? closeLesson() : openLesson(0));
/* Credits card */
function openCredits(on) {
  $('#credits').hidden = !on;
  if (on) $('#cr-close').focus(); else $('#t-credits').focus();
}
$('#t-credits').onclick = () => openCredits(true);
$('#cr-close').onclick = () => openCredits(false);
$('#credits').onclick = (e) => { if (e.target.id === 'credits') openCredits(false); };

/* Full screen: the real Fullscreen API where the browser allows it; otherwise (iPhone Safari,
   pages shown inside a frame) the stage simply fills the window. */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
function setFull(on) {
  document.body.classList.toggle('pseudo-full', on && !fsEl());
  $('#t-full').classList.toggle('on', on);
  setTimeout(() => fitView(true), 150);
}
$('#t-full').onclick = async () => {
  const st = $('#stage');
  if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  if (document.body.classList.contains('pseudo-full')) { setFull(false); return; }
  const req = st.requestFullscreen || st.webkitRequestFullscreen;
  try {
    if (!req || !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) throw 0;
    await req.call(st);
    setFull(true);
  } catch (_) { setFull(true); } // fallback: fill the window
};
['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => { if (!fsEl()) setFull(false); else setTimeout(() => fitView(true), 150); }));

$$('#model-switch button').forEach((b) => (b.onclick = () => switchMode(b.dataset.mode)));
$$('.model-card').forEach((c) => (c.onclick = (e) => { if (e.target.tagName !== 'A') switchMode(c.dataset.mode); }));
$$('#strand-seg button').forEach((b) => (b.onclick = () => setStrand(b.dataset.strand)));

function showTab(t) {
  $$('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  $$('.pane').forEach((p) => p.classList.toggle('on', p.id === 'pane-' + t));
}
$$('.tab').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));

$('#tx-play').onclick = () => {
  if (!S.tx || S.tx.done) { startTranscription(); return; }
  S.tx.playing = !S.tx.playing;
  $('#tx-play').textContent = S.tx.playing ? 'Pause' : 'Resume';
};
$('#tx-reset').onclick = () => stopTranscription();
$('#tl-play').onclick = () => {
  if (!S.tl || S.tl.done) { startTranslation(); return; }
  S.tl.playing = !S.tl.playing;
  $('#tl-play').textContent = S.tl.playing ? 'Pause' : 'Resume';
};
$('#tl-reset').onclick = () => stopTranslation();
$('#rep-play').onclick = () => {
  if (!S.rep || S.rep.done) { startReplication(); return; }
  S.rep.playing = !S.rep.playing;
  $('#rep-play').textContent = S.rep.playing ? 'Pause' : 'Resume';
};
$('#rep-reset').onclick = () => stopReplication();
$('#pair-card').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mut]');
  if (b) { mutate(S.sel, b.dataset.mut); return; }
  if (e.target.id === 'mut-restore') { const i = S.sel; applySequence(S.orig); if (i >= 0) { selectPair(i); focusPair(i); } }
});

/* Builder controls */
$$('#tray .nuc').forEach((b) => (b.onclick = () => chooseBase(b.dataset.base)));
$('#b-auto').onclick = () => { B.auto = !B.auto; renderBuilder(); };
$('#b-undo').onclick = builderUndo;
$('#b-clear').onclick = builderClear;
$('#b-send').onclick = () => { if (B.pairs.length >= 6) { applySequence(builderSeq()); switchMode('transcription'); } };

/* Sequence editor */
function applySequence(raw) {
  const s = raw.toUpperCase().replace(/[^ACGT]/g, '');
  const err = $('#seq-err');
  if (s.length < 6 || s.length > 30) { err.textContent = 'Use 6 to 30 bases of A, C, G and T.'; return; }
  err.textContent = '';
  stopAllProcesses();
  S.seq = s; S.sel = -1; S.orig = s; S.lastMut = null;
  $('#seq-in').value = s;
  buildHelix(s);
  renderAll();
  if (S.model === 'normal') fitView(true);
}
function randomGene() {
  const B = 'ACGT', stops = ['TAA', 'TAG', 'TGA'];
  let s = 'ATG';
  while (s.length < 18) {
    const c = [0, 0, 0].map(() => B[Math.floor(Math.random() * 4)]).join('');
    if (!stops.includes(c)) s += c;
  }
  return s + stops[Math.floor(Math.random() * 3)];
}
$('#seq-apply').onclick = () => applySequence($('#seq-in').value);
$('#seq-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') applySequence(e.target.value); });
$('#seq-in').addEventListener('input', (e) => {
  const pos = e.target.selectionStart;
  e.target.value = e.target.value.toUpperCase().replace(/[^ACGT]/g, '');
  e.target.setSelectionRange(pos, pos);
});
$('#seq-random').onclick = () => applySequence(randomGene());
$('#seq-example').onclick = () => applySequence(DEFAULT_SEQ);

document.addEventListener('keydown', (e) => {
  if ((e.target.matches && e.target.matches('input, textarea, select, [contenteditable]')) || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'escape' && !$('#credits').hidden) { openCredits(false); return; }
  if (!$('#credits').hidden) return;
  if (k === 'escape') { if (document.body.classList.contains('pseudo-full')) setFull(false); else if (S.lesson >= 0) closeLesson(); else { clearFocus(); selectPair(-1); } return; }
  if (S.lesson >= 0 && (k === 'arrowright' || k === 'arrowleft')) { lessonGo(S.lesson + (k === 'arrowright' ? 1 : -1)); return; }
  if ('1234'.includes(k)) { switchMode(ORDER[+k - 1]); return; }
  if (S.model === 'builder') {
    if ('atgc'.includes(k)) { chooseBase(k.toUpperCase()); return; }
    if (k === 'backspace' || k === 'u') { builderUndo(); return; }
  }
  const map = { ' ': '#t-rotate', l: '#t-labels', h: '#t-hbonds', d: '#t-dims', t: '#t-tx', k: '#t-key', r: '#t-reset', f: '#t-full' };
  if (map[k]) { e.preventDefault(); const b = $(map[k]); if (!b.disabled) b.click(); }
});

/* ------------------------------------------------------------
   LESSON MODE · a guided tour, one idea per step
------------------------------------------------------------ */
const firstPair = (pred) => Math.max(0, [...S.seq].findIndex(pred));
async function toMode(m = 'helix') {
  if (S.mode !== m) await switchMode(m, { autostart: false });
  setStrand('both');
  stopAllProcesses(); clearFocus(false); selectPair(-1);
  S.dims = false; $('#t-dims').classList.remove('on');
  applyVisibility();
}
const LESSON = [
  { t: 'The double helix', x: 'DNA is two strands twisted into a right-handed helix, about 2 nm wide.',
    go: async () => { await toMode('helix'); fitView(true); S.rotate = true; applyRotate(); } },
  { t: 'Sugar–phosphate backbone', x: 'The outer rails are sugars linked by phosphates. One strand runs 5′ → 3′, its partner 3′ → 5′.',
    go: async () => { await toMode('helix'); S.dimBases = true; applyFocusDim(); fitView(true); } },
  { t: 'Base pairs', x: 'Inside, A pairs with T by 2 hydrogen bonds, and G pairs with C by 3.',
    go: async () => { await toMode('helix'); const i = firstPair((b) => b === 'G' || b === 'C'); selectPair(i); focusPair(i); } },
  { t: 'Grooves and size', x: 'The twist leaves a wide major groove and a narrow minor groove. One turn is about 3.4 nm long and holds about 10 base pairs, 0.34 nm apart.',
    go: async () => { await toMode('helix'); S.dims = true; $('#t-dims').classList.add('on'); applyVisibility(); fitView(true); } },
  { t: 'Build it yourself', x: 'Pick a base, then its partner. Only A–T and G–C lock in; blue and red dots mark the bonding atoms.',
    go: async () => { S.rotate = false; applyRotate(); await switchMode('builder'); } },
  { t: 'Replication', x: 'Helicase unzips the helix. Primase lays RNA primers, DNA polymerase III adds bases one by one, polymerase I swaps primers for DNA and ligase seals the nicks: each copy is half old, half new.',
    go: async () => { await toMode('replication'); startReplication(); } },
  { t: 'Transcription', x: 'RNA polymerase copies the gene into mRNA. Uracil (U) takes the place of thymine.',
    go: async () => { await toMode('transcription'); startTranscription(); } },
  { t: 'Translation', x: 'The ribosome reads mRNA three bases at a time. A tRNA whose anticodon matches each codon brings one amino acid.',
    go: async () => { if (S.mode !== 'transcription') await switchMode('transcription', { autostart: false }); startTranslation(); } },
  { t: 'Mutations', x: 'Change one base and the codon changes. Tap a base below the pair card to try it.',
    go: async () => { await toMode('helix'); const i = 4; selectPair(i); focusPair(i); showTab('inspect'); } },
];
function openLesson(i = 0) {
  S.lesson = 0;
  $('#lesson').hidden = false;
  $('#t-lesson').classList.add('on');
  $('#ls-dots').innerHTML = LESSON.map((_, j) => `<button class="dot" data-j="${j}" aria-label="Step ${j + 1}"></button>`).join('');
  lessonGo(i);
}
function closeLesson() {
  S.lesson = -1;
  $('#lesson').hidden = true;
  $('#t-lesson').classList.remove('on');
}
function lessonGo(i) {
  if (i < 0 || i >= LESSON.length) return;
  S.lesson = i;
  const st = LESSON[i];
  $('#ls-step').textContent = `${i + 1} / ${LESSON.length}`;
  $('#ls-title').textContent = st.t;
  $('#ls-text').textContent = st.x;
  $('#ls-prev').disabled = i === 0;
  $('#ls-next').disabled = i === LESSON.length - 1;
  $$('#ls-dots .dot').forEach((d, j) => d.classList.toggle('on', j === i));
  st.go();
}
$('#ls-prev').onclick = () => lessonGo(S.lesson - 1);
$('#ls-next').onclick = () => lessonGo(S.lesson + 1);
$('#ls-close').onclick = closeLesson;
$('#ls-dots').addEventListener('click', (e) => { const d = e.target.closest('.dot'); if (d) lessonGo(+d.dataset.j); });

/* ------------------------------------------------------------
   LOOP
------------------------------------------------------------ */
const clock = new THREE.Clock();
/* Keep sequence labels beside the molecule: pair labels on the screen-left side
   of each base pair, mRNA letters outside its backbone */
const _R = new V3(), _c = new V3(), _w = new V3(), _t = new V3();
function placeSeqLabels() {
  _R.set(1, 0, 0).applyQuaternion(camera.quaternion).setY(0);
  if (_R.lengthSq() < 1e-6) return;
  _R.normalize();
  // coding letter to the left of the pair, template letter to the right
  const columns = (a, b, outL, outR) => {
    _c.addVectors(a, b).multiplyScalar(0.5);
    const da = _t.subVectors(a, _c).dot(_R), db = _t.subVectors(b, _c).dot(_R);
    const dl = Math.min(da, db, -R_P), dr = Math.max(da, db, R_P);
    if (outL) outL.copy(_c).addScaledVector(_R, dl - 0.38);
    if (outR) outR.copy(_c).addScaledVector(_R, dr + 0.38);
  };
  if (S.model === 'normal') {
    const single = S.strand !== 'both' && S.focus < 0;
    P.pairs.forEach((p) => {
      if (!p.labL.visible && !p.labR.visible) return;
      if (single) { // one strand shown: each letter sits just outside its own backbone
        const hug = (g, out) => {
          _t.copy(g.position).setY(0).normalize();
          const side = _t.dot(_R) >= 0 ? 1 : -1; // outer side of the strand as seen on screen
          out.set(_t.x * R_P, g.position.y, _t.z * R_P).addScaledVector(_R, side * 0.42);
        };
        if (S.strand === 'coding') hug(p.g1, p.labL.position); else hug(p.g2, p.labR.position);
        return;
      }
      columns(p.g1.position, p.g2.position, p.labL.position, p.labR.position);
    });
    if (P.heads && P.pairs.length && !single) {
      const top = P.pairs[0];
      columns(top.g1.position, top.g2.position, P.heads[0].position, P.heads[1].position);
      P.heads[0].position.y += 0.5; P.heads[1].position.y += 0.5;
    }
    P.mrna.forEach((m) => { if (m.lab.visible) m.lab.position.copy(m.g.localToWorld(_w.copy(m.g.userData.anchorLocal).multiplyScalar(2.6))); });
  } else if (S.model === 'builder' && S.labels) {
    const list = B.pairs.map((p) => [p.g1, p.g2]);
    if (B.pending) list.push([B.pending.g1, null]);
    const wl = new V3(), wr = new V3();
    list.forEach(([g1, g2]) => {
      const other = g2 ? g2.userData.home : polar(R_S, bAngle(2, g1.userData.i), bY(g1.userData.i));
      columns(g1.userData.home, other, wl, wr);
      if (g1.userData.seqLab) g1.userData.seqLab.position.copy(g1.worldToLocal(wl));
      if (g2 && g2.userData.seqLab) g2.userData.seqLab.position.copy(g2.worldToLocal(wr));
    });
  }
}
/* Labels on the far side of the helix fade, so only the near ones read clearly */
const _lp = new V3(), _view = new V3();
function fadeLabels() {
  const root = roots[S.model];
  if (!root) return;
  _view.subVectors(camera.position, controls.target).normalize();
  root.traverse((o) => {
    if (!o.isCSS2DObject || !o.userData.fade || !o.visible) return;
    o.getWorldPosition(_lp).sub(controls.target);
    const v = Math.min(1, Math.max(0.18, 0.6 + _lp.dot(_view) * 0.9)).toFixed(2);
    if (o.element.style.opacity !== v) o.element.style.opacity = v;
  });
}

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (fitAnim) {
    fitAnim.t = Math.min(1, fitAnim.t + dt * 2.2);
    const e = sm(fitAnim.t);
    camera.position.lerpVectors(fitAnim.p0, fitAnim.p1, e);
    controls.target.lerpVectors(fitAnim.c0, fitAnim.c1, e);
    if (fitAnim.t >= 1) fitAnim = null;
  }
  stepTranscription(dt);
  stepTranslation(dt);
  stepReplication(dt);
  stepBuilder(dt);
  controls.update();
  placeSeqLabels();
  fadeLabels();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  declutterLabels();
  requestAnimationFrame(loop);
}

/* ------------------------------------------------------------
   START
------------------------------------------------------------ */
buildHelix(S.seq);
renderAll();
document.body.dataset.view = 'normal';
document.body.dataset.mode = 'helix';
updateLegend();
applyRotate();
fitView(false);
controls.saveState();
loop();
updateRail();
window.__decodex = { S, P, B, controls, switchModel, switchMode, setStrand, startTranscription, startTranslation, startReplication, selectPair, focusPair, mutate, lessonGo, openLesson, chooseBase, camera };
