import {studies} from './book2-studies';
import { plates, rentStops } from './textbook-lessons';
/** Page numbers and wording follow the locally verified PEP Geography Compulsory Book 2. */
export const TITLE = '人教版地理必修二';
export const PAGE_W = 793.70526;
export const PAGE_H = 1122.51953;
export const LAST_PDF = 133;
/** The source ends at printed p.124 (PDF 129), followed by an afterword, acknowledgements and two blanks (PDF 130-133). */
export const LAST_PRINTED_PAGE = 124;
export const SPREADS = 67;

export const pageUrl = (pdf: number, thumb = false) =>
  `${import.meta.env.BASE_URL}textbook/${thumb ? 'thumb' : 'page'}-${String(pdf).padStart(3, '0')}.jpg`;

export const pdfAt = (spread: number, side: 'left' | 'right'): number | null => {
  const n = side === 'left' ? spread * 2 - 1 : spread * 2;
  return spread > 0 && n >= 2 && n <= LAST_PDF ? n : null;
};

export const spreadAt = (pdf: number) => Math.ceil(pdf / 2);

export const numberedPage = (pdf: number): number | null =>
  pdf >= 6 && pdf <= LAST_PRINTED_PAGE + 5 ? pdf - 5 : null;

export const printedPage = (pdf: number) =>
  pdf > LAST_PRINTED_PAGE + 5
    ? pdf === 130 ? '后记' : pdf === 131 ? '致谢' : '留白 ' + (pdf-131)
    : pdf >= 6
      ? String(pdf - 5)
      : pdf === 4
        ? '目录 1'
        : pdf === 5
          ? '目录 2'
          : pdf === 2
            ? '扉页'
            : '版权页';

export function spreadPageLabel(spread: number): string {
  if (spread === 0) return '封面';
  const pages = (['left', 'right'] as const)
    .map(side => pdfAt(spread, side))
    .filter((pdf): pdf is number => pdf !== null);
  return pages.map(printedPage).join('—');
}

export interface Section {
  title: string;
  page: number;
  type?: 'study' | 'appendix';
}

export const contents: { title: string; page: number; sections: Section[] }[] = [
  {
    title: '第一章　人口',
    page: 1,
    sections: [
      { title: '第一节　人口分布', page: 2 },
      { title: '第二节　人口迁移', page: 8 },
      { title: '第三节　人口容量', page: 16 },
      { title: '问题研究　如何看待农民工现象', page: 21, type: 'study' },
    ],
  },
  {
    title: '第二章　乡村和城镇',
    page: 23,
    sections: [
      { title: '第一节　乡村和城镇空间结构', page: 24 },
      { title: '第二节　城镇化', page: 31 },
      { title: '第三节　地域文化与城乡景观', page: 42 },
      { title: '问题研究　从市中心到郊区，你选择住在哪里', page: 51, type: 'study' },
    ],
  },
  {
    title: '第三章　产业区位因素',
    page: 53,
    sections: [
      { title: '第一节　农业区位因素及其变化', page: 54 },
      { title: '第二节　工业区位因素及其变化', page: 63 },
      { title: '第三节　服务业区位因素及其变化', page: 71 },
      { title: '问题研究　实体商店何去何从', page: 77, type: 'study' },
    ],
  },
  {
    title: '第四章　交通运输布局与区域发展',
    page: 79,
    sections: [
      { title: '第一节　区域发展对交通运输布局的影响', page: 80 },
      { title: '第二节　交通运输布局对区域发展的影响', page: 87 },
      { title: '问题研究　城市交通如何疏堵', page: 93, type: 'study' },
    ],
  },
  {
    title: '第五章　环境与发展',
    page: 95,
    sections: [
      { title: '第一节　人类面临的主要环境问题', page: 96 },
      { title: '第二节　走向人地协调——可持续发展', page: 101 },
      { title: '第三节　中国国家发展战略举例', page: 109 },
      { title: '问题研究　低碳食品知多少', page: 120, type: 'study' },
    ],
  },
  {
    title: '附录',
    page: 123,
    sections: [
      { title: '附录一　本书主要地理词汇中英文对照表', page: 123, type: 'appendix' },
      { title: '附录二　本套书常用地图图例', page: 124, type: 'appendix' },
    ],
  },
];

