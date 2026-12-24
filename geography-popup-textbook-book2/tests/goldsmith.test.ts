import {describe,it,expect} from 'vitest';
import {figures} from '../src/textbook-catalog';
import {flatModelSvg} from '../src/textbook-flat-model';
import {studies} from '../src/book2-studies';
import {design,instruments} from '../src/book2-apparatus';
import {plates} from '../../atlas/shared/plates';
import {phaseDialPoint,phaseFromSpatialDialPoint,advanceCrank,type PhaseDial} from '../src/textbook-model-input';

describe('版画与机构逐题清单',()=>{
 it('双册图版与本册设计不能遗漏或重复',()=>{
   expect(Object.keys(plates)).toHaveLength(126);
   expect(Object.keys(instruments).sort()).toEqual(studies.map(s=>s.id).sort());
   expect(new Set(Object.values(instruments).map(a=>a[0])).size).toBeGreaterThanOrEqual(27);
   expect(figures.every(f=>!!plates[f.id])).toBe(true);
 });
 for(const s of studies)it(s.id+' 的操作、单位和端点图形',()=>{
   const f=figures.find(o=>o.id===s.id)!;
   const [form,control,hint]=design(s.id);
   expect(hint.length).toBeGreaterThan(3);expect(form).toBeTruthy();expect(control).toBeTruthy();
   for(const p of [0,.25,.5,.75,1]){
     const values=s.evaluate(p).values;
     expect(values.length).toBe(s.labels.length);
     for(const value of values)expect(Number.isFinite(value)).toBe(true);
     const svg=flatModelSvg(f,p,0);
     expect(svg).toContain(s.unit);
     expect(svg).toContain('data-paper-rule');
     expect(svg).not.toMatch(/NaN|Infinity|undefined|<image\b/);
   }
 });
 it('卧式扇面上的分水闸正反向转动连续',()=>{
   const dial:PhaseDial={plane:'xz',center:[-5,23.8,-7],start:-.63/(2*Math.PI),radiusX:23,radiusY:23,turns:1.56/(2*Math.PI)};
   for(const [start,end] of [[0,.5],[.5,1],[1,.6],[.6,0]]){
     const a=phaseFromSpatialDialPoint(phaseDialPoint(start,dial),dial,start);
     const b=phaseFromSpatialDialPoint(phaseDialPoint(end,dial),dial,end);
     expect(advanceCrank(start,a,b,dial.turns!)).toBeCloseTo(end,9);
   }
 });
});
