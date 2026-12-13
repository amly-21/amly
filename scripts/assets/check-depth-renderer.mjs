import assert from 'node:assert/strict';
import * as T from 'three';
import {createSoftwareRenderer} from '../../components/software-scene.js';
let output;const context={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),putImageData:f=>{output=f;},clearRect:()=>{}};
const canvas={style:{},getContext:()=>context},renderer=createSoftwareRenderer(canvas);renderer.setSize(120,120);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.1,20);camera.position.z=5;
// Two overlapping triangles whose actual depth order reverses across the image.
function triangle(vertices,color,extra={}){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({color,side:T.DoubleSide,...extra}));scene.add(m);return m;}
const red=triangle([-1,-1,1,1,-1,-1,0,1,0],'#ff0000');
const blue=triangle([-1,-1,-1,1,-1,1,0,1,0],'#0000ff');
renderer.render(scene,camera);
const pixel=(x,y)=>Array.from(output.data.slice((y*120+x)*4,(y*120+x)*4+4));
assert(pixel(48,72)[0]>pixel(48,72)[2],'Left overlap should show the closer red surface');
assert(pixel(72,72)[2]>pixel(72,72)[0],'Right overlap should show the closer blue surface');
// Transparent glass behind the fingers must not paint over them.
blue.visible=false;const before=pixel(48,72);triangle([-2,-2,-2,2,-2,-2,0,2,-2],'#00ff00',{transparent:true,opacity:.7});renderer.render(scene,camera);assert.deepEqual(pixel(48,72),before,'Glass behind an opaque hand must be depth-rejected');
renderer.dispose();console.log('Per-pixel crossing-surface and transparent-behind-hand depth tests passed.');
