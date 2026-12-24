import {studyById} from './book2-studies';
import {buildStudy} from './book2-study-rigs';
import {pageLeft,pageWidth} from './textbook-leaf';
import {buildServiceCompass,buildRateCam,buildRainCalendar,buildHarvestScale} from './book2-experiments';
import { TextbookGeometry, LIFT_MARGIN, type ModelMotion } from './textbook-geometry';
import { evaluateIndustrialLocater } from './book2-models';
import { inspectionTargets } from './textbook-inspection';
import type { Figure } from './textbook-catalog';
import {
  buildMigrationBalance,
  buildLandRentDial,
  buildIndustrialLocater,
  buildTransportHub,
  buildSustainabilityGears,
} from './book2-instruments';

export { LIFT_MARGIN };

/** The page is the only textbook bitmap. Models rise smoothly above the original page. */
export class TextbookIllustration {
  readonly geometry: TextbookGeometry;
  private motion: ModelMotion;
  private phase = 0;
  private selection = 0;
  private restPosition: any;
  private lift = 1;
  private target = "overview";

  constructor(readonly figure: Figure, readonly pop: any, readonly width: number, readonly height: number) {
    this.geometry = new TextbookGeometry(pop, width, height);
    switch (figure.effect) {
      case 'study':this.motion=buildStudy(this.geometry,studyById.get(figure.id)!);break;
      case 'service-hexagon':this.motion=buildServiceCompass(this.geometry);break;
      case 'urban-rate':this.motion=buildRateCam(this.geometry);break;
      case 'rain-calendar':this.motion=buildRainCalendar(this.geometry);break;
      case 'land-feedback':this.motion=buildHarvestScale(this.geometry);break;
      case 'migration-balance':
        this.motion = buildMigrationBalance(this.geometry);
        break;
      case 'land-rent-dial':
        this.motion = buildLandRentDial(this.geometry);
        break;
      case 'industrial-locater':
        this.motion = buildIndustrialLocater(this.geometry);
        break;
      case 'transport-hub':
        this.motion = buildTransportHub(this.geometry);
        break;
      case 'sustainability-gears':
        this.motion = buildSustainabilityGears(this.geometry);
        break;
      default:
        throw new Error(`没有接入对应的立体模型：${figure.effect}`);
    }

    // The origin is the lower left of the printed rectangle plus the engine's lift margin.
    // Seat the four pads on the page, keeping the plinth clear of the gutter.
    const x = Math.max(69, Math.min(121, pageLeft(figure.pdf) + (figure.rect[0]+figure.rect[2]/2)*pageWidth));
    this.geometry.root.position.set(x-pageLeft(figure.pdf)-figure.rect[0]*pageWidth,2.25,-LIFT_MARGIN-height*.5);
    this.geometry.root.traverse((o:any)=>{
      if(!o.isMesh || !o.userData.instrumentAssembly) return;
      this.geometry.meshes.push(o);
      if(o.userData.kind==='text-label')this.geometry.labelCount++;
      else this.geometry.volumeCount++;
    });
    this.restPosition = this.geometry.root.position.clone();
    this.geometry.beginFrame();
    this.motion.update(0, 0, 0, true);
    this.geometry.endFrame(false);
    this.geometry.finish();

    const strokeDuration = this.pop.drawEnd;
    Object.defineProperty(this.pop, 'drawEnd', { get: () => Math.max(1.6, strokeDuration) });
  }

  get bounds() {
    return this.observationBounds(this.motion.overviewBounds?.() ?? this.motion.focusBounds?.());
  }

  get framingPoints() {
    return this.motion.framingPoints?.()?.map(p => this.geometry.v(p).add(this.restPosition)) ?? null;
  }

