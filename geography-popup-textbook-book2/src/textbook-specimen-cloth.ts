import { THREE as T } from './reference/engine.js';

/** Local fill follows an opened legacy specimen while its actual page receives shadows. */
export class SpecimenLighting {
  private key=new T.DirectionalLight('#ffeed2',0);
  private rim=new T.DirectionalLight('#f2e3c9',0);
  private amount=0;
  private deskIntensity:number;
  constructor(scene:any, private deskKey:any) {
    this.deskIntensity=deskKey.intensity;
    this.key.castShadow=true;
    this.key.shadow.mapSize.set(1024,1024);
    this.key.shadow.bias=-.00018;
    this.key.shadow.radius=3.4;
    this.key.shadow.intensity=.84;
    this.key.visible=this.rim.visible=false;
    scene.add(this.key,this.key.target,this.rim,this.rim.target);
  }
  seat(frame:any,bounds:any) {
    const centre=bounds.getCenter(new T.Vector3());
    const span=Math.max(16,bounds.getSize(new T.Vector3()).length()*.6);
    this.key.target.position.copy(centre).applyMatrix4(frame);
    this.rim.target.position.copy(this.key.target.position);
    this.key.position.copy(centre).addScaledVector(new T.Vector3(-1.1,2.7,1.3),span).applyMatrix4(frame);
    this.rim.position.copy(centre).addScaledVector(new T.Vector3(1.4,1.1,-1.8),span).applyMatrix4(frame);
    const camera=this.key.shadow.camera;
    camera.left=camera.bottom=-span*1.55;camera.right=camera.top=span*1.55;
    camera.near=.1;camera.far=span*8;camera.updateProjectionMatrix();
    this.key.shadow.normalBias=span*.00055;
  }
  update(active:boolean,progress:number,seconds:number,reduced:boolean) {
    const target=active?T.MathUtils.smoothstep(progress,.68,1):0;
    this.amount=reduced?target:T.MathUtils.damp(this.amount,target,10,Math.min(.1,seconds));
    if(Math.abs(target-this.amount)<.004)this.amount=target;
    this.key.visible=this.rim.visible=this.amount>0;
    this.key.intensity=this.amount*2.25;this.rim.intensity=this.amount*0.92;
    this.deskKey.intensity=this.deskIntensity*(1-.42*this.amount);
  }
  get settled(){return this.amount>=1}
  reset(){this.update(false,0,0,true)}
  dispose(){this.key.shadow.dispose()}
}