export function sectionAt(pdf: number) {
  const page = pdf - 5;
  const ch = [...contents].reverse().find(c => page >= c.page);
  return ch?.sections.slice().reverse().find(s => page >= s.page)?.title ?? ch?.title ?? TITLE;
}

export type Effect =
  | 'study'
  | 'service-hexagon' | 'urban-rate' | 'rain-calendar' | 'land-feedback'
  | 'migration-balance'
  | 'land-rent-dial'
  | 'industrial-locater'
  | 'transport-hub'
  | 'sustainability-gears';

export interface Figure {
  id: string;
  pdf: number;
  title: string;
  effect: Effect;
  extension?: boolean;
  sourcePages?: readonly number[];
  selectionLimit?: number;
  rect: [number, number, number, number];
  photo?: boolean;
  origin?: 'text';
  marker?: [number, number];
  keepOnPage?: [number, number, number, number][];
  controls?: string[];
  controlPhases?: number[];
  playback?: 'once';
  restartOnSelection?: boolean;
  note: string;
}

export const archivedFigures: Figure[] = [
  {
    id: 'migration-balance', effect: 'migration-balance', pdf: 15, rect: [.07,.17,.65,.35],
    title: '图1.13　人口迁移的推力与拉力',
    controls: ['两地对照','推力增强','拉力增强','迁移受阻','返乡就业'],
    playback: 'once', restartOnSelection: true,
    note: '教材第 10 页。砝码数表示影响的相对强弱，横梁只比较两类因素。双轨上的珠子表示一组迁移者，位移和数量都没有统计单位。返乡案例单独跟踪已迁出的人。'
  },
  {
    id: 'land-rent-dial', effect: 'land-rent-dial', pdf: 33, marker:[.934,.48], rect: [.09,.30,.48,.31],
    title: '图2.7　付租能力与功能分区',
    controls: ['商业区','A 点','商工相交','B 点','工业区'],
    controlPhases: [.08,...rentStops,.68], playback: 'once',
    note: '教材第 28 页。三条线分别表示商业、住宅、工业在不同距离上愿意支付的最高地租。把卡尺移到商工交点，比较上面的住宅报价。只有最高报价易主，圈层才换挡。横轴与纵轴均为相对值，城市圆盘是理想化的空间示意。'
  },
  {
    id: 'industrial-locater', effect: 'industrial-locater', pdf: 69, rect: [.36,.14,.52,.29],
    title: '图3.18　工业区位的主导因素',
    controls: ['制糖厂','啤酒厂','电解铝厂','服装加工厂','芯片研发'],
    playback: 'once', restartOnSelection: true,
    note: '教材第 64 页。选择一种工业，观察五条绳中哪一条带动厂房移动。滑轮方向是对区位偏好的示意，不能据此计算最低成本或真实厂址。'
  },
  {
    id: 'transport-hub', effect: 'transport-hub', pdf: 96, origin:'text', marker:[.89,.68], rect:[.11,.39,.48,.22],
    title: '交通枢纽与聚落发展',
    controls: ['运河 · 扬州','铁路 · 石家庄','海港 · 新加坡'],controlPhases:[.16,.5,.84],playback:'once',
    note: '教材第 87、91 页。三处地点是独立案例。沙盘依次抬高正在观察的聚落，便于看清水路、铁路和海运的集散作用。高度不表示城市规模，顺序不表示历史分期。'
  },
  {
    id: 'sustainability-gears', effect:'sustainability-gears', pdf:107, rect:[.22,.49,.56,.32],
    title:'图5.9　可持续发展的三个系统',
    controls:['协调发展','高耗高排','减量回收'],playback:'once',restartOnSelection:true,
    note:'教材第 102 页。生态是基础，经济是条件，社会是目的。中心轮表示人的管理调控，红柱表示废弃物存量。齿轮转速用于表现相互制约，不能换算成实际经济增速。'
  },
];