  get focusBounds() {
    const focus: Record<string,[number,number,number,number,number,number]> = {
      reading:[-52,7,-37,52,64,24],
      cell:[-27,7,-28,26,26,21],pair:[-11,6,-19,52,27,16],
      probes:[this.phase*76.8-59,12,-17,this.phase*76.8-18,65,3],
      summer:[-50,7,5,9,36,41],rainDial:[17,7,-24,57,34,18],
      area:[-55,9,-20,24,57,0],grain:[25,8,-22,60,60,9],
      push:[-56,9,-21,-9,63,14], pull:[9,9,-21,56,63,14], track:[-50,4,8,50,26,34],
      rails:[-56,9,-36,55,69,-14], rings:[-31,5,-13,31,32,42],
      carriage:[-30,5,-30,30,26,30],
      canal:[-62,4,-33,-18,35,39], rail:[-23,4,-33,23,35,39], port:[18,4,-33,62,35,39],
      governor:[-25,4,-25,25,25,25], ecology:[7,5,-12,55,36,39],
    };
    if (this.target==='pulleys') {
      const station = evaluateIndustrialLocater(0,this.selection).nodes[this.selection];
      const x=station.x*37, z=station.z*37;
      focus.pulleys=[x-24,5,z-20,x+24,37,z+20];
    }
    const b=focus[this.target];
    return this.observationBounds(b ? { min:[b[0],b[1],b[2]],max:[b[3],b[4],b[5]] } : this.motion.focusBounds?.());
  }

  private observationBounds(focus?: { min: [number, number, number]; max: [number, number, number] }) {
    if (!focus) return this.geometry.bounds.clone().translate(this.restPosition);
    const bounds = this.geometry.bounds.clone();
    bounds.min.copy(this.geometry.v(focus.min));
    bounds.max.copy(this.geometry.v(focus.max));
    return bounds.translate(this.restPosition);
  }

  get unfoldProgress() {
    return this.lift;
  }

  inspect(target: string) {
    this.target=target;
  }

  get inspection() {
    return this.target;
  }

  get inspectTargets() {
    return inspectionTargets(this.figure.effect);
  }

  erase(_c: CanvasRenderingContext2D, _x: number, _y: number, _w: number, _h: number, _alpha: number) {
    // Preserve original textbook page untouched beneath the elevated mechanical instrument.
  }

  update(phase: number, selection: number, visible: boolean, dt = 1 / 60, reduced = false) {
    const live = visible && this.pop.state === 'live';
    this.phase = phase;
    this.selection = selection;
    const progress =
      reduced || this.pop.state === 'live' || this.pop.state === 'shade'
        ? 1
        : this.pop.state === 'peel'
          ? Math.min(1, this.pop.t / Math.max(0.8, this.pop.drawEnd))
          : this.pop.state === 'undraw'
            ? Math.max(0, 1 - this.pop.t / 0.45)
            : 0;
    this.lift = progress * progress * (3 - 2 * progress);
    this.geometry.root.position.copy(this.restPosition);
    this.geometry.root.visible = this.lift > .001;
    this.geometry.root.position.y *= this.lift;
    const s = Math.max(.001,this.lift);
    this.geometry.root.scale.set(s, s, s);

    if (this.pop.state === 'peel') {
      const reveal = Math.min(1, Math.max(0, progress / 0.36));
      this.pop._surfaces(0.94 * reveal * reveal * (3 - 2 * reveal));
    } else if (this.pop.state === 'shade') {
      const reveal = Math.min(1, this.pop.t / 0.4);
      this.pop._surfaces(0.94 + 0.06 * reveal * reveal * (3 - 2 * reveal));
    } else if (this.pop.state === 'undraw') {
      this.pop._surfaces(Math.min(1, progress / 0.24));
    }

    for (const set of this.pop.sets) set.flat.visible = false;
    this.pop.u.uCopyAlpha.value = 0;
    this.pop.u.uLiftAll.value = 1;
    this.pop.u.uLiftSurf.value = 1;

    this.geometry.beginFrame();
    this.motion.update(phase, selection, dt, reduced);
    this.geometry.endFrame(live, !reduced && progress > 0.002 && progress < 0.985);
  }

  faceLabels(rotation: any) {
    this.geometry.faceLabels(rotation);
  }

  get diagnostics() {
    return {
      architecture: 'three-dimensional-mechanical-instrument',
      bitmapSurfaces: 0,
      solids: this.geometry.volumeCount,
      labels: this.geometry.labelCount,
      meshes: this.geometry.meshes.length,
      sceneElevation: this.restPosition.y,
      unfoldProgress: this.lift,
      originalPagePreserved: true,
      phase: this.phase,
      selection: this.selection,
      inspection:this.target, ...this.motion.describe?.(),
    };
  }

  dispose() {
    this.motion.dispose?.();
    this.geometry.dispose();
  }
}
