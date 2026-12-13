import assert from 'node:assert/strict';
import * as T from 'three';
import {createArtisanHand} from '../../components/artisan-hands.js';
import {placeSupportingHand,stirringPose,BOWL_OUTER_RADIUS,BOWL_RIM_HEIGHT} from '../../components/bowl-contact.js';
const support=createArtisanHand({radius:.065,left:true});placeSupportingHand(support);
const spoon=new T.Group(),stirHand=createArtisanHand({radius:.048});stirHand.position.y=.78;stirHand.scale.setScalar(.9);spoon.add(stirHand);
const point=new T.Vector3();let minOutside=Infinity,minAbove=Infinity;
// Check every vertex of skin, wrist, cuff and sleeve, not just fingertips.
for(let frame=0;frame<=400;frame++){
 const p=.598+frame/400*.2,pose=stirringPose(p);
 spoon.position.set(pose.x,pose.y,pose.z);spoon.rotation.set(pose.rx,-.1,pose.rz);spoon.updateMatrixWorld(true);
 support.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){point.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);minOutside=Math.min(minOutside,Math.hypot(point.x,point.z)-BOWL_OUTER_RADIUS);}});
 stirHand.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){point.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);minAbove=Math.min(minAbove,point.y-BOWL_RIM_HEIGHT);}});
}
assert(minOutside>=.0249,`Supporting hand enters bowl: ${minOutside}`);
assert(minAbove>.35,`Stirring hand descends into bowl: ${minAbove}`);
console.log(`401 stirring poses: supporting hand stays ${minOutside.toFixed(3)} outside bowl; stirring hand stays ${minAbove.toFixed(3)} above rim.`);
