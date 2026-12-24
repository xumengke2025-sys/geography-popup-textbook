// Two aligned exposures. The drawing is derived from the actual exhibit at the current camera pose.
export function engraver() {
 const cv=document.createElement('canvas');cv.width=g.canvas.width;cv.height=g.canvas.height;
 const gl=cv.getContext('webgl2',{antialias:false,alpha:false,depth:false,preserveDrawingBuffer:false});
 const program=gl.createProgram();
 function compile(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s)
 }
 compile(gl.VERTEX_SHADER,`
 out vec2 uv;
 void main(){
    vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(p*2.-1.,0.,1.);uv=p;
 }`);
 compile(gl.FRAGMENT_SHADER,`
 precision highp float;
 uniform sampler2D bare,brass;
 uniform float time,skew;
 in vec2 uv;
 out vec4 result;
 float Y(vec3 p){return dot(p,vec3(.255,.646,.099));}
 float lum(vec2 offset){return Y(texture(brass,uv+offset/vec2(1080,1920)).rgb);}
 float hatch(float x,float pitch){return 1.-smoothstep(.035,.255,abs(fract(x/pitch)-.5));}
 void main(){
   vec3 a=texture(bare,uv).rgb,b=texture(brass,uv).rgb;
   float y=Y(b),d=distance(a,b);
   vec2 P=uv*vec2(1080,1920);
   float edge=length(vec2(lum(vec2(1.4,0))-lum(vec2(-1.4,0)),lum(vec2(0,1.4))-lum(vec2(0,-1.4))));
   float light=lum(vec2(2,2))+lum(vec2(-2,2))+lum(vec2(2,-2))+lum(vec2(-2,-2));
   float etch=clamp(1.78*edge+max(0.,light*.25-y)*2.7,0.,1.);
   float tone=1.-smoothstep(.02,.9,y);
   float h1=hatch(P.x*.49+P.y,5.3),h2=hatch(P.x-.58*P.y,6.7);
   float shade=clamp(.035+tone*(.132+.33*h1+.235*h2*tone)+.84*etch,0.,1.);
   vec3 paper=vec3(.991,.919,.761), ink=vec3(.182,.119,.071);
   vec3 drawing=mix(paper,ink,shade);
   drawing=mix(drawing,b,.082);
   float darken=smoothstep(.022,.18,d+.24*edge);
   vec2 q=uv-.5;
   float sweep=dot(q,vec2(.27*skew,.73))+.11*length(q)+.017*sin(14.*q.x+q.y*4.);
   float stroke=smoothstep(.00,.32,time-sweep*.54+etch*.073-.065);
   float seat=smoothstep(.39,.81,time-sweep*.63-.04);
   vec3 gold=vec3(.44,.258,.056);
   float shine=smoothstep(.025,.24,b.r-b.b)*exp(-pow(abs(time-.58-sweep*.62)*10.,2.));
   vec3 plate=mix(drawing,b,seat)+gold*shine*(.08+.58*etch);
   vec3 finished=mix(a,plate,stroke*darken);
   finished=mix(finished,b,smoothstep(.58,1.,time));
   result=vec4(mix(a,finished,smoothstep(.0,.21,time)),1.);
 }`);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 for(const [i,key] of ['bare','brass'].entries()){
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.uniform1i(gl.getUniformLocation(program,key),i);
 }
 const input=(i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,b.renderer.domElement)};
 const time=gl.getUniformLocation(program,'time'),skew=gl.getUniformLocation(program,'skew');
 const m=b.museum;
 window.impression=(cam,phase,choice,dt,snap,alpha,k,side)=>{
  const display=on=>{m.group.visible=on;m.setContactAlpha(+on);b.renderer.shadowMap.needsUpdate=true};
  if(k<=0||k>=1||!alpha){
   display(k>=1);shot(cam,phase,choice,dt,snap,alpha);return;
  }
  display(false);shot(cam,phase,choice,dt,snap,0);input(0);
  display(true);shot(cam,phase,choice,0,false,0);input(1);
  gl.uniform1f(time,k);gl.uniform1f(skew,side);
  gl.drawArrays(gl.TRIANGLES,0,3);
  g.globalAlpha=alpha;g.drawImage(cv,0,0);
  if(gl.isContextLost())throw Error('Lost plate compositor');
 };
}