function apparatus(id:Effect,title:string,rect:Figure['rect'],markerY:number,note:string):Figure {
  const lesson=plates[id];
  const compare=id==='land-feedback';
  return {id,effect:id,title,pdf:lesson.page+5,rect,marker:[.935,markerY],note,playback:'once',
    controls:compare?['持续开垦','停止扩张并保土']:lesson.stops.map(stop=>stop[0]),
    controlPhases:compare?undefined:lesson.stops.map(stop=>stop[1])};
}

// A problem can refer to a diagram without purporting to reproduce its data.
// Keep controls on the outside margin, including the two independent studies on p.84.
const problems:Figure[]=studies.map(s=>{
  const pdf=s.page+5;
  const y=s.page===84?(s.id==='frozen-road'?.39:.73):.55;
  return {id:s.id,effect:'study',pdf,origin:'text',marker:[pdf%2?.058:.942,y],
    title:(s.ref?'图'+s.ref+'　':'')+s.name,rect:[.14,y-.16,.72,.32],
    note:'第 '+s.page+' 页'+(s.ref?'，联系图 '+s.ref:'')+'。'+s.rule,
    controls:s.stops.map(([label])=>label),controlPhases:s.stops.map(([,p])=>p),playback:'once'};
});
export const figures:Figure[]=[
  ...problems,
  ...archivedFigures,
  apparatus('urban-rate','图2.19　城镇化进程',[.09,.46,.81,.4],.59,
    '第 35 页。两只探针始终相隔相同时间。蓝针读期末城镇人口比重，红尺读两针的高度差。曲线和数字用于比较阶段，不对应具体国家或年份。'),
  apparatus('service-hexagon','图2.29　六边形服务范围的形成',[.1,.52,.78,.18],.59,
    '第 41 页。假定地势平坦、出行成本与直线距离成正比，各镇提供相同服务。画圆时看覆盖半径，划界时假定居民能到达最近的镇。最后把乙镇移远，检验等间距这个前提。'),
  apparatus('rain-calendar','图3.7　水稻种植与雨热同期',[.11,.69,.75,.2],.76,
    '第 57 页。假设北半球某地 6—8 月为高温需水期。每根蓝柱代表一个月的降水量，旋转内盘只改变降水的季节分配。未计灌溉、蓄水及品种差异，数值为示意。'),
  apparatus('land-feedback','图5.4　过度垦殖与资源环境承载力',[.1,.68,.76,.19],.75,
    '第 98 页，联系第 16 页图 1.22。用耕地面积乘以单产得到总产量。假设垦殖超过一定规模后水土流失加剧，单产滞后下降。两种情景同时改变扩张和保土条件，产量是示例，不能直接换算人口容量。'),
].sort((a,b)=>a.pdf-b.pdf);
export const focusTopics = new Set([
  'hu-line','net-migration','population-change','resource-staves',
  'land-rent-dial','urban-share','urban-rate','dispatch','service-hexagon','terrace-water',
  'rain-calendar','factory-load','cluster','market-threshold','delivery',
  'transfer','frozen-road','turpan','queue','bus-lane',
  'self-cleaning','land-feedback','land-screen','maritime','food-life'
]);
export const figuresAt = (spread: number) => {
  const left = pdfAt(spread, 'left');
  const right = pdfAt(spread, 'right');
  const visible=figures.filter(f=>plates[f.id]&&(f.pdf===left||f.pdf===right));
  if(spread===spreadAt(21))visible.push({...figureById('land-feedback')!,pdf:21,rect:[.1,.62,.76,.24],marker:[.932,.73],title:'图1.22　资源环境承载力的变化'});
  return visible;
};

export const figureById = (id: string) => figures.find(f => f.id === id);
