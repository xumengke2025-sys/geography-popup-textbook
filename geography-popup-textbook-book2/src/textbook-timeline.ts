import {studyById} from './book2-studies';
import {rentStops,change,level,harvest,seasons,plates} from './textbook-lessons';
import type { Figure } from './textbook-catalog';
import {
  evaluateMigrationBalance,
  evaluateLandRentDial,
  evaluateIndustrialLocater,
  evaluateTransportHub,
  evaluateSustainabilityGears,
} from './book2-models';

export interface ProcessStop {
  label: string;
  phase: number;
  selection?: number;
}

export interface ProcessTimeline {
  key: string;
  stage: string;
  title: string;
  text: string;
  count: string;
  progressLabel: string;
  stops: ProcessStop[];
  activeStop: number;
  cyclic: boolean;
  replacesChoices?: boolean;
}

export function seekProcessPhase(from: number, to: number, progress: number, cyclic: boolean): number {
  const t = Math.min(1, Math.max(0, progress));
  const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  if (!cyclic) return from + (to - from) * ease;
  let diff = to - from;
  if (diff > 0.5) diff -= 1;
  if (diff < -0.5) diff += 1;
  return (((from + diff * ease) % 1) + 1) % 1;
}

export function processTimeline(figure: Figure, phase: number, selection: number): ProcessTimeline {
  const p = Math.min(1, Math.max(0, phase));
  const stops:ProcessStop[] = figure.id==='land-feedback'?plates[figure.id].stops.map(([label,phase])=>({label,phase})):(figure.controlPhases ?? []).map((phase, i) => ({phase, label:figure.controls![i], selection:i}));
  const entry = (s: { headline:string; summary:string }, stage:string, progressLabel:string, activeStop=-1) => ({
    key: figure.id + '-' + stage + '-' + activeStop, stage, title:s.headline, text:s.summary,
    count:stops.length ? (activeStop+1)+' / '+stops.length : '', progressLabel, stops, activeStop,
    cyclic:false, replacesChoices:stops.length>0,
  });
  function reading(index:number,stage:string,headline:string,summary:string){
    const row=entry({headline,summary},stage,plates[figure.id].control,index);
    return {...row,key:row.key+headline+summary,replacesChoices:figure.id!=='land-feedback'};
  }
  switch (figure.effect) {
    case 'study':{
      const problem=studyById.get(figure.id)!;
      const i=Math.round(p*(stops.length-1));
      const {headline,summary}=problem.evaluate(p);
      return reading(i,problem.id==='maritime'?'界限示意':problem.id==='hu-line'&&p===1?'1935 年 · 约数':'假设演算',headline,summary);
    }
    case 'service-hexagon':{
      if(p<.23)return reading(0,'扩大半径','服务半径还不够','各镇的圆尚未接触。继续扩大半径，先看两座城镇之间。');
      if(p===.23)return reading(0,'两圆相切','三镇之间还有空隙','相邻两个圆刚刚接触时，三个镇围成的三角形中心仍在圆外。继续张开分规，看空隙何时消失。');
      if(p<.46)return reading(1,'扩大半径','两圆重叠，三镇间仍有空隙','两圆已经相交。三镇等距点仍在圆外，继续扩大半径。');
      if(p===.46)return reading(1,'覆盖空隙','填满空隙，邻镇却有重叠','圆心到三镇等距点的距离比镇间距的一半更长。继续扩大半径可以覆盖空隙，重叠区又该归谁？');
      if(p<=.58)return reading(2,'甲乙两镇','等距的居民住在哪里？','红尺穿过两镇连线的中点，并与连线垂直。尺上任意一点到两镇一样远，两侧居民分别去较近的镇。');
      if(p<=.8)return reading(3,'六个邻镇','六条分界线围出一个区域','对六个方向重复划界，留下离甲镇最近的一侧。邻镇等距且方向均匀，才会得到正六边形。');
      return reading(4,'改变镇距','移走乙镇，哪条边会动？','乙镇沿槽向右下方移动，红边始终平分两镇间距并垂直于连线。就近选择仍成立，六边形却不再规则。');
    }
    case 'urban-rate':{
      const {end,gain}=change(p),i=p<.27?0:p<.73?1:2;
      return reading(i,['初期','中期','后期'][i]+' · 等长时段','期末比重 '+level(end).toFixed(1)+'%','这段时间增加 '+gain.toFixed(1)+' 个百分点。'+['初期曲线低而平，城镇化水平低、增长慢。','红尺较长，增长快。此时期末比重还没有达到最高。','蓝针位置高，红尺却很短。水平高也可以增长慢。'][i]);
    }
    case 'rain-calendar':{
      const {offset,summer}=seasons(p);
      return reading(Math.round(offset/2),'雨季推迟 '+offset+' 个月','6—8 月共 '+summer+' 毫米','全年仍为 1080 毫米。'+(offset===0?'高温期正好遇上雨季，三根高柱都在红弧内。':'同样的年雨量，落在高温需水期的雨少了。若无其他水源，水稻可能缺水。'));
    }
    case 'land-feedback':{
      const protect=selection===1,{area,yieldPerArea,total}=harvest(p,protect);
      return reading(Math.round(p*3),protect?'停止扩张并保土':'持续开垦','收获 '+total.toFixed(1)+' 吨',area.toFixed(1)+' 公顷 × '+yieldPerArea.toFixed(2)+' 吨/公顷。'+(p<=1/3?'单产暂时不变，多开垦能增产。':protect?'面积维持在 120 公顷，假设保土使单产保持稳定。':'水土流失使单产降低，新增耕地补不回损失。'));
    }
    case 'migration-balance': {
      const s=evaluateMigrationBalance(p,selection);
      return entry(s,s.modeLabel,'迁移过程');
    }
    case 'land-rent-dial': {
      const s=evaluateLandRentDial(p);
      return entry(s,s.zoneLabel,'距市中心的相对距离',Math.abs(p-rentStops[0])<.001?1:Math.abs(p-rentStops[2])<.001?3:s.zone==='commercial'?0:s.zone==='residential'?2:4);
    }
    case 'industrial-locater': {
      const s=evaluateIndustrialLocater(p,selection);
      return entry(s,s.typeLabel+' · '+s.dominantFactor,'选址过程');
    }
    case 'transport-hub': {
      const s=evaluateTransportHub(p);
      return entry(s,s.eraLabel,'案例对照',s.eraIndex);
    }
    case 'sustainability-gears': {
      const s=evaluateSustainabilityGears(p,selection);
      return entry(s,s.modeLabel,'系统联动');
    }
  }
}
