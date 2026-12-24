import {vignette} from '../../atlas/shared/atelier';
import { THREE as T } from './reference/engine.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintLuminary } from './textbook-celestial';

// Keep the original sphere and axle. The enamel is a convex spherical cap,
// with the folded rays and the pearl bezel just outside its equator.
export function mountLuminary(sphere:any,radius:number,tilt:number,moon=false){
  const mount=new T.Group();
  mount.name=moon?'Luna · 夜':'Sol · 日';
  mount.scale.setScalar(radius);
  mount.rotation.set(-tilt,tilt>.5?.18:0,0,'YXZ');
  sphere.add(mount);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=768;
  const ink=canvas.getContext('2d')!;
  if(!moon||!vignette(ink,'luna',384,384,768,768))paintLuminary(ink,384,384,384,moon);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  const face=new T.MeshStandardMaterial({map:tex,color:moon?0xdceaff:0xffefda,roughness:.69,metalness:.23,emissiveMap:tex,
    emissive:moon?0xbad6ff:0xffcd75,emissiveIntensity:.115});
  const bright=new T.MeshStandardMaterial({color:moon?0xe7f7ff:0xffcb67,metalness:.82,roughness:.25});
  const shade=new T.MeshStandardMaterial({color:moon?0x6784a5:0xbf661b,metalness:.77,roughness:.35});
  function piece(geo:any,mat:any){
    const obj=new T.Mesh(geo,mat);obj.userData.ornament=true;
    obj.name=mount.name+(mat===face?' · 釉面':' · 金工');
    mount.add(obj);
  }
  const dome=new T.RingGeometry(0,.938,96,36);
  const pos=dome.attributes.position, uv=dome.attributes.uv;
  for(let j=0;j<pos.count;j++){
    const x=pos.getX(j),y=pos.getY(j);
    pos.setZ(j,Math.sqrt(1.018-x*x-y*y));uv.setXY(j,.5+x/1.876,.5+y/1.876);
  }
  dome.computeVertexNormals();
  piece(dome,face);
  const gilt:import("three").BufferGeometry[]=[new T.TorusGeometry(.937,.028,10,96).translate(0,0,.369),
    new T.TorusGeometry(.998,.026,8,96).translate(0,0,.205)];
  for(let i=0;i<56;i++){
    const a=i*Math.PI/28;
    gilt.push(new T.SphereGeometry(.031,8,6).translate(.978*Math.cos(a),.978*Math.sin(a),.305));
  }
  const cast=(parts:any[],mat:any)=>{
    const fused=mergeGeometries(parts);
    if(!fused)throw Error('Incompatible solar fittings');
    piece(fused,mat);for(const p of parts)p.dispose();
  };
  cast(gilt,bright);
  if(!moon){
    // r < 12.3 mm. Even at conjunction this leaves clearance to Mercury's 13.4 mm inner edge.
    for(const curved of [false,true]){
      const shape=new T.Shape();shape.moveTo(.956,-.114);
      if(curved){
        shape.bezierCurveTo(1.13,-.16,1.22,.098,1.41,.018);
        shape.bezierCurveTo(1.26,.205,1.11,.023,.956,.106);
      }else{shape.lineTo(1.515,0);shape.lineTo(.956,.114)}
      shape.closePath();
      const parts=Array.from({length:12},(_,i)=>new T.ExtrudeGeometry(shape,{
        depth:.074,bevelSegments:2,bevelThickness:.024,bevelSize:.018,curveSegments:9,
      }).translate(0,0,curved?-.06:.052).rotateZ((i+(curved?.5:0))*Math.PI/6));
      cast(parts,curved?shade:bright);
    }
  }
  return mount;
}

// Object-space granulation avoids a projected decal or seams at the poles.
export function solarGlobe(sphere:any,materials:Set<any>,geometries:Set<any>){
  const photosphere=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 surface;
      varying vec3 n;
      varying vec3 view;
      void main(){
        surface=normal;
        n=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        view=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 surface;
      varying vec3 n;
      varying vec3 view;
      float hash3(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float granule(vec3 p){
        vec3 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
        vec2 uv=mix(
          mix(vec2(hash3(i),hash3(i+vec3(0,0,1))),vec2(hash3(i+vec3(1,0,0)),hash3(i+vec3(1,0,1))),q.x),
          mix(vec2(hash3(i+vec3(0,1,0)),hash3(i+vec3(0,1,1))),vec2(hash3(i+vec3(1,1,0)),hash3(i+vec3(1,1,1))),q.x),q.y);
        return mix(uv.x,uv.y,q.z);
      }
      void main(){
        vec3 p=normalize(surface);
        float angle=max(0.,dot(normalize(n),normalize(view)));
        float a=granule(p*4.);
        float b=granule(p*13.+a*2.);
        float grain=granule(p*37.+b*3.);
        float fine=granule(p*91.+a);
        float heat=clamp(.28*a+.25*b+.31*grain+.16*fine,0.,1.);
        float light=smoothstep(.15,.86,heat+.2*angle-.13);
        vec3 color=mix(vec3(.93,.105,.009),vec3(1.8,1.18,.22),light);
        color+=vec3(.48,.195,.015)*pow(1.-angle,4.);
        gl_FragColor=vec4(color,1.);
      }`
  });
  sphere.geometry=new T.SphereGeometry(.008,96,64);
  sphere.material=photosphere;
  geometries.add(sphere.geometry);materials.add(photosphere);
  // A short, additive falloff outside the limb. The nearest orbit is clear.
  const halo=new T.Mesh(new T.SphereGeometry(.0118,68,40),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 n; varying vec3 v;
      void main(){n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec3 n; varying vec3 v;
      void main(){float a=abs(dot(normalize(n),normalize(v)));
      float r=sqrt(max(0.,1.-a*a));
      gl_FragColor=vec4(1.,.43,.058,.62*pow(clamp((1.-r)/.33,0.,1.),3.2));}`
  }));
  halo.name='日冕';halo.raycast=()=>{};halo.userData.ornament=true;
  sphere.add(halo);geometries.add(halo.geometry);materials.add(halo.material);
}
