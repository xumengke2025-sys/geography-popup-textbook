import {pageLeft,pageWidth,pageTop,pageHeight} from '../src/textbook-leaf';
import {PAGE_W,PAGE_H,LAST_PDF} from '../src/textbook-catalog';
import {evaluateWindForces} from '../src/textbook-sky-causality-model';
import {expect,describe,it} from 'vitest';
import {equalHeight,pressure,isobar,windTriangle,warningWindow,plates} from '../src/textbook-lessons';
import {figures,focusFiguresAt,focusTopics,spreadAt} from '../src/textbook-catalog';

describe('难点图解的几何约束',()=>{
  it('两地气压均随高度降低，同高压差在交点两侧异号',()=>{
    for(const w of [0,.5,1]){
      expect(pressure(.5,w)).toBeGreaterThan(pressure(2,w));
      expect(pressure(isobar(850,w),w)).toBeCloseTo(850,7);
    }
    expect(pressure(.3,1)).toBeLessThan(pressure(.3,0));
    expect(pressure(equalHeight,1)).toBeCloseTo(pressure(equalHeight,0),7);
    expect(pressure(2,1)).toBeGreaterThan(pressure(2,0));
  });
  it('两半球中三力闭合，地转偏向力与风垂直，摩擦力逆风',()=>{
    for(const south of [false,true])for(let i=0;i<=100;i++){
      const v=windTriangle(i/100,south);
      const model=evaluateWindForces(south?3:2,i/100);
      expect(model.wind[0]).toBeCloseTo(v.vx,8);
      expect(model.wind[1]).toBeCloseTo(v.vy,8);
      expect(model.coriolis[0]).toBeCloseTo(v.cx,8);
      expect(model.friction[1]).toBeCloseTo(v.fy,8);
      expect(1+v.cx+v.fx).toBeCloseTo(0,7);
      expect(v.cy+v.fy).toBeCloseTo(0,7);
      expect(v.vx*v.cx+v.vy*v.cy).toBeCloseTo(0,7);
      expect(v.fx*v.vx+v.fy*v.vy).toBeLessThanOrEqual(0);
      if(i>0)expect(v.vx).toBeGreaterThan(0);
      expect(v.vy>0).toBe(!south);
    }
  });
  it('预警边界随延迟改变，近场可能没有提前量',()=>{
    expect(warningWindow(17.5,3).lead).toBe(0);
    expect(warningWindow(17.5,6).lead).toBeLessThan(0);
    expect(warningWindow(70,3).lead).toBe(15);
  });
  it('精选仅占一部分，所有教材原图仍可单独访问',()=>{
    expect(figures).toHaveLength(63);
    expect(focusTopics.size).toBe(8);
    for(const f of figures)expect(focusFiguresAt(spreadAt(f.pdf)).some(item=>item.id===f.id)).toBe(focusTopics.has(f.id));
    expect(focusFiguresAt(spreadAt(116))[0].id).toBe('earthquake');
    for(const [id,plate] of Object.entries(plates)){
      expect(focusTopics.has(id)).toBe(true);
      for(const [_,v] of plate.stops)for(const alt of [true,false])
        expect(plate.draw(v,alt).ink).not.toMatch(/undefined|NaN|Infinity/);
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
