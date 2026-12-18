import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOptics, springProgress } from "../site/outcraft-glass.mjs";
test("bevel refraction is bounded, local and symmetric", () => {
  const {w,h,displacement,rim,scale}=buildOptics(160,48,24,10,320);
  assert.equal(w,160);assert.equal(h,48);assert.equal(scale,20);
  const at=(x,y)=> (y*w+x)*4;
  const mid=at(80,24);
  assert.equal(displacement[mid],128);assert.equal(displacement[mid+1],128);assert.equal(rim[mid+3],0);
  const left=at(2,24),right=at(157,24);
  assert.ok(displacement[left]>128);assert.ok(displacement[right]<128);
  assert.ok(Math.abs(displacement[left]+displacement[right]-255)<=1);
  assert.ok(rim[left+3]>0 || rim[right+3]>0);
  assert.equal(rim[3],0); // outside rounded corner
  for(let i=3;i<displacement.length;i+=4)assert.equal(displacement[i],255);
});
test("map size is capped even at desktop widths and on tiny controls",()=>{
  const large=buildOptics(2000,80,22);assert.equal(large.w,1440);assert.ok(large.h>0);assert.ok(large.w*large.h<=210000);
  const tiny=buildOptics(1,1,0);assert.equal(tiny.w,2);assert.equal(tiny.h,2);
});
test("spring starts and ends exactly, with a bounded overshoot",()=>{
  assert.equal(springProgress(0),0);assert.equal(springProgress(1),1);
  const samples=Array.from({length:101},(_,i)=>springProgress(i/100));
  assert.ok(Math.max(...samples)>1);assert.ok(Math.max(...samples)<1.2);
  assert.ok(Math.min(...samples)>=0);
});

test("v2 separates the sharp refracting shoulder from the diffused center",()=>{
  const {w,h,displacement,edgeMask,rim,scale}=buildOptics(390,112,28,34);
  const at=(x,y)=>(y*w+x)*4;
  const mid=at(w>>1,h>>1), near=at(2,h>>1), inner=at(35,h>>1);
  assert.equal(edgeMask[mid+3],0); assert.equal(edgeMask[inner+3],0);
  assert.ok(edgeMask[near+3]>230); assert.ok(displacement[near]>200);
  assert.equal(displacement[mid],128); assert.equal(scale,68);
  assert.equal(rim[3],0);
});
