import { describe, expect, it } from 'vitest';
import { contents, archivedFigures as figures, LAST_PDF, LAST_PRINTED_PAGE, numberedPage, printedPage, pdfAt, SPREADS, TITLE } from '../src/textbook-catalog';
import {
  centreTeeth, planetTeeth, migrationRail, rentBreaks, evaluateMigrationBalance,
  evaluateLandRentDial,
  evaluateIndustrialLocater,
  evaluateTransportHub,
  evaluateSustainabilityGears,
} from '../src/book2-models';
import { phaseFromTrackPoint, phaseTrackPoint, type PhaseTrack } from '../src/textbook-model-input';
import { processTimeline } from '../src/textbook-timeline';
import { flatModelSvg } from '../src/textbook-flat-model';

describe('Geography Book 2 catalog & page mapping', () => {
  it('covers all 5 chapters plus appendices with valid PDF bounds', () => {
    expect(TITLE).toBe('人教版地理必修二');
    expect(contents.length).toBe(6);
    expect(LAST_PDF).toBe(133);
    expect(LAST_PRINTED_PAGE).toBe(124);
    expect(SPREADS).toBe(67);
    expect(numberedPage(6)).toBe(1);
    expect(numberedPage(129)).toBe(124);
    expect(pdfAt(1, 'right')).toBe(2);
  });

  it('preserves 5 archived bookmark targets with valid page coordinates', () => {
    expect(figures).toHaveLength(5);
    for (const f of figures) {
      expect(f.pdf).toBeGreaterThanOrEqual(6);
      expect(f.pdf).toBeLessThanOrEqual(LAST_PDF);
      expect(f.rect).toHaveLength(4);
    }
  });
});

describe('Book 2 scientific instrument models', () => {
  it('separates obstacles from return migration, without recycling beads', () => {
    expect(evaluateMigrationBalance(1,1).beamAngle).toBeLessThan(0);
    expect(evaluateMigrationBalance(1,2).beamAngle).toBeGreaterThan(0);
    expect(evaluateMigrationBalance(1,1).beadPositions).toEqual(evaluateMigrationBalance(1,2).beadPositions);
    expect(evaluateMigrationBalance(1,3).beadPositions[7]).toBeLessThan(.47);
    for(let sel=0;sel<5;sel++){
      let prev=evaluateMigrationBalance(0,sel);
      for(let j=1;j<=20;j++){
        const state=evaluateMigrationBalance(j/20,sel);
        expect(state.beadPositions).toHaveLength(8);
        state.beadPositions.forEach((x,i)=>{
          expect(x).toBeGreaterThan(0);
          expect(x).toBeLessThan(1);
          expect((x-prev.beadPositions[i])*(sel===4?-1:1)).toBeGreaterThanOrEqual(-1e-9);
        });
        prev=state;
      }
    }
  });

  it('maps unnumbered pages and returns real rent intersections',()=>{
    expect(printedPage(130)).toBe('后记');
    expect(printedPage(131)).toBe('致谢');
    for(const i of [1,2]) {
      const {rents}=evaluateLandRentDial(rentBreaks[i]);
      expect(rents[i-1]).toBeCloseTo(rents[i],8);
    }
    expect(evaluateLandRentDial(1).zone).toBe('industrial');
  });

  it('Land Rent Dial transitions cleanly from commercial (OA) to residential (AB) to industrial (BC)', () => {
    expect(evaluateLandRentDial(0.1).zone).toBe('commercial');
    expect(evaluateLandRentDial(0.35).zone).toBe('residential');
    expect(evaluateLandRentDial(0.85).zone).toBe('industrial');
  });

  it('Industrial Locater pulls factory carriage toward the dominant factor node', () => {
    for (let sel = 0; sel < 5; sel++) {
      const s = evaluateIndustrialLocater(0.9, sel);
      const dominantNode = s.nodes[sel];
      const dot = s.carriageX * dominantNode.x + s.carriageZ * dominantNode.z;
      expect(dot).toBeGreaterThan(0.25);
    }
  });

  it('Each transport case raises its own city for observation', () => {
    const canalEra = evaluateTransportHub(0.1);
    const railEra = evaluateTransportHub(0.55);
    const portEra = evaluateTransportHub(0.92);
    expect(canalEra.canalCityScale).toBeGreaterThan(canalEra.railCityScale);
    expect(railEra.railCityScale).toBeGreaterThan(railEra.canalCityScale);
    expect(portEra.portCityScale).toBeGreaterThan(0.9);
  });

  it('preserves the gear ratio while the waste stock builds or recedes',()=>{
    for(const mode of [0,1,2]){
      const start=evaluateSustainabilityGears(0,mode);
      const end=evaluateSustainabilityGears(1,mode);
      if(mode===1)expect(end.wasteAccumulation).toBeGreaterThan(start.wasteAccumulation);
      if(mode===2)expect(end.wasteAccumulation).toBeLessThan(start.wasteAccumulation);
      for(let i=0;i<=50;i++){
        const s=evaluateSustainabilityGears(i/50,mode);
        for(const angle of [s.ecoAngle,s.econAngle,s.socialAngle])
          expect(centreTeeth*s.governorAngle+planetTeeth*angle).toBeCloseTo(0,8);
      }
    }
  });

  it('covers every condition and keeps timeline stops and SVG tied to the same state',()=>{
    for(const f of figures){
      for(const [i,name] of f.controls!.entries()){
        const p=f.controlPhases?.[i]??.55;
        const info=processTimeline(f,p,i);
        if(f.controlPhases){
          expect(info.replacesChoices).toBe(true);
          expect(info.activeStop).toBe(i);
          expect(info.stops[i].label).toBe(name);
        }
        for(const phase of [0,.25,p,.75,1]){
          const svg=flatModelSvg(f,phase,i);
          expect(svg).not.toMatch(/undefined|NaN|Infinity|协同指数|00 \/ 00/);
        }
        expect(flatModelSvg(f,0,i)).not.toEqual(flatModelSvg(f,1,i));
      }
    }
  });
  it('generates timeline metadata and valid 2D SVG for every figure', () => {
    for (const f of figures) {
      const tl = processTimeline(f, 0.5, 0);
      expect(tl).not.toBeNull();
      expect(tl!.title.length).toBeGreaterThan(4);
      const svg = flatModelSvg(f, 0.5, 0);
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    }
  });
});
it('keeps a grabbed bead under the pointer in either direction, including the short blocked route', () => {
  for (const selection of [0,1,2,3,4]) {
    const bead = (p:number) => evaluateMigrationBalance(p,selection).beadPositions[2] * 96;
    const track:PhaseTrack = {start:[bead(0),14,23], end:[bead(1),14,23], travel:migrationRail};
    for (const phase of [.1,.24,.53,.78,.92]) {
      const [x,y] = phaseTrackPoint(phase,track);
      expect(x).toBeCloseTo(bead(phase),8);
      expect(phaseFromTrackPoint(x,y,track,0)).toBeCloseTo(phase,8);
    }
  }
});
