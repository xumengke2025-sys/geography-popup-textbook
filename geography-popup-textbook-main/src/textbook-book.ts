import {frontispieceMap} from './textbook-illumination';
import {illuminateLeaf,pageHeight,pageTop,pageWidth,pageLeft} from './textbook-leaf';
import { makeMusicBox, type CoverChime } from './textbook-music-box';
import { THREE as T, createRenderer, createStage, createBook, createLight, Popout, createPost, LiquidGlass } from './reference/engine.js';
import { TextbookIllustration, LIFT_MARGIN } from './textbook-illustration';
import { SpecimenLighting } from './textbook-specimen-cloth';
import { dressDesk } from './textbook-desk';
import { dressBookCraft } from './textbook-book-craft';
import { pdfAt, pageUrl, SPREADS, focusFiguresAt as figuresAt, spreadAt, type Figure } from './textbook-catalog';
import { advanceCrank, isDragInput, isPhaseInput, nearestDialStop, phaseDialPoint, phaseFromSpatialDialPoint, phaseTrackPoint, phaseFromTrackPoint, type PhaseInput, type DragInput, type IndexedDial, type ModelInput, type ModelInputChange } from './textbook-model-input';
import { fitModelViewport, measureProjectedLabel } from './textbook-framing';
import { BookCameraMotion, blendCameraPose, lessonObservationAngle, observationCameraArc, type CameraPose } from './textbook-camera-motion';
import { INSTRUMENT_LIGHT_LAYER } from './textbook-solid-materials';
import { loadSolarInstrument } from './textbook-solar-instrument';
import { loadFieldInstrument } from './textbook-field-instruments';
import { loadMuseumExhibit, type LoadMuseumOptions } from './textbook-museum-mount';
import tideSpec from './assets/tide-instrument.json';
import orrerySpec from './assets/orrery-museum.json';
import soilSpec from './assets/soil-instrument.json';
import thermalSpec from './assets/thermal-instrument.json';
import aeolianSpec from './assets/aeolian-instrument.json';
import earthquakeSpec from './assets/earthquake-instrument.json';
import earthSpec from './assets/earth-instrument.json';
import densitySpec from './assets/density-instrument.json';
import karstSpec from './assets/karst-instrument.json';
import atmosSpec from './assets/atmosphere-instrument.json';
import wavesSpec from './assets/waves-instrument.json';
import soilProfileSpec from './assets/soil-profile-instrument.json';
import riverSpec from './assets/river-instrument.json';
import typhoonSpec from './assets/typhoon-instrument.json';
import strataSpec from './assets/strata-instrument.json';
import salinitySpec from './assets/salinity-instrument.json';
import breezeSpec from './assets/breeze-instrument.json';
import waterCycleSpec from './assets/water-cycle-instrument.json';
import { bindTideInstrument, type MuseumController, type MuseumFocusTarget, type MuseumHoverHit, type MuseumPointerResult } from './textbook-tide-instrument';
import { HoverHighlighter, intersectMuseumPart } from './textbook-museum-interaction';
import { StagedUnfold } from './textbook-museum-kinematics';
import { playWoodSeatThud } from './textbook-foley';
import { bindOrreryInstrument } from './textbook-orrery-instrument';
import { bindSoilInstrument } from './textbook-soil-instrument';
import { bindThermalInstrument } from './textbook-thermal-instrument';
import { bindAeolianInstrument } from './textbook-aeolian-instrument';
import { bindEarthquakeInstrument } from './textbook-earthquake-instrument';
import { bindEarthInstrument } from './textbook-earth-museum';
import { bindDensityInstrument } from './textbook-density-museum';
import { bindKarstInstrument } from './textbook-karst-museum';
import { bindAtmosphereInstrument } from './textbook-atmosphere-museum';
import { bindWavesInstrument } from './textbook-waves-museum';
import { bindSoilProfileInstrument } from './textbook-soil-profile-museum';
import { bindRiverInstrument } from './textbook-river-museum';
import { bindTyphoonInstrument } from './textbook-typhoon-museum';
import { bindStrataInstrument } from './textbook-strata-museum';
import { bindSalinityInstrument } from './textbook-salinity-museum';
import { bindBreezeInstrument } from './textbook-breeze-museum';
import { bindWaterCycleInstrument } from './textbook-water-cycle-museum';
import { createInstrumentStudio } from './textbook-instrument-studio';

export const rectMm=(f:Figure)=>({x:pageLeft(f.pdf)+f.rect[0]*pageWidth,y:pageTop+f.rect[1]*pageHeight,w:f.rect[2]*pageWidth,h:f.rect[3]*pageHeight});
type Entry={figure:Figure;pop:any;art:TextbookIllustration;phase:number;selection:number;showAssembly:boolean};
type GrabOffset={x:number;y:number;z:number};

interface MuseumEntrySpec {
  path: string;
  options: LoadMuseumOptions;
  bind: (model: Awaited<ReturnType<typeof loadMuseumExhibit>>) => MuseumController;
}

const MUSEUM_EXHIBITS: Record<string, MuseumEntrySpec> = {
  tides: {
    path: 'instruments/tide-instrument.glb',
    options: { side: 'right', anchor: tideSpec.pageAnchor },
    bind: bindTideInstrument,
  },
  solar: {
    path: 'instruments/orrery-instrument.glb',
    options: { side: 'right', anchor: orrerySpec.pageAnchor },
    bind: bindOrreryInstrument,
  },
  'soil-composition': {
    path: 'instruments/soil-instrument.glb',
    options: { side: 'left', anchor: soilSpec.pageAnchor },
    bind: bindSoilInstrument,
  },
  thermal: {
    path: 'instruments/thermal-instrument.glb',
    options: { side: 'left', anchor: thermalSpec.pageAnchor },
    bind: bindThermalInstrument,
  },
  aeolian: {
    path: 'instruments/aeolian-instrument.glb',
    options: { side: 'right', anchor: aeolianSpec.pageAnchor },
    bind: bindAeolianInstrument,
  },
  earthquake: {
    path: 'instruments/earthquake-instrument.glb',
    options: { side: 'right', anchor: earthquakeSpec.pageAnchor },
    bind: bindEarthquakeInstrument,
  },
  earth: {
    path: 'instruments/earth-instrument.glb',
    options: { side: 'left', anchor: earthSpec.pageAnchor },
    bind: bindEarthInstrument,
  },
  density: {
    path: 'instruments/density-instrument.glb',
    options: { side: 'right', anchor: densitySpec.pageAnchor },
    bind: bindDensityInstrument,
  },
  karst: {
    path: 'instruments/karst-instrument.glb',
    options: { side: 'right', anchor: karstSpec.pageAnchor },
    bind: bindKarstInstrument,
  },
  atmosphere: {
    path: 'instruments/atmosphere-instrument.glb',
    options: { side: 'right', anchor: atmosSpec.pageAnchor },
    bind: bindAtmosphereInstrument,
  },
  waves: {
    path: 'instruments/waves-instrument.glb',
    options: { side: 'right', anchor: wavesSpec.pageAnchor },
    bind: bindWavesInstrument,
  },
  soil: {
    path: 'instruments/soil-profile-instrument.glb',
    options: { side: 'right', anchor: soilProfileSpec.pageAnchor },
    bind: bindSoilProfileInstrument,
  },
  river: {
    path: 'instruments/river-instrument.glb',
    options: { side: 'left', anchor: riverSpec.pageAnchor },
    bind: bindRiverInstrument,
  },
  typhoon: {
    path: 'instruments/typhoon-instrument.glb',
    options: { side: 'right', anchor: typhoonSpec.pageAnchor },
    bind: bindTyphoonInstrument,
  },
  history: {
    path: 'instruments/strata-instrument.glb',
    options: { side: 'right', anchor: strataSpec.pageAnchor },
    bind: bindStrataInstrument,
  },
  salinity: {
    path: 'instruments/salinity-instrument.glb',
    options: { side: 'left', anchor: salinitySpec.pageAnchor },
    bind: bindSalinityInstrument,
  },
  breeze: {
    path: 'instruments/breeze-instrument.glb',
    options: { side: 'left', anchor: breezeSpec.pageAnchor },
    bind: bindBreezeInstrument,
  },
  water: {
    path: 'instruments/water-cycle-instrument.glb',
    options: { side: 'right', anchor: waterCycleSpec.pageAnchor },
    bind: bindWaterCycleInstrument,
  },
};

const KEY_LIGHT_DIR = new T.Vector3(-410, 460, 310).normalize();
const UP_AXIS = new T.Vector3(0, 1, 0);

