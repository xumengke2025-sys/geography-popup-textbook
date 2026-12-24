import {bids,rentStops} from './textbook-lessons';
/** The same normalized positions drive the bench, diagrams and annotations.
 * Values express comparisons within a lesson, never estimated statistics. */
const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (p: number, a = 0, b = 1) => {
  const t = unit((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
function preset<T>(rows: readonly T[], selection: number): T {
  return rows[Math.max(0, Math.min(rows.length - 1, Math.floor(selection)))];
}

const migration = [
  ['两地对照', 2, 2, '推力和拉力都促使人离开原居地', '左盘表示离开的原因，右盘表示前往目的地的原因。即使横梁水平，两种因素也能同时促进迁移。'],
  ['推力增强', 4, 2, '原居地受灾，离开的意愿增强', '保持右盘不变。左盘加重，横梁向左倾，轨道上的人群仍向右移。'],
  ['拉力增强', 2, 4, '目的地增加岗位，吸引人口迁入', '保持左盘不变。右盘加重，横梁向右倾，示踪珠与推力增强时向同一方向移动。'],
  ['迁移受阻', 2, 2, '迁移成本上升，通行受限', '两盘与对照组相同。闸门落下，示踪珠停在闸前。迁移受阻本身不能说明人口会回流。'],
  ['返乡就业', 2, 2, '家乡出现新岗位，部分人选择返乡', '本例跟踪已迁出的人。家乡产生新的吸引力，示踪珠从右侧出发，向左侧返回。'],
] as const;
// The first and last frames hold briefly as the scale settles. Map pointer
// displacement through the inverse of the same smoothstep used for playback.
export const migrationRail = {
  position: (phase: number) => smooth(phase, .08, .96),
  phase: (position: number) => position <= 0 ? 0 : position >= 1 ? 1 :
    .08 + .88 * (.5 + Math.sin(Math.asin(2 * position - 1) / 3)),
};
export function evaluateMigrationBalance(phase: number, selection: number) {
  const [modeLabel, pushWeights, pullWeights, headline, summary] = preset(migration, selection);
  const gate = modeLabel === '迁移受阻', home = modeLabel === '返乡就业';
  const t = migrationRail.position(phase);
  const change = smooth(phase, 0, .3);
  const netDrive = home ? -1 : gate ? .08 : (pushWeights + pullWeights) / 6;
  const beadPositions = Array.from({length:8}, (_,i) => {
    const origin = .036 + i * .055;
    return home ? 1 - origin - .54 * t : origin + (gate ? .036 : .54 * netDrive) * t;
  });
  return {
    modeLabel, headline, summary, pushWeights, pullWeights, netDrive,
    friction: gate ? 1 : 0, beamAngle: (pullWeights - pushWeights) * .095 * change,
    beadPositions, change,
  };
}

export const rentLines = bids.map(({name:label,start:base,end},i)=>({
  id:['commercial','residential','industrial'][i],label,base,slope:base/end,span:['OA','AB','BC'][i],
}));
export const rentBreaks=[0,rentStops[0],rentStops[2],1];
export function evaluateLandRentDial(phase: number) {
  const distance = unit(phase);
  const rents = rentLines.map(l => Math.max(0, l.base-l.slope*distance));
  const i = distance < rentBreaks[1] ? 0 : distance < rentBreaks[2] ? 1 : 2;
  const {id:zone,label,span} = rentLines[i];
  const [headline,summary] = [
    ['中心地段，商业付租能力最高','商业依赖客流。离开市中心，商业愿意付的地租下降最快。观察红线与绿线在 A 点相交。'],
    ['越过 A 点，住宅付租能力最高','在 A、B 之间，比较同一距离的三条线。住宅的绿线高于商业和工业两条线。'],
    ['越过 B 点，工业付租能力最高','工业占地大，对中心客流依赖较弱，蓝线下降最缓。这里只比较地租，实际布局还受交通和规划影响。'],
  ][i];
  const a=smooth(distance,rentBreaks[1]-.032,rentBreaks[1]+.032);
  const b=smooth(distance,rentBreaks[2]-.032,rentBreaks[2]+.032);
  const edge = distance===1;
  const stop=rentStops.findIndex(d=>Math.abs(d-distance)<.001);
  const contact=[
    ['A · 商住同高','A 点两条最高轨相交','商业与住宅都高于工业。游标越过 A，最高点从红轨换到绿轨，商业区让位给住宅区。'],
    ['商工交点 · 住宅区','红蓝两轨相交，为什么不换区？','看金环，绿轨仍在两轨上方。商业和工业出价相同，却都低于住宅，所以住宅圈继续升起。'],
    ['B · 住工同高','B 点的最高轨再次交接','绿轨和蓝轨并列最高。再向外走，工业能付的地租超过住宅，蓝色外圈升起。'],
  ][stop];
  return {
    distance, rents, zone, zoneLabel: contact?contact[0]:edge?'城市边界 C':label+'区 · '+span,
    headline: contact?contact[1]:edge?'到达模型的用地边界':headline,
    summary: contact?contact[2]:edge?'C 点的工业付租能力降至零。向左回看 BC 段，蓝线始终在另外两条线之上。':summary,
    lift:[1-a,a-b,b],leadScrewAngle:distance*Math.PI*16,
  };
}

const factories = [
  ['制糖厂','甘蔗量大，制糖厂靠近产区','甘蔗榨糖后重量明显减小。就近加工，能减少远距离运输原料的费用。'],
  ['啤酒厂','成品运输量大，宜靠近市场','酿造时会加入大量水。若其他条件相近，在消费地附近灌装，能减少运输成品的费用。'],
  ['电解铝厂','电解耗电量大，电价影响选址','在供电稳定的前提下，较低的电价可显著降低生产成本。看厂房向动力一侧移动。'],
  ['服装加工厂','缝制用工多，劳动力影响选址','普通服装加工需要较多熟练工人。劳动力供给充足、用工成本适宜的地区更有吸引力。'],
  ['芯片研发中心','研发依赖人才与技术交流','高校、研究机构和相关企业集聚，便于招聘专业人才和协作研发。'],
] as const;
export const factors = ['原料','市场','动力','劳动力','技术'];
export function evaluateIndustrialLocater(phase:number,selection:number) {
  const [typeLabel,headline,summary]=preset(factories,selection);
  const dominant = factories.findIndex(row=>row[0]===typeLabel);
  const settled = smooth(phase,0,.91);
  const nodes = factors.map((label,i)=>{
    const angle=Math.PI*(-.5+i*.4);
    return {label,angle,x:Math.cos(angle),z:Math.sin(angle),weight: i===dominant ? .24+.76*settled : .24};
  });
  const focus=nodes[dominant];
  return {typeLabel,headline,summary,nodes,dominantFactor:focus.label,settled,
    carriageX:focus.x*.51*settled,carriageZ:focus.z*.51*settled};
}

const transport = [
  ['运河 · 扬州','航道交会，货物在码头集散','京杭大运河与长江水运相接，转运和商贸促进扬州发展。航运条件变化后，这种区位优势也会改变。'],
  ['铁路 · 石家庄','铁路交会，车站带动城市发展','多条铁路在此交会，客货集散带动仓储、商业和工厂向车站周围集中。'],
  ['海港 · 新加坡','扼守海峡，港口连接国际航线','新加坡地处马六甲海峡东端附近。船舶停靠、货物转运带动港口服务和城市发展。'],
];
export const transportStops = [.16,.5,.84];
export function evaluateTransportHub(phase:number) {
  const p=unit(phase), eraIndex = Math.min(2,Math.floor(p*3));
  const [eraLabel,headline,summary]=transport[eraIndex];
  // Separate exhibits rise to the viewing position in turn. No city time series.
  const scales=transportStops.map(t=>1-.66*smooth(Math.abs(t-p),.075,.26));
  const route=(i:number)=>smooth(p,i/3,(i+1)/3);
  return {eraIndex,eraLabel,headline,summary,canalCityScale:scales[0],railCityScale:scales[1],portCityScale:scales[2],
    bargeT:route(0),trainT:route(1),shipT:route(2),switchAngle:(scales[0]-scales[2])*.8};
}
const systems = [
  ['协调发展','利用资源要给生态恢复留出时间','资源利用与再生相适应，排放控制在环境自净能力以内。红柱保持低位，三组齿轮平稳联动。'],
  ['高耗高排','排放超过自净能力，废弃物积累','观察右侧红柱。环境压力上升会制约生产和生活，整个系统逐渐放慢。'],
  ['减量回收','减少排放，给环境留出恢复时间','从高负荷起步。清洁生产、回收再利用持续减少新增排放，存量逐步下降，系统逐渐恢复。'],
];
export const centreTeeth=24, planetTeeth=20;
export function evaluateSustainabilityGears(phase:number,selection:number) {
  const [modeLabel,headline,summary]=preset(systems,selection);
  const p=unit(phase), high=selection===1, recovery=selection===2;
  const wasteAccumulation=high ? .12+.78*smooth(p) : recovery ? .90-.72*smooth(p) : .12;
  // Integrate v=1-0.86*smoothstep(p) or its reverse. Never spin meshing wheels independently.
  const integral=p*p*p*(1-.5*p);
  const turns=high ? p-.86*integral : recovery ? .14*p+.86*integral : p;
  const governorAngle=turns*2*Math.PI*2;
  const angle=-governorAngle*centreTeeth/planetTeeth;
  return {modeLabel,headline,summary,governorAngle,ecoAngle:angle,econAngle:angle,socialAngle:angle,
    wasteAccumulation,beadFlowT:turns};
}
