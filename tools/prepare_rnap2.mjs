// Step 1: node tools/split_by_colour.mjs raw.glb cols.glb  ·  Step 2: node tools/prepare_rnap2.mjs cols.glb models/rna-pol2.glb
// RNA Pol II + TFIIB (wgDNA, CC BY, PDB 1R5U): split by colour into movable parts
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { join, prune, quantize, simplify, weld, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
const [src,dst]=process.argv.slice(2);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const doc=await io.read(src);const scene=doc.getRoot().listScenes()[0];
const map={g0x:'tfiib',g1x:'clamp',g2x:'core',g3x:'core',g4x:'core',g5x:'core',g9x:'jaw',g6x:'jaw',g7x:'jaw',g8x:'stalk',g10x:'stalk'};
const parts={};
for(const n of [...scene.listChildren()]){const k=map[n.getName()]||'core';if(!parts[k]){parts[k]=doc.createNode(k);scene.addChild(parts[k]);}
 scene.removeChild(n);n.setName('');parts[k].addChild(n);}
await MeshoptSimplifier.ready;
await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:0.12,error:0.004}),dedup(),join({keepNamed:true}),prune(),quantize());
scene.listChildren().forEach(n=>console.log(n.getName()));
await io.write(dst,doc);
