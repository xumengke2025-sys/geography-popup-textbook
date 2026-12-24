import {design} from './book2-apparatus';
import {studies} from './book2-studies';
export interface InstrumentObservation {
  question: string;
  start: string;
  stops: { target: string; label: string; cue: string; selection?: number }[];
}

export const instrumentObservations: Record<string, InstrumentObservation> = {
  'service-hexagon':{
    question:'圆形服务范围，怎么拼成六边形？',
    start:'拖动分规右脚。圆相切时，先找三个镇中间尚未覆盖的空隙。',
    stops:[
      {target:'cell',label:'看六条边',cue:'每条红边都对应一个邻镇。依次划出六条垂直平分线，留下距甲镇最近的区域。'},
      {target:'pair',label:'移开乙镇',cue:'选择“围成六边”，再沿右侧滑槽把乙镇拖远。边界随两镇的中点移走，也会转动。'},
    ]},
  'urban-rate':{
    question:'城镇化水平最高时，增长也最快吗？',
    start:'平移双针分度尺。两针始终跨过相同的时间，看右针的高度和两针的落差。',
    stops:[{target:'probes',label:'看两针落差',cue:'蓝针的高度表示期末水平。红色竖尺越长，同样长的时间里比重增加得越多。'}]},
  'rain-calendar':{
    question:'年雨量相同，水稻就一样好种吗？',
    start:'转动雨季盘，让蓝柱移出固定的高温期。看右表读数。',
    stops:[{target:'summer',label:'对准高温期',cue:'红色弧段标出 6—8 月。把最高的蓝柱转出这三个月。'},{target:'rainDial',label:'看雨量计',cue:'表针只累计红弧内的三个月。转盘上全年十二根柱子的高度总和保持不变。'}]},
  'land-feedback':{
    question:'耕地增加后，总产量为什么反而下降？',
    start:'向右拖动稻穗签，看绿框何时开始变矮，再切换保土情景。',
    stops:[{target:'area',label:'看两个乘数',cue:'绿色矩形的宽表示面积，高表示单产。单产下降会抵消开垦带来的增产。'},{target:'grain',label:'读总产量',cue:'金针越过起始刻度再落回去，说明短期增产可以和长期减产同时出现。'}]},
  'migration-balance': {
    question: '横梁倾向不同，人口会往同一方向移动吗？',
    start: '切换推力和拉力，观察珠子向哪一端移动。',
    stops: [
      { target: 'push', label: '推力盘', cue: '左盘砝码代表灾害、污染与贫困等迁出地推力。' },
      { target: 'pull', label: '拉力盘', cue: '右盘砝码代表就业、收入与教育医疗等迁入地拉力。' },
      { target: 'track', label: '迁移轨', cue: '按住珠子沿轨道拖动，回看人群移动的方向。' },
    ],
  },
  'land-rent-dial': {
    question: '三处交点，为什么只有两处分界？',
    start: '拖动游标，金环跟随最高的滚轮。试着停在商工交点，再比较 A 和 B。',
    stops: [
      { target: 'rails', label: '付租斜轨', cue: '商业斜轨最陡、住宅居中、工业最缓。' },
      { target: 'rings', label: '功能圈层', cue: '付租最高的功能区在同心圆城市沙盘中自动升起。' },
    ],
  },
  'industrial-locater': {
    question: '换一种产品，厂房会靠近哪里？',
    start: '切换五类导向型工业，观察外圈砝码升降与中央厂房滑车的平衡点迁移。',
    stops: [
      { target: 'carriage', label: '厂房滑车', cue: '沿亮色绳索，看厂房向主导因素一侧移动。' },
      { target: 'pulleys', label: '五向滑轮', cue: '沿着红绳看，砝码下降，厂房滑车向这一侧移动。' },
    ],
  },
  'transport-hub': {
    question: '三个城市分别靠什么集散客货？',
    start: '三个地点分别展示一种交通优势，抬高的建筑表示正在观察的案例。',
    stops: [
      { target: 'canal', label: '运河', cue: '运河连接长江水系，南北货物在扬州转运，商贸随之繁荣。' },
      { target: 'rail', label: '铁路', cue: '京汉铁路与正太铁路在石家庄交会，车站周围逐渐形成城区。' },
      { target: 'port', label: '海港', cue: '新加坡港连接多条国际航线，大量货物在这里换船转运。' },
    ],
  },
  'sustainability-gears': {
    question: '废弃物持续积累，会影响哪几组齿轮？',
    start: '比较高耗高排和减量回收时，红柱的高度与齿轮的转速。',
    stops: [
      { target: 'governor', label: '管理调控轮', cue: '中央黄铜主轮代表人的管理调控，协调外围三大系统。' },
      { target: 'ecology', label: '生态基础轮', cue: '红柱显示废弃物存量。看环境压力如何影响整个轮系。' },
    ],
  },
};

for(const s of studies){
  instrumentObservations[s.id]={
    question:s.question,start:design(s.id)[2]+'，改变'+s.control+'。读数单位为 '+s.unit+'。',
    stops:[{target:'reading',label:'近看机构',cue:s.rule}]
  };
}
export function observationQuestion(id: string): string {
  return instrumentObservations[id]?.question ?? '';
}