/** Original Every Joule renderer, now turning the actual textbook's pages. */
export class TextbookBook {
  renderer:any;scene:any;camera:any;book:any;
  reduced=false;running=false;quality='中';processNoteInset=0;processNoteLeftInset=0;controlInset=170;
  observationInset=0;
  onFigure:(f:Figure)=>void=()=>{};onOpen:()=>void=()=>{};onNavigate:(n:number)=>void=()=>{};onRead:(pdf:number)=>void=()=>{};onHover:(f:Figure|null)=>void=()=>{};onLost=()=>{};
  onModelInput:(change:ModelInputChange)=>void=()=>{};
  onSceneViewChange:(detail:boolean)=>void=()=>{};
  private stage:any;private post:any;private glass:any;private observer:ResizeObserver;
  private images=new Map<number,HTMLImageElement>();private pending=new Map<number,Promise<HTMLImageElement>>();
  private entry:Entry|null=null;private dead=false;private contextLost=false;private busy=false;private zoomSide:'left'|'right'|null=null;
  private focus=new T.Vector3(105,0,0);private ray=new T.Raycaster();private mouse=new T.Vector2();private orbit=0;private elevation=1.1;private zoom=1;
  private drag:{id:number;x:number;y:number;moved:boolean;pan:boolean;model:ReturnType<TextbookBook['pickModel']>;phaseOffset?:GrabOffset;crank?:{angle:number;phase:number}}|null=null;
  private modelHover:any=null;
  private cue:HTMLDivElement;private cuePoint:any=null;private cueUntil=0;
  private inkAmount=-1;private shadowTime=0;private prevShadow='';private shadowRevision=0;
  private sceneView:'book'|'detail'='book';
  private cameraMotion = new BookCameraMotion({position:[-155,340,380],focus:[105,0,0]});
  private openingPose:CameraPose|null=null;
  private paperPose:CameraPose|null=null;
  private closingPose:CameraPose|null=null;
  private paperZoomSide:'left'|'right'|null=null;
  private paperZoom=1;
  private closing:Promise<void>|null=null;
  private observing=false;
  private observationTime=0;
  private observationBase={orbit:0,elevation:.72};
  specimenLighting = true;
  private museum?: Awaited<ReturnType<typeof loadMuseumExhibit>>;
  private museumController?: MuseumController;
  private tide?: ReturnType<typeof bindTideInstrument>;
  private mechanismView=false;
  private handleAngle:number|null=null;
  private museumHolding=false;
  private museumOrbit=0;
  private museumElevation:number|null=null;
  private readonly museumPan=new T.Vector3();
  private museumFocus?: MuseumFocusTarget;
  private museumHover?: MuseumHoverHit;
  private museumHoverPoint?: InstanceType<typeof T.Vector3>;
  private readonly museumHighlighter = new HoverHighlighter();
  private museumPhase=0;
  private museumSelection=0;
  private museumRequest = 0;
  private readonly museumUnfold = new StagedUnfold();
  private readonly museumSeatOrigin = new T.Vector3();
  private readonly museumSeatNormal = new T.Vector3();
  private specimenLights: SpecimenLighting;
  coverChime?:CoverChime;
  private box:ReturnType<typeof makeMusicBox>;
  private desk:ReturnType<typeof dressDesk>;
  private bookCraft:ReturnType<typeof dressBookCraft>;
  private instrumentStudio:ReturnType<typeof createInstrumentStudio>;
  private legacyKey:any;
  constructor(private host:HTMLElement){
    const canvas=document.createElement('canvas');canvas.setAttribute('aria-label','人教版地理必修一立体课本。通过目录或方向键翻页，点击原插图展开。');canvas.style.touchAction='none';host.append(canvas);
    this.cue=document.createElement('div');this.cue.className='model-touch-cue';this.cue.hidden=true;this.cue.setAttribute('aria-hidden','true');this.cue.innerHTML='<i></i><span></span>';host.append(this.cue);
    this.renderer=createRenderer(canvas);this.renderer.info.autoReset=false;
    this.renderer.localClippingEnabled=true;
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.05;
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.instrumentStudio=createInstrumentStudio(this.renderer, (env) => {
      if (this.dead) return;
      this.scene.environment = env;
      this.museum?.setEnvironment(env);
      this.bookCraft?.setEnvironment(env);
      if (this.entry?.pop) this.entry.pop.instrumentEnvironment = env;
    });
    const light=createLight();
    this.book=createBook({renderer:this.renderer,nSpreads:SPREADS,leaf:.105,hiPx:8,loPx:.65,light,drawPage:(k:number,side:'left'|'right',c:CanvasRenderingContext2D)=>this.drawPage(k,side,c)});
    this.bookCraft=dressBookCraft(this.book,this.renderer,this.instrumentStudio.texture);
    this.stage=createStage(this.renderer,{deskTop:this.book.dims.Yb-this.book.dims.BOARD,light});this.scene=this.stage.scene;this.camera=this.stage.camera;this.scene.add(this.book.group);
    this.desk=dressDesk(this.stage,this.book,this.renderer);
    this.box=makeMusicBox(this.scene,this.stage.deskTop);
    this.camera.fov=32;this.camera.updateProjectionMatrix();
    const previousKey=this.stage.key;
    this.legacyKey=previousKey;
    const key=new T.DirectionalLight('#fff0db',2.55);
    key.position.set(-410,460,310);
    key.target.position.set(0,0,0);key.castShadow=true;
    Object.assign(key.shadow.camera,{left:-310,right:310,top:310,bottom:-310,near:160,far:1350});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00012;
    key.shadow.normalBias=.045;key.shadow.radius=3.2;
    this.scene.add(key,key.target);
    previousKey.position.copy(key.position);previousKey.target.position.copy(key.target.position);
    previousKey.color.copy(key.color);previousKey.intensity=key.intensity;
    previousKey.visible=false;previousKey.castShadow=false;
    previousKey.shadow.map?.dispose();previousKey.map?.dispose();
    this.stage.key=key;
    const previousEnvironment=this.scene.environment;
    this.scene.environment=this.instrumentStudio.texture;
    this.scene.environmentIntensity=.95;
    previousEnvironment?.dispose();
    this.specimenLights = new SpecimenLighting(this.scene, this.stage.key);
    for(const l of [this.stage.key,this.stage.hemi,...this.stage.spill])l.layers.enableAll();
    this.camera.layers.enable(INSTRUMENT_LIGHT_LAYER);
    const instrumentFill=new T.DirectionalLight('#cfdfef',.43);
    instrumentFill.position.set(410,300,-300);instrumentFill.target.position.set(80,70,-20);
    instrumentFill.layers.set(INSTRUMENT_LIGHT_LAYER);this.scene.add(instrumentFill,instrumentFill.target);
    this.renderer.shadowMap.autoUpdate=false;
    this.post=createPost({renderer:this.renderer,scene:this.scene,camera:this.camera,ao:true,tone:'aces'});
    if(this.post.ao){
      Object.assign(this.post.ao.configuration,{
        aoRadius:7.5,distanceFalloff:1.8,intensity:1.65,
        aoSamples:12,denoiseSamples:6,denoiseRadius:5,halfRes:true,
      });
      this.post.ao.configuration.color=new T.Color('#231a12');
    }
    this.glass=new LiquidGlass();this.glass.uniforms.get('uExposure').value=0;this.post.addEffect(this.glass);this.post.vignette.offset=.28;this.post.vignette.darkness=.44;
    this.camera.position.set(-155,340,380);this.camera.lookAt(this.focus);
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.setQuality('中');
    canvas.addEventListener('pointerdown',this.down);canvas.addEventListener('pointermove',this.move);canvas.addEventListener('pointerup',this.up);canvas.addEventListener('pointercancel',this.cancel);canvas.addEventListener('lostpointercapture',this.cancel);canvas.addEventListener('dblclick',this.double);canvas.addEventListener('wheel',this.wheel,{passive:false});canvas.addEventListener('webglcontextlost',this.lost);canvas.addEventListener('webglcontextrestored',this.restored);
    canvas.addEventListener('pointerleave',this.leave);canvas.addEventListener('contextmenu',this.contextMenu);
  }
  private syncShadowFrustum(){
    const key=this.stage.key;
    if(this.museum){
      const box=new T.Box3().setFromObject(this.museum.group);
      const center=box.getCenter(new T.Vector3());
      key.target.position.copy(center);
      key.position.copy(center).addScaledVector(KEY_LIGHT_DIR,660);
      Object.assign(key.shadow.camera,{left:-165,right:165,top:165,bottom:-165,near:180,far:1150});
    }else{
      key.target.position.set(0,0,0);
      key.position.set(-410,460,310);
      Object.assign(key.shadow.camera,{left:-310,right:310,top:310,bottom:-310,near:160,far:1350});
    }
    key.shadow.camera.updateProjectionMatrix();
    key.updateMatrixWorld();key.target.updateMatrixWorld();
    if(this.legacyKey){
      this.legacyKey.position.copy(key.position);
      this.legacyKey.target.position.copy(key.target.position);
    }
    this.prevShadow='';
    this.renderer.shadowMap.needsUpdate=true;
  }
  private async load(pdf:number){
    const found=this.images.get(pdf);if(found)return found;
    const waiting=this.pending.get(pdf);if(waiting)return waiting;
    const promise=(async()=>{const image=new Image();image.src=pageUrl(pdf);await image.decode();if(this.dead)return image;
      this.images.set(pdf,image);this.book.invalidatePage(spreadAt(pdf),pdf%2?'left':'right');return image;})();
    this.pending.set(pdf,promise);try{return await promise}finally{this.pending.delete(pdf)}
  }
  async prepare(spread:number){
    await document.fonts.ready;
    await Promise.all([this.ensure(spread||1),this.desk.ready,this.bookCraft.ready,this.instrumentStudio.ready]);
    if(this.dead)return;
    const mat=this.book.materials.plateMat;
    mat.map?.dispose();
    mat.map=frontispieceMap('atlas');
    mat.needsUpdate=true;
  }
  async ensure(spread:number){
    const needed=['left','right'].map(side=>pdfAt(spread,side as any)).filter((v): v is number=>v!==null);
    await Promise.all(needed.map(p=>this.load(p)));
    this.trim(spread);
    for(const n of [spread-1,spread+1])if(n>=1&&n<=SPREADS)for(const side of ['left','right'] as const){const p=pdfAt(n,side);if(p)this.load(p).catch(()=>{})}
  }
  private trim(spread:number){for(const [pdf] of this.images)if(Math.abs(spreadAt(pdf)-spread)>2)this.images.delete(pdf)}
  private drawPage(k:number,side:'left'|'right',c:CanvasRenderingContext2D){
    const pdf=pdfAt(k,side),image=pdf?this.images.get(pdf):undefined;
    illuminateLeaf(c,pdf??0,side==='left',image);
    if(!image||!pdf)return;
    if(this.entry?.figure.pdf===pdf&&this.entry.pop.state!=='print'){
      const r=rectMm(this.entry.figure);this.entry.art.erase(c,r.x,r.y,r.w,r.h,1-this.entry.pop.printAlpha);
    }
  }
  get hasMuseumExhibit(){return !!this.museum}
  get museumInspectionTargets(){return this.museumController?.focusTargets ?? []}
  get museumInspectionTarget(){return this.museumFocus?.target ?? 'overview'}
  async mountMuseumExhibit(url:string, view:'book'|'detail'='book') {
    await this.closeFigure();
    await this.attachMuseum(url,view);
  }
  private async attachMuseum(url:string,view:'book'|'detail',spec?:MuseumEntrySpec,current=()=>true) {
    const request=++this.museumRequest, spread=this.book.openSpread;
    if(!spread)throw Error('Open the textbook before mounting an exhibit');
    const model=await loadMuseumExhibit(url,this.book,spread,this.instrumentStudio.texture,spec?.options);
    if(this.dead||!current()||request!==this.museumRequest||this.book.openSpread!==spread){model.dispose();return}
    let controller: MuseumController | undefined;
    try {
      controller = spec?.bind(model);
      model.seat();
      this.museumUnfold.reset(this.reduced);
      controller?.setUnfold?.(this.museumUnfold.progress);
    } catch (error) {
      controller?.dispose?.();
      model.dispose();
      throw error;
    }
    this.zoomSide=null;this.resetMuseumCamera();this.museumHolding=false;
    this.museumController=controller;
    if(spec?.path.includes('tide-instrument'))this.tide=controller as ReturnType<typeof bindTideInstrument>;
    this.museum=model;
    this.museumSeatOrigin.copy(model.group.position);
    this.museumSeatNormal.copy(UP_AXIS).applyQuaternion(model.group.quaternion);
    this.applyMuseumUnfold(model);
    this.glass.setRects([],this.renderer.getPixelRatio(),this.host.clientWidth,this.host.clientHeight);
    this.host.closest('main')?.classList.add('metric-exhibit');
    this.scene.add(model.group);this.sceneView=view;
    this.syncShadowFrustum();
  }
  async goTo(n:number){
    this.setAutoOrbit(false);
    this.busy=true;this.zoomSide=null;this.orbit=0;this.elevation=1.1;this.zoom=1;
    try{await this.closeFigure();this.zoomSide=null;this.zoom=1;if(n>0)await this.ensure(n);
      if(this.reduced)this.book.setPosition(n);else await this.book.goTo(n,{duration:.95});
      this.trim(n||1);
    }finally{this.busy=false}
  }
  private frame(f:Figure){
    const k=spreadAt(f.pdf),side=f.pdf%2?'left':'right',r=rectMm(f),o=this.book.pageToWorld(k,side,r.x,r.y+r.h);
    const x=this.book.pageToWorld(k,side,r.x+r.w,r.y+r.h).sub(o).normalize(),z=this.book.pageToWorld(k,side,r.x,r.y+r.h-20).sub(o).normalize().negate();
    const y=new T.Vector3().crossVectors(z,x).normalize();if(y.y<0)y.negate();z.crossVectors(x,y).normalize();o.addScaledVector(y,.45).addScaledVector(z,LIFT_MARGIN);
    return new T.Matrix4().makeBasis(x,y,z).setPosition(o);
  }
  async openFigure(f:Figure,phase=0,selection=0,current=()=>true){
    await this.closeFigure();if(!current())return;
    const museumSpec=MUSEUM_EXHIBITS[f.id];
    if(museumSpec){
      await this.load(f.pdf);if(!current()||this.dead)return;
      await this.attachMuseum(import.meta.env.BASE_URL+museumSpec.path,'detail',museumSpec,current);
      if(current())this.setFigure(phase,selection);
      return;
    }
    await Promise.all([this.load(f.pdf), f.effect === 'solar-activity' ? loadSolarInstrument() : loadFieldInstrument(f.id)]);
    if(this.dead||!current())return;
    this.openingPose=this.cameraMotion.pose;this.paperPose=this.cameraMotion.pose;
    this.closingPose=null;this.paperZoomSide=this.zoomSide;this.paperZoom=this.zoom;
    this.zoomSide=null;this.sceneView='detail';this.resetObservation(f.id);
    const r=rectMm(f),pop=new Popout(this.renderer,{frame:this.frame(f),printRect:{x0:-8,x1:r.w+8,y0:LIFT_MARGIN-8,y1:LIFT_MARGIN+r.h+8},pxPerMm:5,cab:new T.Vector2(0,1)});
    pop.instrumentEnvironment=this.instrumentStudio.texture;
    this.scene.add(pop.group);const art=new TextbookIllustration(f,pop,r.w,r.h);
    const floorBounds = art.geometry.bounds.clone().translate(art.geometry.root.position);
    pop.group.updateWorldMatrix(true, false);
    this.specimenLights.seat(pop.group.matrixWorld, floorBounds);
    // Establish the sequence before zooming to the first station or specimen.
    const showAssembly=selection===0&&(f.id==='geo-time'||f.id==='cosmic-scale');
    this.entry={figure:f,pop,art,phase,selection,showAssembly};const res=this.renderer.getDrawingBufferSize(new T.Vector2());pop.setResolution(res.x,res.y);
    this.scene.updateMatrixWorld(true);pop.set('print');if(this.reduced)pop.set('live');else pop.draw();
    this.inkAmount=-1;this.book.invalidatePage(spreadAt(f.pdf),f.pdf%2?'left':'right');
  }
  setFigure(phase:number,selection:number){
    this.museumPhase=phase;this.museumSelection=selection;
    this.museumController?.setState(phase,selection);
    if(this.reduced&&this.museumController?.isSettled)this.museumController.tick?.(0,true);
    if(this.entry){this.entry.phase=phase;this.entry.selection=selection}
  }
  focusSelectedSpecimen(){if(this.entry)this.entry.showAssembly=false}
  private resetObservation(id?:string){
    const angle=lessonObservationAngle(id);
    this.orbit=angle.orbit;this.elevation=angle.elevation;this.zoom=1;
  }
  toggleMechanism(){if(this.museumController?.mechanismBounds){this.setSceneView('detail');this.mechanismView=true}}
  setSceneView(view:'book'|'detail'){
    this.clearMuseumFocus();
    this.mechanismView=false;this.setAutoOrbit(false);this.sceneView=view;this.zoomSide=null;
    this.resetMuseumCamera();
    this.resetObservation(this.entry?.figure.id);
    this.onSceneViewChange(this.viewingDetail);
  }
  private resetMuseumCamera(){
    this.museumOrbit=0;
    this.museumElevation=null;
    this.museumPan.set(0,0,0);
    this.zoom=1;
    this.setMuseumHover(null);
  }
  private clearMuseumFocus(){
    if(!this.museumFocus)return;
    const previous=this.museumFocus;
    this.museumFocus=undefined;
    previous.onLeave?.();
    this.shadowRevision++;
  }
  setAutoOrbit(enabled:boolean){
    this.observing=enabled&&!!this.entry&&this.entry.pop.state==='live'&&!this.closing&&!this.busy&&!this.drag&&!this.reduced&&this.sceneView==='detail'&&this.zoomSide===null&&this.contextAvailable;
    if(this.observing){this.observationTime=0;this.observationBase={orbit:this.orbit,elevation:this.elevation}}
  }
  get autoOrbit(){return this.observing&&!this.reduced&&!!this.entry&&!this.closing}
  closeFigure():Promise<void>{
    if(this.museum){this.cancel();this.clearMuseumFocus()}
    this.handleAngle=null;this.museumHolding=false;this.tide=undefined;this.mechanismView=false;
    this.museumController?.dispose?.();this.museumController=undefined;
    this.museumRequest++;this.museum?.dispose();this.museum=undefined;
    this.host.closest('main')?.classList.remove('metric-exhibit');
    this.syncShadowFrustum();
    if(this.closing)return this.closing;
    this.closing=this.releaseFigure().finally(()=>{this.closing=null});
    return this.closing;
  }
  private async releaseFigure(){
    this.setAutoOrbit(false);
    const e=this.entry;if(!e)return;
    this.cancel();this.setModelHover(null);
    this.running=false;
    this.closingPose=this.cameraMotion.pose;this.openingPose=null;
    if(this.reduced)e.pop.set('print');else if(e.pop.state!=='print')await e.pop.undraw();
    if(this.entry!==e)return;
    this.specimenLights.reset();
    this.entry=null;this.zoomSide=this.paperZoomSide;this.zoom=this.paperZoom;
    this.closingPose=null;this.paperPose=null;
    this.scene.remove(e.pop.group);this.book.invalidatePage(spreadAt(e.figure.pdf),e.figure.pdf%2?'left':'right');
    e.art.dispose();
    const geoms=new Set<any>(),mats=new Set<any>();
    e.pop.group.traverse((o:any)=>{if(o.geometry)geoms.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)});
    for(const set of e.pop.sets){if(set.flatGeometry)geoms.add(set.flatGeometry);if(set.geometry)geoms.add(set.geometry)}
    for(const g of geoms)g.dispose();for(const m of mats)m.dispose();
    for(const m of [...e.pop.inkMats,...e.pop.paperMats])if(!mats.has(m))m.dispose();
    e.pop.print.target.dispose();e.pop.print.flipped.dispose();e.pop.print.depthTarget.dispose();e.pop.print.flipMat.dispose();e.pop.print.visMat.dispose();e.pop.print.flipScene.traverse((o:any)=>o.geometry?.dispose());e.pop.shadowDepth?.dispose();this.prevShadow='';
  }
  setZoom(side:'left'|'right'|null){this.setAutoOrbit(false);this.zoomSide=side;this.zoom=1}
  setQuality(q:string){
    this.quality=q;
    if(this.post?.ao){
      this.post.ao.enabled=q!=='低';
      Object.assign(this.post.ao.configuration,q==='高'
        ?{aoSamples:16,denoiseSamples:8,halfRes:false}
        :{aoSamples:10,denoiseSamples:6,halfRes:true});
    }
    const shadowSize=q==='高'?4096:2048;
    const key=this.stage?.key;
    if(key&&key.shadow.mapSize.x!==shadowSize){
      key.shadow.mapSize.set(shadowSize,shadowSize);
      key.shadow.map?.dispose();key.shadow.map=null;
    }
    this.resize();this.prevShadow='';
  }
  private resize(){const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;
    const q=this.quality;
    // Supersample thin gilded edges even on a 1× panel. Cap the render target
    // on large monitors, and keep the low setting at native CSS resolution.
    const budget=q==='高'?8100000:4600000;
    const area=Math.max(1,w*h);
    const ratio=q==='高'?Math.max(1.8,devicePixelRatio):Math.max(1.35,devicePixelRatio);
    const density=q==='低'?1:Math.max(1,Math.min(q==='高'?2:1.55,ratio,Math.sqrt(budget/area)));
    if(this.renderer.getPixelRatio()!==density)this.renderer.setPixelRatio(density);
    this.renderer.setSize(w,h);this.stage.setSize(w,h);this.post.setSize(w,h);if(this.entry){const s=this.renderer.getDrawingBufferSize(new T.Vector2());this.entry.pop.setResolution(s.x,s.y)}}
  setGlass(rects:any[]){this.glass.setRects(this.museum?[]:rects,this.renderer.getPixelRatio(),this.host.clientWidth,this.host.clientHeight)}
  get contextAvailable(){return !this.dead&&!this.contextLost&&!this.renderer.getContext().isContextLost()}
  get playbackReady(){return !!this.museumController || !!this.tide || !!this.entry&&this.entry.pop.state==='live'&&!this.closing}
  private applyMuseumUnfold(model: Awaited<ReturnType<typeof loadMuseumExhibit>>,pose=StagedUnfold.sample(this.museumUnfold.progress)){
    model.group.position.copy(this.museumSeatOrigin).addScaledVector(this.museumSeatNormal,pose.seatOffsetMetres*model.unitsPerMetre);
    model.setContactAlpha(pose.contactAlpha);
    model.setEffectsAlpha(pose.effects);
  }
  private museumDirection(){
    return this.museumFocus?.direction ??
      this.museumController?.defaultDirection?.(this.sceneView,this.mechanismView) ??
      new T.Vector3(.28,.77,1);
  }
  update(dt:number,render=true){
    if(this.dead)return;this.book.update(dt);
    const exhibitOpen=!!this.museum||!!this.entry;
    this.bookCraft.setExhibitOpen(exhibitOpen);
    this.desk.setExhibitOpen(exhibitOpen,this.viewingDetail);
    const e=this.entry;
    const draw=render&&this.contextAvailable;
    if(e)e.pop.update(dt,draw?this.scene:undefined);
    if(!draw)return;
    let movingMuseumShadow=false;
    if(this.museum){
      if(!this.museumUnfold.settled){
        const wasSeated=this.museumUnfold.seated;
        const pose=this.museumUnfold.step(dt,this.reduced);
        this.applyMuseumUnfold(this.museum,pose);
        this.museumController?.setUnfold?.(this.museumUnfold.progress);
        if(!wasSeated&&this.museumUnfold.seated)playWoodSeatThud(this.reduced);
      }
      const change=this.museumController?.tick?.(dt,this.reduced);
      if(change)this.applyMuseumInput(change,false);
      movingMuseumShadow=this.museum.tickEffects(dt,this.reduced);
      this.museumHighlighter.tick(dt,this.reduced);
    }
    if(this.observing){
      if(this.reduced||this.drag||!e||e.pop.state!=='live'||this.closing||this.sceneView!=='detail'||this.zoomSide!==null)this.setAutoOrbit(false);
      else{
        this.observationTime+=Math.max(0,Math.min(.1,dt));
        const angle=observationCameraArc(this.observationBase,this.observationTime);
        this.orbit=angle.orbit;this.elevation=angle.elevation;
      }
    }
    this.renderer.info.reset();
    if(e){
      e.art.update(e.phase,e.selection,true,this.running?dt:0,this.reduced);
      const amount=Math.round(e.pop.printAlpha*30);
      if(amount!==this.inkAmount){this.inkAmount=amount;this.book.invalidatePage(spreadAt(e.figure.pdf),e.figure.pdf%2?'left':'right')}
    }
    const open=T.MathUtils.smoothstep(Math.min(this.book.position,1),0,1),d=this.book.dims,centre=new T.Vector3(d.CX+(d.W+d.OVER)/2,d.Yb+d.T/2,0);
    const target=centre.clone().add(new T.Vector3(4,-8,6)).lerp(new T.Vector3(12,22,2),open);
    let direction=centre.clone().add(new T.Vector3(-300,360,400)).lerp(new T.Vector3(12,530,285),open).sub(target),distance=direction.length();
    const aspect=this.camera.aspect;if(aspect<1.6)distance*=Math.pow(1.6/aspect,aspect<1?.75:.9);
    // Leave the introductory type beside the live binding, then centre the open spread.
    if(open<1 && this.host.clientWidth>=760 && !this.entry && !this.museum){
      distance*=1+(aspect<1.45?.16:.115)*(1-open);
      const right=new T.Vector3().crossVectors(UP_AXIS,direction).normalize();
      target.addScaledVector(right,-.295*(1-open)*distance*Math.tan(this.camera.fov*Math.PI/360)*aspect);
    }
    if(this.zoomSide&&this.book.openSpread){target.copy(this.book.pageToWorld(this.book.openSpread,this.zoomSide,96,126));direction=new T.Vector3(0,1,.08);distance=(aspect<.8?390:325)*this.zoom}
    if(e&&this.zoomSide===null){
      const closeUp=this.sceneView==='detail'&&!e.showAssembly;
      const localBounds=closeUp?e.art.focusBounds:e.art.bounds,
        bounds=localBounds.clone().applyMatrix4(e.pop.group.matrixWorld),centre=bounds.getCenter(new T.Vector3());
      target.copy(centre);direction=new T.Vector3(Math.sin(this.orbit)*(e.figure.effect==='solar-distribution'?1.8:.8),this.elevation*(e.figure.effect==='vegetation'&&e.selection>=4?.68:1),1).normalize();
      const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),direction).normalize(),up=new T.Vector3().crossVectors(direction,right).normalize();
      const corners:any[]=[];
      const landmarks = closeUp ? e.art.framingPoints : null;
      if (landmarks) for (const p of landmarks) corners.push(p.applyMatrix4(e.pop.group.matrixWorld).sub(centre));
      else for(const x of [localBounds.min.x,localBounds.max.x])for(const y of [localBounds.min.y,localBounds.max.y])for(const z of [localBounds.min.z,localBounds.max.z])corners.push(new T.Vector3(x,y,z).applyMatrix4(e.pop.group.matrixWorld).sub(centre));
      const fit=fitModelViewport(corners.map(p=>[p.dot(right),p.dot(up),p.dot(direction)]),this.host.clientWidth,this.host.clientHeight,this.camera.fov,86+this.processNoteInset,this.controlInset,Math.max(this.observationInset,this.processNoteLeftInset));
      distance=fit.distance*this.zoom;
      target.addScaledVector(up,-fit.shift*this.zoom).addScaledVector(right,-fit.shiftX*this.zoom);
      const detailBlend=this.sceneView==='detail'?1:0;
      if(detailBlend<1){
        const points:any[]=[];
        for(const side of ['left','right'])for(const u of [0,95,190])for(const v of [0,125,250])
          points.push(this.book.pageToWorld(this.book.openSpread,side,u,v));
        for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])
          points.push(new T.Vector3(x,y,z));
        const detailTarget=target.clone(),detailDistance=distance;
        distance=this.fitView(points,direction,target)*this.zoom;
        target.lerp(detailTarget,detailBlend);distance=T.MathUtils.lerp(distance,detailDistance,detailBlend);
      }
    }
    if(this.museum && this.zoomSide===null) {
      const focusBounds=this.museumFocus?.bounds;
      const box=(typeof focusBounds==='function'?focusBounds():focusBounds) ??
        (this.mechanismView?this.museumController?.mechanismBounds:undefined) ??
        this.museumController?.exhibitBounds ?? new T.Box3().setFromObject(this.museum.group);
      const centre=box.getCenter(new T.Vector3());
      const baseDir=this.museumDirection();
      const pitch=T.MathUtils.clamp(this.museumElevation??Math.atan2(baseDir.y,Math.hypot(baseDir.x,baseDir.z)),-.38,1.28);
      direction=new T.Vector3().setFromSphericalCoords(1,Math.PI/2-pitch,Math.atan2(baseDir.x,baseDir.z)+this.museumOrbit);
      const points=[];
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(new T.Vector3(x,y,z));
      if(this.sceneView==='book'){
        for(const side of ['left','right'])for(const x of [0,190])for(const z of [0,250])
          points.push(this.book.pageToWorld(this.book.openSpread,side,x,z));
      }
      target.copy(centre);distance=this.fitView(points,direction,target,!!this.museumController)*this.zoom;
      target.add(this.museumPan);
    }
    let destination:CameraPose={position:direction.normalize().multiplyScalar(distance).add(target).toArray(),focus:target.toArray()};
    if(e&&this.openingPose&&e.pop.state!=='live'){
      destination=blendCameraPose(this.openingPose,destination,e.art.unfoldProgress);
    }else if(e?.pop.state==='live')this.openingPose=null;
    if(e&&this.closingPose&&this.paperPose)
      destination=blendCameraPose(this.closingPose,this.paperPose,1-e.art.unfoldProgress);
    const holdingControl=this.museumHolding||this.handleAngle!==null||isDragInput(this.drag?.model?.input);
    const pose=holdingControl?this.cameraMotion.pose:this.cameraMotion.step(destination,dt,this.reduced,this.drag?12:9);
    this.focus.fromArray(pose.focus);this.camera.position.fromArray(pose.position);
    this.camera.lookAt(this.focus);this.camera.updateMatrixWorld();this.stage.update(this.camera);
    if(e){const frameRotation=new T.Quaternion().setFromRotationMatrix(e.pop.group.matrixWorld);e.art.faceLabels(frameRotation.invert().multiply(this.camera.quaternion))}
    this.specimenLights.update(!!e && this.specimenLighting && this.viewingDetail, e?.art.unfoldProgress ?? 0, dt, this.reduced);
    this.updateCue();
    const museumAnimating=!!this.museum&&(movingMuseumShadow||!this.museumUnfold.settled||
      this.museumController?.isSettled?.()===false||this.museumHolding||this.running);
    const key=[this.specimenLights.settled,this.museum?.group.uuid,this.museumPhase,this.museumSelection,this.tide?.turns,this.book.position,e?.pop.state,this.sceneView,this.zoomSide,this.quality,e?.phase,e?.selection,this.shadowRevision,museumAnimating,this.reduced].join(':');this.shadowTime+=dt;
    const forming=!!e&&e.pop.state!=='live'&&e.pop.state!=='print';
    const movingBox=this.box.update(this.camera,open,this.coverChime?.key,this.coverChime?.phase??0,this.reduced);
    this.renderer.shadowMap.needsUpdate=this.busy||forming||movingBox||
      (key!==this.prevShadow||museumAnimating||!!e&&this.running)&&this.shadowTime>=1/20;
    if(this.renderer.shadowMap.needsUpdate){this.prevShadow=key;this.shadowTime=0}this.post.render(dt);
  }
  private fitView(points:any[],direction:any,target:any,museum=false){
    const forward=direction.clone().normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),forward).normalize(),up=new T.Vector3().crossVectors(forward,right).normalize();
    const extents=[right,up,forward].map(axis=>{const values=points.map(p=>p.dot(axis));return[Math.min(...values),Math.max(...values)]});
    target.set(0,0,0);[right,up,forward].forEach((axis,i)=>target.addScaledVector(axis,(extents[i][0]+extents[i][1])/2));
    if(museum){
      const corners:[number,number,number][]=points.map(point=>{
        const delta=point.clone().sub(target);
        return [delta.dot(right),delta.dot(up),delta.dot(forward)];
      });
      if(this.museumFocus&&this.museumController){
        // Retain some adjacent apparatus when the selected object is only a bead or a probe.
        const contextRadius=this.museumFocus.target.startsWith('planet-') ? .125 : .19;
        const radius=this.museumController.exhibitBounds.getSize(new T.Vector3()).length()*contextRadius;
        corners.push([-radius,0,0],[radius,0,0],[0,radius*.62,0],[0,-radius*.62,0]);
      }
      const fit=fitModelViewport(corners,this.host.clientWidth,this.host.clientHeight,this.camera.fov,
        86+this.processNoteInset,this.controlInset,Math.max(this.observationInset,this.processNoteLeftInset));
      target.addScaledVector(up,-fit.shift*this.zoom).addScaledVector(right,-fit.shiftX*this.zoom);
      return fit.distance;
    }
    const tan=Math.tan(this.camera.fov*Math.PI/360),bottom=Math.max(.46,1-2*126/this.host.clientHeight),top=Math.max(.35,.88-2*this.processNoteInset/this.host.clientHeight);
    let distance=240;
    for(const point of points){const p=point.clone().sub(target),depth=p.dot(forward),y=p.dot(up);
      distance=Math.max(distance,depth+Math.abs(p.dot(right))/(tan*this.camera.aspect*.91),depth+Math.abs(y)/(tan*(y<0?bottom:top)));
    }
    return distance;
  }
  private pick(x:number,y:number){
    if (this.museum || this.specimenLights.settled) return null;
    const r=this.host.getBoundingClientRect();this.mouse.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);this.ray.setFromCamera(this.mouse,this.camera);
    if(this.book.position<.1)return this.ray.intersectObject(this.book.group,true).length?{cover:true}:null;
    const p=this.book.hitTest(this.ray);if(!p)return null;
    const pdf=pdfAt(p.k,p.side),figure=pdf?figuresAt(p.k).find(f=>{const a=rectMm(f);if(f.marker)return f.pdf===pdf&&Math.abs(p.u-(pageLeft(f.pdf)+f.marker[0]*pageWidth))<6&&Math.abs(p.v-pageTop-f.marker[1]*pageHeight)<6;return f.pdf===pdf&&p.u>=a.x&&p.u<=a.x+a.w&&p.v>=a.y&&p.v<=a.y+a.h}):undefined;
    return{...p,figure,corner:p.v>230&&(p.side==='left'?p.u<25:p.u>165)};
  }
  private setRay(x:number,y:number){const r=this.host.getBoundingClientRect();this.mouse.set((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1);this.ray.setFromCamera(this.mouse,this.camera)}
  private pickModel(x:number,y:number):{object:any;input:ModelInput|null}|null{
    if(!this.entry||this.entry.pop.state!=='live'||this.closing)return null;
    this.setRay(x,y);this.entry.art.geometry.root.updateWorldMatrix(true,true);
    const meshes=this.entry.art.geometry.meshes.filter(mesh=>{for(let node=mesh;node;node=node.parent)if(!node.visible)return false;return true});
    const hit=this.ray.intersectObjects(meshes,false)[0];
    if(hit?.object.userData.modelInput){this.cuePoint=hit.object.worldToLocal(hit.point.clone());return{object:hit.object,input:hit.object.userData.modelInput}}
    const rect=this.host.getBoundingClientRect();
    for(const mesh of meshes){
      if(!isDragInput(mesh.userData.modelInput)&&!(mesh.userData.modelInput&&mesh.userData.smallPointTarget))continue;
      if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
      const sphere=mesh.geometry.boundingSphere,world=sphere.center.clone().applyMatrix4(mesh.matrixWorld),screen=world.clone().project(this.camera);
      if(screen.z<-1||screen.z>1)continue;
      const sx=rect.left+(screen.x+1)*rect.width/2,sy=rect.top+(1-screen.y)*rect.height/2;
      if(Math.hypot(x-sx,y-sy)>22)continue;
      const scale=mesh.getWorldScale(new T.Vector3()),radius=sphere.radius*Math.max(scale.x,scale.y,scale.z);
      if(!hit||hit.distance>=this.camera.position.distanceTo(world)-radius){this.cuePoint=sphere.center.clone();return{object:mesh,input:mesh.userData.modelInput}}
    }
    return hit?{object:hit.object,input:hit.object.userData.modelInput??null}:null;
  }
  private setModelHover(hit:ReturnType<TextbookBook['pickModel']>){
    if(this.modelHover)this.modelHover.userData.modelHovered=false;
    this.modelHover=hit?.input?hit.object:null;
    if(this.modelHover)this.modelHover.userData.modelHovered=true;
    this.renderer.domElement.title='';
    this.cue.hidden=!hit?.input;
    if(hit?.input){this.cue.querySelector('span')!.textContent=hit.input.label.split('；')[0];this.cueUntil=performance.now()+3200;this.cue.dataset.action=isDragInput(hit.input)?'drag':'observe'}
  }
  private updateCue(){
    if(this.museum){this.updateMuseumCue();return}
    if(!this.modelHover||!this.cuePoint||this.entry?.pop.state!=='live'||performance.now()>this.cueUntil){this.cue.hidden=true;return}
    const p=this.cuePoint.clone().applyMatrix4(this.modelHover.matrixWorld).project(this.camera),w=this.host.clientWidth,h=this.host.clientHeight;
    if(p.z < -1 || p.z > 1){this.cue.hidden=true;return}
    this.cue.hidden=false;const x=(p.x+1)*w/2,y=(1-p.y)*h/2;
    this.cue.style.left=`${Math.max(30,Math.min(w-30,x))}px`;this.cue.style.top=`${Math.max(74,Math.min(h-this.controlInset,y))}px`;
    this.cue.dataset.edge=x>w*.65?'left':'right';this.cue.dataset.pressed=String(!!this.modelHover.userData.modelPressed);
    const text=this.cue.querySelector('span')!;text.hidden=false;
    const tw=text.offsetWidth,th=text.offsetHeight,labels=this.labelLayout;
    const note=document.querySelector<HTMLElement>('#process-note');
    const forbidden=note&&!note.hidden?[...labels,note.getBoundingClientRect()]:labels;
    const candidates=[[28,24],[28,-th-24],[-tw-28,24],[-tw-28,-th-24],[-tw/2,38]];
    const free=candidates.find(([dx,dy])=>x+dx>12&&x+dx+tw<w-12&&y+dy>80&&y+dy+th<h-this.controlInset&&
      forbidden.every(r=>Math.min(x+dx+tw,r.right)-Math.max(x+dx,r.left)<-5||Math.min(y+dy+th,r.bottom)-Math.max(y+dy,r.top)<-5));
    if(free){text.style.left=`${free[0]+15}px`;text.style.top=`${free[1]+15}px`;text.style.right='auto'}else text.hidden=true;
  }
  private setMuseumHover(hit:MuseumHoverHit|null){
    this.museumHover=hit??undefined;
    this.museumHoverPoint=hit?.part?.worldToLocal(hit.worldPoint.clone())??hit?.worldPoint;
    this.museumHighlighter.setHovered(hit?.part);
    if(!hit){
      if(this.cue.dataset.museum==='true')this.cue.hidden=true;
      delete this.cue.dataset.museum;
      return;
    }
    this.cue.dataset.museum='true';
    this.cue.dataset.faded='false';
    this.cue.dataset.pressed='false';
    this.cueUntil=performance.now()+1500;
    const label=this.cue.querySelector('span')!;
    label.textContent=hit.label;
    label.hidden=false;
    for(const property of ['left','right','top'])label.style.removeProperty(property);
    this.updateMuseumCue();
  }
  private updateMuseumCue(){
    const point=this.museumHoverPoint?.clone(),now=performance.now();
    if(!this.museumHover||!point||now>this.cueUntil+(this.reduced?0:180)){this.cue.hidden=true;return}
    this.museumHover.part?.localToWorld(point);
    point.project(this.camera);
    if(Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1){this.cue.hidden=true;return}
    const width=this.host.clientWidth,height=this.host.clientHeight;
    const x=(point.x+1)*width/2,y=(1-point.y)*height/2;
    this.cue.hidden=false;
    this.cue.style.left=`${x}px`;
    this.cue.style.top=`${y}px`;
    this.cue.dataset.edge=x>width*.64?'left':'right';
    this.cue.dataset.faded=String(now>this.cueUntil);
  }
  inspect(target:string){
    if(this.museum){
      const targets=this.museumInspectionTargets;
      if(!targets.length)return;
      const next=target==='overview'?undefined:targets.find(option=>option.target===target);
      if(target!=='overview'&&(!next||next===this.museumFocus))return;
      this.clearMuseumFocus();
      this.setAutoOrbit(false);
      this.mechanismView=false;
      this.zoomSide=null;
      this.resetMuseumCamera();
      this.museumFocus=next;
      if(next){this.sceneView='detail';next.onEnter?.()}
      this.shadowRevision++;
      this.onSceneViewChange(this.viewingDetail);
      return;
    }
    if(this.entry){this.entry.art.inspect(target);if(target!=='overview')this.sceneView='detail';this.zoom=1;this.shadowRevision++}
  }
  private pickMuseumFocus(ray: InstanceType<typeof T.Raycaster>){
    const targets=this.museumInspectionTargets;
    if(!this.museum||!targets.length)return undefined;
    const sceneHit=intersectMuseumPart(ray,this.museum.scene);
    let closest: { target: string; distance: number } | undefined;
    for(const focus of targets){
      if(focus.target==='overview')continue;
      const bounds=typeof focus.bounds==='function'?focus.bounds():focus.bounds;
      const hit=focus.part?intersectMuseumPart(ray,focus.part):sceneHit&&bounds.containsPoint(sceneHit.point)?sceneHit:undefined;
      if(hit&&(!closest||hit.distance<closest.distance))closest={target:focus.target,distance:hit.distance};
    }
    return closest?.target;
  }
  private applyMuseumInput(result:MuseumPointerResult, commit:boolean){
    const {focusTarget,toggleMechanism,...change}=result;
    if(toggleMechanism)this.toggleMechanism();
    this.onModelInput({...change,inspection:focusTarget,commit:change.commit??commit});
    if(focusTarget)this.inspect(focusTarget);
  }
  get inspectTargets(){return this.entry?.art.inspectTargets??[]}
  private pointOnPhaseControl(x:number,y:number,input:DragInput){
    if(!this.entry)return null;
    this.setRay(x,y);
    const root=this.entry.art.geometry.root;
    root.updateWorldMatrix(true,false);
    const z=input.kind==='phase-track'?input.track.start[2]:input.dial.center[2];
    const plane=new T.Plane(new T.Vector3(0,0,1),-z);
    if(input.kind==='phase-dial'&&input.dial.plane==='yz')plane.set(new T.Vector3(1,0,0),-input.dial.center[0]);
    if(input.kind==='phase-track' && input.track.start[2]!==input.track.end[2]){
      const start=new T.Vector3(...input.track.start),end=new T.Vector3(...input.track.end);
      const axis=end.clone().sub(start).normalize(),middle=start.clone().lerp(end,.5);
      const normal=root.worldToLocal(this.camera.getWorldPosition(new T.Vector3())).sub(middle);
      normal.addScaledVector(axis,-normal.dot(axis));
      if(normal.lengthSq()<1e-10)return null;
      plane.setFromNormalAndCoplanarPoint(normal.normalize(),middle);
    }
    plane.applyMatrix4(root.matrixWorld);
    const world=this.ray.ray.intersectPlane(plane,new T.Vector3());
    return world?root.worldToLocal(world):null;
  }
  private dragPhaseControl(x:number,y:number,input:PhaseInput,offset?:GrabOffset,commit=false){
    const local=this.pointOnPhaseControl(x,y,input);if(!local||!this.entry)return;
    if(input.kind==='phase-dial'&&input.dial.turns&&this.drag?.crank){
      const crank=this.drag.crank;
      const angle=phaseFromSpatialDialPoint([local.x,local.y,local.z],input.dial,crank.angle);
      crank.phase=advanceCrank(crank.phase,crank.angle,angle,input.dial.turns);crank.angle=angle;
      this.onModelInput({phase:crank.phase,commit});return;
    }
    const px=local.x+(offset?.x??0),py=local.y+(offset?.y??0);
    const phase=input.kind==='phase-dial'?phaseFromSpatialDialPoint([px,py,local.z+(offset?.z??0)],input.dial,this.entry.phase):phaseFromTrackPoint(px,py,input.track,this.entry.phase,local.z+(offset?.z??0));
    this.onModelInput({phase,commit});
  }
  private setDialStop(x:number,y:number,input:IndexedDial,tap:boolean,commit:boolean){
    if(!this.entry)return;
    const local=this.pointOnPhaseControl(x,y,input);
    const at=local?nearestDialStop(local.x,local.y,input):null;
    const current=input.stops.findIndex(stop=>'selection' in stop
      ?stop.selection===this.entry!.selection:stop.inspection===this.entry!.art.inspection);
    const choice=tap&&(input.toggleOnTap||(input.advanceAtHub&&at===null))?(current+1)%input.stops.length:at;
    if(choice!==null && choice!==current)this.onModelInput({...input.stops[choice],keepPhase:input.keepPhase,commit});
    else if(commit)this.onModelInput({commit:true});
  }
  private museumRay(x:number,y:number){
    this.setRay(x,y);
    return this.ray;
  }
  private hoverMuseum(e:PointerEvent){
    const hit=e.pointerType==='touch'?null:this.museumController?.onPointerHover?.(this.museumRay(e.clientX,e.clientY))??null;
    this.setMuseumHover(hit);
    this.renderer.domElement.style.cursor=hit?.cursor??'grab';
    this.onHover(null);
  }
  private dragMuseumView(dx:number,dy:number,pan:boolean){
    if(pan){
      const scale=2*this.camera.position.distanceTo(this.focus)*Math.tan(T.MathUtils.degToRad(this.camera.fov)/2)/this.host.clientHeight;
      this.museumPan.addScaledVector(new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld,0),-dx*scale);
      this.museumPan.addScaledVector(new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld,1),dy*scale);
    }else{
      const base=this.museumDirection();
      const pitch=this.museumElevation??Math.atan2(base.y,Math.hypot(base.x,base.z));
      this.museumOrbit-=dx*.006;
      this.museumElevation=T.MathUtils.clamp(pitch+dy*.006,-.38,1.28);
    }
    this.renderer.domElement.style.cursor='grabbing';
  }
  private down=(e:PointerEvent)=>{
    const pan=!!this.museum&&(e.button===2||e.shiftKey);
    if(this.busy||this.drag||(e.button!==0&&!(pan&&e.button===2)))return;
    this.setAutoOrbit(false);
    const model=this.pickModel(e.clientX,e.clientY);
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,pan,model};
    if(isPhaseInput(model?.input)&&this.entry){
      const input=model.input,local=this.pointOnPhaseControl(e.clientX,e.clientY,input);
      const at=input.kind==='phase-dial'?phaseDialPoint(this.entry.phase,input.dial):phaseTrackPoint(this.entry.phase,input.track);
      if(local&&input.kind==='phase-dial'&&input.dial.turns)
        this.drag.crank={angle:phaseFromSpatialDialPoint([local.x,local.y,local.z],input.dial,0),phase:this.entry.phase};
      if(local)this.drag.phaseOffset={x:at[0]-local.x,y:at[1]-local.y,z:at[2]-local.z};
    }
    if(this.museum){
      this.setMuseumHover(null);
      if(!pan&&this.museumController?.onPointerDown?.(this.museumRay(e.clientX,e.clientY),this.reduced)){
        this.museumHolding=true;
        this.onModelInput({commit:false});
        this.renderer.domElement.style.cursor='grabbing';
      }
    }else{
      this.setModelHover(model);if(model?.input)model.object.userData.modelPressed=true;
    }
    this.renderer.domElement.setPointerCapture(e.pointerId);
    if(isDragInput(model?.input)){
      const engage=model.input.kind==='phase-track'?model.input.engage:undefined;
      this.running=false;
      this.onModelInput({selection:engage&&this.entry?.selection===engage.from?engage.to:undefined,keepPhase:true,commit:false});
      this.renderer.domElement.style.cursor='grabbing';
    }
  };
  private move=(e:PointerEvent)=>{
    const p=this.drag;if(p){
      if(e.pointerId!==p.id)return;
      if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>6)p.moved=true;
      if(this.museumController&&this.museumHolding){
        const change=this.museumController.onPointerMove?.(this.museumRay(e.clientX,e.clientY),this.reduced);
        if(change)this.applyMuseumInput(change,false);
        return;
      }
      if(this.museum&&p.moved){
        this.dragMuseumView(e.clientX-p.x,e.clientY-p.y,p.pan);
        p.x=e.clientX;p.y=e.clientY;
        return;
      }
      if(isPhaseInput(p.model?.input)){if(p.moved)this.dragPhaseControl(e.clientX,e.clientY,p.model.input,p.phaseOffset);return}
      if(p.model?.input?.kind==='indexed-dial'){
        if(p.moved&&!p.model.input.toggleOnTap)this.setDialStop(e.clientX,e.clientY,p.model.input,false,false);
        return;
      }
      if(p.moved&&this.entry){this.orbit=Math.max(-.8,Math.min(.8,this.orbit+(e.clientX-p.x)*.006));this.elevation=Math.max(.44,Math.min(1.45,this.elevation+(e.clientY-p.y)*.008));p.x=e.clientX;p.y=e.clientY}
    }else if(!this.busy){
      if(this.museum){this.hoverMuseum(e);return}
      const model=this.pickModel(e.clientX,e.clientY);this.setModelHover(model);
      const hit=model?null:this.pick(e.clientX,e.clientY);
      this.renderer.domElement.style.cursor=isDragInput(model?.input)?'grab':model?.input?'pointer':hit?.figure||hit?.corner||hit?.cover?'pointer':(this.entry||this.museum)?'grab':'default';this.onHover(hit?.figure??null);
    }
  };
  private up=(e:PointerEvent)=>{
    const p=this.drag;if(!p||e.pointerId!==p.id)return;
    const input=p.model?.input;if(p.model)p.model.object.userData.modelPressed=false;
    if(this.museum){
      const held=this.museumHolding;this.museumHolding=false;
      if(!p.pan&&(held||!p.moved)){
        const ray=this.museumRay(e.clientX,e.clientY);
        const result=this.museumController?.onPointerUp?.(ray,p.moved,this.reduced);
        if(result||held)this.shadowRevision++;
        if(result){
          if(held||result.focusTarget||result.phase!==undefined||result.selection!==undefined||result.toggleMechanism||result.replay)
            this.applyMuseumInput(result,true);
        }else if(held)this.onModelInput({commit:true});
        else{
          const target=this.pickMuseumFocus(ray);
          if(target)this.applyMuseumInput({focusTarget:target},true);
        }
      }
    }else if(isPhaseInput(input)){
      if(p.moved)this.dragPhaseControl(e.clientX,e.clientY,input,p.phaseOffset,true);else if(this.entry)this.onModelInput({phase:this.entry.phase,commit:true});
    }else if(input?.kind==='indexed-dial'){
      this.setDialStop(e.clientX,e.clientY,input,!p.moved,true);
    }else if(!p.moved&&input?.kind==='select'&&this.entry&&!this.busy){
      this.onModelInput({selection:this.entry.selection===input.selection?(input.toggleTo??input.selection):input.selection,keepPhase:input.keepPhase,commit:true});
    }else if(!p.moved&&input?.kind==='inspect'&&this.entry&&!this.busy){
      const current=this.entry.art.inspection;
      this.onModelInput({inspection:current===input.target?(input.toggleTo??input.target):input.target,commit:true});
    }else if(!p.moved&&input?.kind==='replay'&&this.entry&&!this.busy){
      this.onModelInput({selection:input.selection,replay:true,commit:true});
    }else if(!p.moved&&!p.model&&!this.busy){
      const hit=this.pick(e.clientX,e.clientY);
      if(hit){if(hit.cover)this.onOpen();else if(hit.corner)this.onNavigate(this.book.openSpread+(hit.side==='left'?-1:1));else if(hit.figure)this.onFigure(hit.figure);else{const pdf=pdfAt(hit.k,hit.side);if(pdf)this.onRead(pdf)}}
    }
    this.drag=null;
    if(this.museum)this.hoverMuseum(e);
    else this.renderer.domElement.style.cursor=isDragInput(input)||this.entry?'grab':'default';
    if(this.renderer.domElement.hasPointerCapture(e.pointerId))this.renderer.domElement.releasePointerCapture(e.pointerId);
  };
  private cancel=(event?:PointerEvent)=>{
    const p=this.drag;
    if(event&&p?.id!==event.pointerId)return;
    if(this.museumHolding){
      this.museumHolding=false;
      const controller=this.museumController;
      if(controller?.onPointerCancel)controller.onPointerCancel(this.reduced);
      else if(p)controller?.onPointerUp?.(this.museumRay(p.x,p.y),true,this.reduced);
      this.onModelInput({commit:true});
    }
    if(this.handleAngle!==null){this.handleAngle=null;this.onModelInput({commit:true})}
    this.drag=null;if(p?.model)p.model.object.userData.modelPressed=false;
    if(isDragInput(p?.model?.input)&&this.entry)this.onModelInput({commit:true});
    if(p&&this.renderer.domElement.hasPointerCapture(p.id))this.renderer.domElement.releasePointerCapture(p.id);
    this.setMuseumHover(null);
    this.setModelHover(null);
    this.renderer.domElement.style.cursor=this.entry||this.museum?'grab':'default';
  };
  private leave=()=>{
    if(this.drag)return;
    this.setMuseumHover(null);
    this.setModelHover(null);
    this.onHover(null);
  };
  private contextMenu=(e:MouseEvent)=>{if(this.museum)e.preventDefault()};
  private double=(e:MouseEvent)=>{
    if(this.museum){
      if(!intersectMuseumPart(this.museumRay(e.clientX,e.clientY),this.museum.scene))
        this.setSceneView(this.viewingDetail?'book':'detail');
      return;
    }
    if(this.pickModel(e.clientX,e.clientY))return;
    const h=this.pick(e.clientX,e.clientY);if(h&&!h.figure&&!h.cover){this.setAutoOrbit(false);this.zoomSide=this.zoomSide?null:h.side}
  };
  private wheel=(e:WheelEvent)=>{
    if(this.entry||this.museum||this.zoomSide){
      this.setAutoOrbit(false);e.preventDefault();
      if(this.museum)this.setMuseumHover(null);
      this.zoom=T.MathUtils.clamp(this.zoom+e.deltaY*.0005,this.museum ? .42 : .65,this.museum ? 1.65 : 1.5);
    }
  };
  private lost=(e:Event)=>{e.preventDefault();this.setAutoOrbit(false);this.contextLost=true;this.running=false;this.cancel();this.onLost()};private restored=()=>{this.contextLost=false;this.prevShadow='';this.book.invalidatePage(this.book.openSpread??1,'left');this.book.invalidatePage(this.book.openSpread??1,'right')};
  get regions(){const k=this.book.openSpread;if(!k)return[];const r=this.host.getBoundingClientRect();return figuresAt(k).map(f=>{const b=rectMm(f),p=this.book.pageToWorld(k,f.pdf%2?'left':'right',f.marker?pageLeft(f.pdf)+f.marker[0]*pageWidth:b.x+b.w/2,f.marker?pageTop+f.marker[1]*pageHeight:b.y+b.h/2);p.project(this.camera);return{id:f.id,screenX:r.left+(p.x+1)/2*r.width,screenY:r.top+(1-p.y)/2*r.height}})}
  get viewingDetail(){return this.sceneView==='detail'&&this.zoomSide===null}
  get processBounds(){
    const rect=this.host.getBoundingClientRect();
    if(this.museum){
      const box=this.museumController?.exhibitBounds;
      const b=box??new T.Box3().setFromObject(this.museum.group);
      const pts:any[]=[];
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])
        pts.push(new T.Vector3(x,y,z).project(this.camera));
      const xs=pts.map(p=>rect.left+(p.x+1)*rect.width/2),ys=pts.map(p=>rect.top+(1-p.y)*rect.height/2);
      const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
      return{left,right,top,bottom,width:right-left,height:bottom-top};
    }
    const e=this.entry;if(!e||e.pop.state!=='live'||e.art.unfoldProgress<.98)return null;
    const bounds=e.art.bounds;
    const points=[];
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])
      points.push(new T.Vector3(x,y,z).applyMatrix4(e.pop.group.matrixWorld).project(this.camera));
    const xs=points.map(p=>rect.left+(p.x+1)*rect.width/2),ys=points.map(p=>rect.top+(1-p.y)*rect.height/2);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    return{left,right,top,bottom,width:right-left,height:bottom-top};
  }
  private get labelLayout(){
    if(!this.entry||this.entry.pop.state!=='live')return[];
    return this.entry.art.geometry.meshes.filter(m=>m.visible&&m.userData.kind==='text-label').map(m=>{
      m.geometry.computeBoundingBox();const box=m.geometry.boundingBox;
      const corners=[[box.min.x,box.min.y],[box.max.x,box.min.y],[box.max.x,box.max.y],[box.min.x,box.max.y]]
        .map(([x,y])=>new T.Vector3(x,y,0).applyMatrix4(m.matrixWorld).project(this.camera))
        .map(p=>[(p.x+1)*this.host.clientWidth/2,(1-p.y)*this.host.clientHeight/2] as [number,number]);
      return{text:m.userData.text,...measureProjectedLabel(corners,m.userData.fontRatio)};
    });
  }
  get stats(){return{position:this.book.position,spread:this.book.openSpread,busy:this.busy,figure:this.entry?.figure.id??null,modelState:this.entry?.pop.state??null,geometry:this.entry?.art.diagnostics??null,view:this.sceneView,specimenCloth:false,camera:{...this.cameraMotion.pose,autoOrbit:this.autoOrbit,orbit:this.orbit,elevation:this.elevation,transition:this.closingPose?'returning-to-page':this.openingPose?'following-lift':'observing'},labels:this.labelLayout,models:this.entry||this.museum?1:0,images:this.images.size,triangles:this.renderer.info.render.triangles,calls:this.renderer.info.render.calls,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,hiRes:this.book.stats().hiRes,engine:'Every Joule 48591dd'}}
  dispose(){
    this.dead=true;this.observer.disconnect();this.reduced=true;this.closeFigure();this.box.dispose();this.desk.dispose();this.bookCraft.dispose();this.specimenLights.dispose();
    const canvas=this.renderer.domElement;for(const[name,fn]of[['pointerdown',this.down],['pointermove',this.move],['pointerup',this.up],['pointercancel',this.cancel],['lostpointercapture',this.cancel],['dblclick',this.double],['wheel',this.wheel],['webglcontextlost',this.lost],['webglcontextrestored',this.restored]]as const)canvas.removeEventListener(name,fn);
    canvas.removeEventListener('pointerleave',this.leave);canvas.removeEventListener('contextmenu',this.contextMenu);
    this.book.dispose();this.post.composer.dispose();this.scene.traverse((o:any)=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){m.map?.dispose();m.normalMap?.dispose();m.roughnessMap?.dispose();m.aoMap?.dispose();m.dispose()}});this.scene.environment=null;this.instrumentStudio.dispose();this.renderer.dispose();this.images.clear();canvas.remove();this.cue.remove();
  }
}
