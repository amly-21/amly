import assert from 'node:assert/strict';
import {createArtisanHand} from '../../components/artisan-hands.js';

function samples(geometry){
 const p=geometry.attributes.position,i=geometry.index.array,out=[];
 for(let n=0;n<p.count;n++)out.push([p.getX(n),p.getY(n),p.getZ(n)]);
 for(let n=0;n<i.length;n+=3){let x=0,y=0,z=0;for(let j=0;j<3;j++){x+=p.getX(i[n+j])/3;y+=p.getY(i[n+j])/3;z+=p.getZ(i[n+j])/3;}out.push([x,y,z]);}
 return out;
}
for(const radius of [.048,.065,.095,.1,.13,.27,.31,.55,.77])for(const left of [false,true]){
 const hand=createArtisanHand({radius,left}),mesh=hand.children[0];
 let min=Infinity;
 for(const [x,y,z]of samples(mesh.geometry)){assert([x,y,z].every(Number.isFinite));min=Math.min(min,Math.hypot(x,z)-radius);}
 assert(min>.002,`Hand penetrates the ${radius} cylindrical grip: ${min}`);
 // Mirroring is baked into positions and winding, not a negative scene scale.
 assert(hand.scale.x>0);console.log(`${left?'left':'right'} ${radius}: clearance ${min.toFixed(4)}`);
}
const lid=createArtisanHand({radius:.095,contact:'lid'}).children[0];let lidHits=0;
for(const [x,y,z]of samples(lid.geometry))if(Math.hypot(x+.8,z)<.74&&y>-.11&&y<.145)lidHits++;
assert.equal(lidHits,0,'Hand penetrates the finite lid collider');
const almond=createArtisanHand({radius:.31,contact:'almond'}).children[0];let almondHits=0;
for(const [x,y,z]of samples(almond.geometry)){const sy=(y-.45)/1.18;if(Math.abs(sy)>=1)continue;const t=1-.63*((sy+1)/2)**2,ring=Math.sqrt(1-sy*sy),cx=.08*sy*sy;const q=Math.hypot((x-cx)/(.65*t*ring),z/(.4*t*ring));if(q<1)almondHits++;}
assert.equal(almondHits,0,'Hand penetrates the almond envelope');
console.log('Lid and almond contact samples passed.');
