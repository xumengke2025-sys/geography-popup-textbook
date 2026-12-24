import {pageLeft,pageWidth,pageTop,pageHeight} from '../src/textbook-leaf';
import {PAGE_W,PAGE_H,LAST_PDF} from '../src/textbook-catalog';
import {evaluateLandRentDial} from '../src/book2-models';
import {processTimeline} from '../src/textbook-timeline';
import {expect,describe,it} from 'vitest';
import {layout,readRent,rentStops,level,change,seasons,harvest,plates} from '../src/textbook-lessons';
import {figures,figuresAt,spreadAt,focusTopics,figureById} from '../src/textbook-catalog';

describe('用课本关系检验联动图解',()=>{
  it('只有等距排列才形成正六边形，邻镇移动后边界仍等距',()=>{
    for(const position of [.8,.86,.92,1]){
      const {towns,polygon}=layout(position);
      const radii=polygon.map(([x,y])=>Math.hypot(x-280,y-155));
      if(position===.8){
        expect(radii.length).toBe(6);
        radii.forEach(r=>expect(r).toBeCloseTo(140/Math.sqrt(3),6));
      }else expect(Math.max(...radii)-Math.min(...radii)).toBeGreaterThan(1);
      polygon.forEach(([x,y],i)=>{
        const adjacent=towns.slice(1).map(([a,b])=>Math.hypot(a-x,b-y));
        expect(Math.min(...adjacent)).toBeCloseTo(radii[i],6);
      });
    }
  });
  it('仅在最高曲线交会处换区',()=>{
    expect(readRent(rentStops[0]).winners).toEqual(['商业','住宅']);
    const physical=evaluateLandRentDial(rentStops[1]);
    expect(physical.zone).toBe('residential');
    expect(physical.rents[0]).toBeCloseTo(physical.rents[2],7);
    expect(physical.rents[1]).toBeGreaterThan(physical.rents[2]);
    const mid=readRent(rentStops[1]);
    expect(mid.values[0]).toBeCloseTo(mid.values[2],7);
    expect(mid.winners).toEqual(['住宅']);
    expect(readRent(rentStops[2]).winners).toEqual(['住宅','工业']);
  });
  it('固定时间间隔，水平最高和增长最快的时段不同',()=>{
    expect(level(1)).toBeGreaterThan(level(.59));
    expect(change(.49).gain).toBeGreaterThan(change(1).gain);
    expect(change(.49).gain).toBeGreaterThan(change(0).gain);
  });
  it('移动雨季不改变全年雨量，控制单产损失能改变长期结果',()=>{
    const annual=(t:number)=>seasons(t).rain.reduce((a,b)=>a+b);
    for(let i=0;i<=6;i++)expect(annual(i/6)).toBe(annual(0));
    expect(seasons(0).summer).toBeGreaterThan(seasons(1).summer);
    expect(harvest(1,false).total).toBeLessThan(harvest(1/3,false).total);
    expect(harvest(1,true).total).toBeGreaterThan(harvest(1,false).total);
  });
  it('迁移机械保留在目录中，跨章问题可从两处打开',()=>{
    expect(figureById('migration-balance')?.pdf).toBe(15);
    expect(figuresAt(spreadAt(15)).some(f=>f.id==='migration-balance')).toBe(false);
    expect(figuresAt(spreadAt(21)).find(f=>f.pdf===21)?.id).toBe('land-feedback');
    expect(figuresAt(spreadAt(103)).find(f=>f.pdf===103)?.id).toBe('land-feedback');
    expect(figures).toHaveLength(63);
    for(const figure of figures.filter(f=>focusTopics.has(f.id))){
      const plate=plates[figure.id];
      expect(plate.page+5).toBe(figure.pdf);
      const timeline=processTimeline(figure,plate.initial,0);
      for(const [index,stop] of timeline.stops.entries()){
        const reading=processTimeline(figure,stop.phase,0);
        expect(reading.activeStop).toBe(index);
        expect(reading.text).not.toMatch(/NaN|Infinity|undefined/);
      }
      for(const position of [0,...plate.stops.map(s=>s[1]),1])expect(plate.draw(position,false).ink).not.toMatch(/undefined|NaN|Infinity/);
    }
  });
});

it('原书完整等比放置，外页边比书沟一侧宽，双页镜像对齐',()=>{
  expect(pageWidth/pageHeight).toBeCloseTo(PAGE_W/PAGE_H,9);
  expect(pageTop*2+pageHeight).toBe(250);
  for(let pdf=2;pdf<=LAST_PDF;pdf++){
    const x=pageLeft(pdf);
    expect(x).toBeGreaterThanOrEqual(6);
    expect(x+pageWidth).toBeLessThanOrEqual(184.0001);
    expect(x+pageLeft(pdf+1)+pageWidth).toBeCloseTo(190,7);
    expect(x>7).toBe(Boolean(pdf%2));
  }
});
