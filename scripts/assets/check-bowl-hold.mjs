import assert from 'node:assert/strict';
import * as T from 'three';
import {createArtisanHand} from '../../components/artisan-hands.js';
import {createBowlHandle,placeSupportingHand,BOWL_HANDLE_RADIUS,BOWL_OUTER_RADIUS} from '../../components/bowl-contact.js';
const bowl=new T.Group(),handle=createBowlHandle(true),hand=createArtisanHand({radius:.065,left:true});placeSupportingHand(hand);bowl.add(handle,hand);
const grip=handle.getObjectByName('bowl-handle-grip'),point=new T.Vector3(),inverse=new T.Matrix4();let min=Infinity,maxNearest=0,bodyMin=Infinity;
for(let step=0;step<=200;step++){
  const t=step/200;bowl.position.set(-t*.95,t*2.2,-t*.15);bowl.rotation.set(0,Math.sin(t*6)*.018,-t*.76);bowl.updateMatrixWorld(true);inverse.copy(grip.matrixWorld).invert();let nearest=Infinity;
  hand.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(inverse);if(Math.abs(point.y)<.35){const clearance=Math.hypot(point.x,point.z)-BOWL_HANDLE_RADIUS;min=Math.min(min,clearance);nearest=Math.min(nearest,clearance);}}});
  maxNearest=Math.max(maxNearest,nearest);
}
bowl.position.set(0,0,0);bowl.rotation.set(0,0,0);bowl.updateMatrixWorld(true);hand.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);bodyMin=Math.min(bodyMin,Math.hypot(point.x,point.z)-BOWL_OUTER_RADIUS);}});
assert(min>=.004,'Fingers penetrate the handle');assert(maxNearest<.008,'Hand is hovering away from the grip');assert(bodyMin>.1,'Hand penetrates bowl body');
console.log(`201 lift/tilt poses: handle gap ${min.toFixed(4)}–${maxNearest.toFixed(4)}; hand remains ${bodyMin.toFixed(3)} outside bowl body.`);
