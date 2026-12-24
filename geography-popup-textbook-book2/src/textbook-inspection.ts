import type { Effect } from './textbook-catalog';

export interface InspectionTarget {
  target: string;
  label: string;
}

const TARGETS: Record<Effect, InspectionTarget[]> = {
  study:[{target:'overview',label:'整体'},{target:'reading',label:'近看机构'}],
  'service-hexagon':[{target:'overview',label:'整体'},{target:'cell',label:'等距边界'},{target:'pair',label:'两镇连线'}],
  'urban-rate':[{target:'overview',label:'整体'},{target:'probes',label:'双针读数'}],
  'rain-calendar':[{target:'overview',label:'整体'},{target:'summer',label:'高温期'},{target:'rainDial',label:'雨量计'}],
  'land-feedback':[{target:'overview',label:'整体'},{target:'area',label:'面积与单产'},{target:'grain',label:'总产量'}],
  'migration-balance': [
    { target: 'overview', label: '整体' },
    { target: 'push', label: '左盘推力' },
    { target: 'pull', label: '右盘拉力' },
    { target: 'track', label: '迁移轨' },
  ],
  'land-rent-dial': [
    { target: 'overview', label: '整体' },
    { target: 'rails', label: '付租斜轨' },
    { target: 'rings', label: '功能圈层' },
  ],
  'industrial-locater': [
    { target: 'overview', label: '整体' },
    { target: 'carriage', label: '厂房滑车' },
    { target: 'pulleys', label: '砝码滑轮' },
  ],
  'transport-hub': [
    { target: 'overview', label: '整体' },
    { target: 'canal', label: '运河港' },
    { target: 'rail', label: '铁路枢纽' },
    { target: 'port', label: '深水海港' },
  ],
  'sustainability-gears': [
    { target: 'overview', label: '整体' },
    { target: 'governor', label: '中央调控' },
    { target: 'ecology', label: '生态轮' },
  ],
};

export function inspectionTargets(effect: Effect, _selection?: number): InspectionTarget[] {
  return TARGETS[effect] ?? [];
}
