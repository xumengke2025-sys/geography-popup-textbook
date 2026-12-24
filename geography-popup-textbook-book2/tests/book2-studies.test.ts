import {describe,it,expect} from 'vitest';
import {contents,figureById,figures,figuresAt,spreadAt} from '../src/textbook-catalog';
import {studies,studyById} from '../src/book2-studies';
import {processTimeline} from '../src/textbook-timeline';
import {flatModelSvg} from '../src/textbook-flat-model';

const at=(id:string,p:number)=>studyById.get(id)!.evaluate(p);
describe('新增推理题的教材定位与可逆联动',()=>{
  it('五章每节和各问题研究均有新实验，跨章入口不重复计数',()=>{
    expect(new Set(figures.map(f=>f.id)).size).toBe(63);
    expect(studies.length).toBe(54);
    const sections=contents.slice(0,5).flatMap(c=>c.sections);
    expect(sections).toHaveLength(19);
    for(const [i,section] of sections.entries()){
      expect(studies.some(s=>s.page>=section.page&&s.page<(sections[i+1]?.page??123)),section.title).toBe(true);
    }
    expect(figuresAt(spreadAt(89)).filter(f=>f.pdf===89).map(f=>f.id)).toEqual(['frozen-road','bridge-tunnel']);
    expect(new Set(studies.map(s=>s.rig)).size).toBe(14);
  });
  for(const s of studies)it(s.page+' · '+s.name,()=>{
    const f=figureById(s.id)!;
    expect(f.pdf).toBe(s.page+5);
    expect(figuresAt(spreadAt(f.pdf)).map(f=>f.id)).toContain(f.id);
    expect(at(s.id,0).values).not.toEqual(at(s.id,1).values);
    for(const [i,[label,t]] of s.stops.entries()){
      const timeline=processTimeline(f,t,0);
      expect(timeline.activeStop).toBe(i);
      expect(timeline.stops[i].label).toBe(label);
      expect(timeline.title).toBe(s.evaluate(t).headline);
      expect(timeline.text).toBe(s.evaluate(t).summary);
    }
    for(let k=0;k<=40;k++){
      const p=k/40,a=s.evaluate(p);
      expect(a.values).toHaveLength(s.labels.length);
      for(const n of a.values){
        expect(Number.isFinite(n)).toBe(true);
        expect(Math.abs(n)).toBeLessThanOrEqual(s.max+1e-9);
        if(s.rig!=='thermosiphon')expect(n).toBeGreaterThanOrEqual(0);
      }
      const svg=flatModelSvg(f,p,0);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(svg).toContain(s.name);
      if(s.rig==='sector')expect(a.values.reduce((x,y)=>x+y)).toBeCloseTo(s.id==='urban-share'?100+40*p:s.max,9);
      if(s.rig==='stack')expect(a.values.reduce((x,y)=>x+y)).toBeLessThanOrEqual(s.max+1e-8);
    }
  });
});

describe('事实、单位与临界值',()=>{
  it('分清历史数据、分母、净流量和存量',()=>{
    expect(at('hu-line',1).values).toEqual([36,64]);
    expect(at('hu-line',1).headline).toContain('42.67');
    expect(at('net-migration',1).headline).toContain('-0.8%');
    expect(at('net-migration',.5).headline).toContain(' 0%');
    expect(at('population-change',.5).headline).toContain(' 0 人');
    expect(at('urban-share',1).headline).toContain('42.86%');
    expect(at('urban-weight',0).values).toEqual([48,60]);
  });
  it('服务范围按面积变化，交换收益与拥挤成本可反转',()=>{
    expect(at('market-threshold',0).headline).toContain('314');
    expect(at('market-threshold',.5).headline).toContain('1257');
    expect(at('shops',.5).values).toEqual([2500,2500]);
    const costs=Array.from({length:9},(_,i)=>at('cluster',i/8).values.reduce((a,b)=>a+b));
    expect(costs.indexOf(Math.min(...costs))).toBe(4);
    expect(at('factory-load',0).values).toEqual([0,100]);
    expect(at('factory-load',1).values).toEqual([300,0]);
    expect(at('delivery',.5).headline).toContain('20 分钟');
  });
  it('瓶颈、班次与热管方向',()=>{
    expect(at('resource-staves',1).headline).toContain('60 万');
    expect(at('transfer',.5).headline).toContain('10 分钟');
    expect(at('transfer',.501).headline).toContain('20 分钟');
    expect(at('frozen-road',.5).values).toEqual([-2,-2]);
    expect(at('frozen-road',1).headline).toContain('暂停');
    expect(at('rail-speed',1).headline).toContain('180 分钟');
    expect(at('queue',1).values[0]).toBe(200);
    expect(at('bus-lane',.5).values).toEqual([1200,1200]);
  });
  it('减排、物质守恒、海域起算点',()=>{
    expect(at('self-cleaning',1).values).toEqual([5,80]);
    for(const t of [0,.2,.35,.5,.9,1]){
      expect(at('bay',t).values.reduce((a,b)=>a+b)).toBeCloseTo(100);
      expect(at('terrace-water',t).values.reduce((a,b)=>a+b)).toBeCloseTo(100);
    }
    expect(at('food-life',.5).values.reduce((a,b)=>a+b)).toBeCloseTo(3);
    expect(at('land-screen',1).values).toEqual([60,60,20]);
    expect([0,.25,.5,.75,1].map(p=>at('maritime',p).values[0])).toEqual([0,12,24,200,220]);
  });
});

