import {it,expect} from 'vitest';
import {pitchPair,piercedWheel} from '../src/textbook-orrery-metal';
import spec from '../src/assets/orrery-museum.json';

it('retains the drive ratios and positive clearance on all eight pairs',()=>{
  const d=Math.hypot(.0185,.018);
  spec.gearTeeth.forEach(([a,b],i)=>{
    const p=pitchPair(i,d);
    expect(p.driver/p.driven).toBeCloseTo(a/b,10);
    expect(.5*p.module*(p.driver+p.driven)).toBeCloseTo(d,10);
    const radii=[p.driver,p.driven].map((n,k)=>{
      const wheel=piercedWheel(n,p.module,0,!k,i);
      const xyz=wheel.getAttribute('position');
      let r=0,h=0;
      for(let j=0;j<xyz.count;j++){
        r=Math.max(r,Math.hypot(xyz.getX(j),xyz.getZ(j)));
        h=Math.max(h,Math.abs(xyz.getY(j)));
      }
      expect(h*2).toBeLessThan(.0019);
      expect(r).toBeCloseTo((.5*n+.94)*p.module,8);
      wheel.dispose();
      return r;
    });
    expect(radii[0]+radii[1]).toBeGreaterThan(d);
    expect(radii[0]+(p.driven/2-1.24)*p.module).toBeLessThan(d);
  });
});
