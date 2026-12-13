import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'node:fs';
const bytes=fs.readFileSync('public/models/hand-source.glb');
const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
let mesh;gltf.scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});mesh.skeleton.pose();gltf.scene.updateMatrixWorld(true);
const bones=mesh.skeleton.bones,rest=bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));
const wrist=rest[0].p.clone(),unit=4.4;
// Rotate the anatomical reference into a cooking-tool coordinate system.
const basis=new T.Matrix4().set(0,1,0,0, 0,0,-1,0, -1,0,0,0, 0,0,0,1);
const basisQ=new T.Quaternion().setFromRotationMatrix(basis);
const toHand=p=>p.clone().sub(wrist).applyMatrix4(basis).multiplyScalar(unit);
const chains=[[5,6,7,8,9],[10,11,12,13,14],[15,16,17,18,19],[20,21,22,23,24]];
const poses={};
for(const radius of [.048,.065,.095,.1,.13,.27,.31,.55,.77]){
 const offset=new T.Vector3(radius+.5,-.065,-.035),canonical=rest.map(b=>toHand(b.p).add(offset)),target=canonical.map(p=>p.clone());
 for(const chain of chains){
  const start=chain[1],s=canonical[start],surface=radius+.045,rs=Math.hypot(s.x,s.z),theta=Math.atan2(s.z,s.x);
  let angle=theta;
  for(let k=2;k<chain.length;k++){
   const prev=chain[k-1],bone=chain[k],len=canonical[prev].distanceTo(canonical[bone]);
   if(k===2){const c=T.MathUtils.clamp((rs*rs+surface*surface-len*len)/(2*rs*surface),-1,1);angle+=Math.acos(c);}
   else angle+=2*Math.asin(Math.min(.95,len/(2*surface)));
   angle=Math.min(angle,Math.PI*.95);
   target[bone].set(Math.cos(angle)*surface,s.y-(k-1)*.006,Math.sin(angle)*surface);
  }
 }
 // The thumb opposes the fingers, on the other side of the handle/bottle.
 const sr=radius+.047;
 target[2].set(Math.cos(-.22)*sr,.20,Math.sin(-.22)*sr);
 target[3].set(Math.cos(-.70)*sr,.15,Math.sin(-.70)*sr);
 target[4].set(Math.cos(-1.08)*sr,.12,Math.sin(-1.08)*sr);
 const next=new Map();for(const c of chains)for(let i=0;i<c.length-1;i++)next.set(c[i],c[i+1]);for(let i=1;i<4;i++)next.set(i,i+1);
 for(let i=0;i<bones.length;i++){
  let delta=new T.Quaternion();if(next.has(i)){const j=next.get(i),from=canonical[j].clone().sub(canonical[i]).normalize(),to=target[j].clone().sub(target[i]).normalize();delta.setFromUnitVectors(from,to);}
  // Convert the posed canonical transform back to metres for the original skin.
  const back=target[i].clone().sub(offset).divideScalar(unit).applyMatrix4(basis.clone().invert()).add(wrist);
  const rotation=basisQ.clone().invert().multiply(delta).multiply(basisQ).multiply(rest[i].q);
  bones[i].position.copy(back);bones[i].quaternion.copy(rotation);
 }
 gltf.scene.updateMatrixWorld(true);mesh.skeleton.update();
 const geo=mesh.geometry.clone(),pos=geo.attributes.position;let v=new T.Vector3();
 for(let i=0;i<pos.count;i++){v.fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,v);v=toHand(v).add(offset);pos.setXYZ(i,v.x,v.y,v.z);}
 geo.deleteAttribute('skinIndex');geo.deleteAttribute('skinWeight');geo.computeVertexNormals();
 // Conservative clearance envelope prevents flesh from intersecting the held cylinder.
 // Only the gripping hand is projected; the wrist/forearm stays untouched.
 let adjusted=0;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),r=Math.hypot(x,z),safe=radius+.012;if(x<radius+.23&&r<safe){const k=safe/Math.max(r,.001);pos.setX(i,x*k);pos.setZ(i,z*k);adjusted++;}}
 geo.computeVertexNormals();
 poses[String(radius)]={position:Array.from(pos.array,x=>+x.toFixed(5)),normal:Array.from(geo.attributes.normal.array,x=>+x.toFixed(5)),index:Array.from(geo.index.array)};
 console.log(`Baked ${radius}: ${pos.count} vertices, clearance adjusted ${adjusted}`);
}
fs.writeFileSync('components/generated/anatomical-hands.js','export default '+JSON.stringify(poses)+';\n');
