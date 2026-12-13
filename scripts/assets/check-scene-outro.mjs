import assert from 'node:assert/strict';
import {smoothSceneProgress,sampleOutro} from '../../components/scene-outro.js';
for(const dt of [0,8,16,33,80])for(const start of [0,.6,.95,.99,.999999]){
 const p=smoothSceneProgress(start,1,dt);assert.equal(p,1,'End must reach exactly 1, even with zero elapsed time');
 const state=sampleOutro(p,1);assert(state.hideAllHands);assert(!state.showClosingHand&&!state.showJarHand);assert.equal(state.closing,1);assert.equal(state.release,1);
}
for(const p of [.995,.997,1])assert(sampleOutro(.97,p).hideAllHands,'Scrubbing to the final pose must hide hands despite smoothing lag');
assert(!sampleOutro(.98).hideAllHands,'Lid-closing action keeps the hand visible');
assert(sampleOutro(.98).showClosingHand);
assert.equal(smoothSceneProgress(1,0,16),0,'Replay resets exactly');assert(!sampleOutro(0).hideAllHands,'Replay may show the hands again');
console.log('Exact endpoint, final hand visibility, seek-to-end and replay checks passed.');
