// Split every primitive's triangles by vertex colour into one named node per colour key
import { NodeIO } from '@gltf-transform/core';
import { flatten, prune, dedup } from '@gltf-transform/functions';
const [src,dst]=process.argv.slice(2);
const io=new NodeIO();const doc=await io.read(src);await doc.transform(flatten());
const scene=doc.getRoot().listScenes()[0];const buf=doc.getRoot().listBuffers()[0];
const B={};
const key=(e)=>e.slice(0,3).map(t=>Math.round((t>1?t/255:t)*20)/20).join(',');
for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const M=n.getWorldMatrix();
 for(const p of m.listPrimitives()){const P=p.getAttribute('POSITION'),N=p.getAttribute('NORMAL'),C=p.getAttribute('COLOR_0'),I=p.getIndices();
  const cnt=I?I.getCount():P.getCount();const v=[],nn=[],e=[];
  for(let t=0;t<cnt;t+=3){const ids=[0,1,2].map(k=>I?I.getScalar(t+k):t+k);C.getElement(ids[0],e);const k=key(e);
   const b=B[k]=B[k]||{pos:[],nor:[],col:e.slice(0,3).map(x=>x>1?x/255:x)};
   for(const id of ids){P.getElement(id,v);b.pos.push(M[0]*v[0]+M[4]*v[1]+M[8]*v[2]+M[12],M[1]*v[0]+M[5]*v[1]+M[9]*v[2]+M[13],M[2]*v[0]+M[6]*v[1]+M[10]*v[2]+M[14]);
    if(N){N.getElement(id,nn);const x=M[0]*nn[0]+M[4]*nn[1]+M[8]*nn[2],y=M[1]*nn[0]+M[5]*nn[1]+M[9]*nn[2],z=M[2]*nn[0]+M[6]*nn[1]+M[10]*nn[2];const l=Math.hypot(x,y,z)||1;b.nor.push(x/l,y/l,z/l);}}}}
}
scene.listChildren().forEach(c=>{scene.removeChild(c);c.dispose();});
let gi=0;for(const [k,b] of Object.entries(B)){if(b.pos.length<900)continue;const nm='g'+(gi++)+'x';console.log(nm,k);
 const mat=doc.createMaterial('c'+k).setBaseColorFactor([...b.col,1]).setRoughnessFactor(0.6).setMetallicFactor(0);
 const prim=doc.createPrimitive().setMaterial(mat)
  .setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.pos)).setBuffer(buf))
  .setAttribute('NORMAL',doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.nor)).setBuffer(buf));
 scene.addChild(doc.createNode(nm).setMesh(doc.createMesh(nm).addPrimitive(prim)));}
await doc.transform(prune(),dedup());await io.write(dst,doc);
console.log(Object.keys(B).filter(k=>B[k].pos.length>=900).join(' | '));
