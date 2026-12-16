'use strict';
const T=THREE, V=(...a)=>new T.Vector3(...a), pi=Math.PI, tau=2*pi, {sin,cos,sqrt,atan2,hypot}=Math;
let seed=513, rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296), pick=a=>a[Math.floor(rand()*a.length)];
const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.35,6200);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
document.body.prepend(renderer.domElement);
scene.fog=new T.FogExp2(0xffedcf,.00095);
const lamps=[];
const sun=new T.DirectionalLight(0xffe1ad,2.14);
sun.position.set(1450,990,360); sun.target.position.set(460,0,290);scene.add(sun,sun.target);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true; Object.assign(sun.shadow.camera,{left:-800,right:800,bottom:-830,top:830,near:5,far:3000});
sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.00009;sun.shadow.normalBias=.24;
const lighting=createLighting(T,scene,sun);
const sky=new T.Mesh(new T.SphereGeometry(4900,32,20),new T.ShaderMaterial({
side:T.BackSide,depthWrite:false,uniforms:lighting.skyUniforms,vertexShader:`
varying vec3 d;
void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,fragmentShader:`
varying vec3 d;
uniform float time,night;
uniform vec3 horizon,middle,zenith,cloudBase,cloudTop,disk;
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
vec3 v=normalize(d);
float y=max(.001,v.y);
vec3 c=mix(horizon,middle,smoothstep(0.,mix(.26,.17,night),y));
c=mix(c,zenith,smoothstep(.15,.83,y));
vec2 p=v.xz/(y+.04)*vec2(1.7,2.5)+time*.007;
float cloud=n(p)*.52+n(p*2.15)*.27+n(p*4.4)*.13+n(p*9.)*.06+n(p*18.)*.02;
float clouds=smoothstep(.545,.65,cloud)*smoothstep(.01,.17,y)*.92;
float a=distance(v,disk);
float sunset=1.-smoothstep(.1,.65,disk.y);
c+=vec3(.69,.32,.115)*exp(-a*4.)*(.35+sunset)*smoothstep(-.1,.07,disk.y);
c=mix(c,vec3(1.,.972,.79),1.-smoothstep(.040,.043,a));
if(night>0.){
  vec2 grid=v.xz/(1.+y)*490.;
  vec2 cell=floor(grid);
  float star=hash(cell);
  float spot=length(fract(grid)-.16-.68*vec2(hash(cell+11.),hash(cell+7.)));
  c+=night*smoothstep(.01,.18,y)*step(.976,star)*(1.-smoothstep(.01,.24,spot))*(.67+.26*sin(time*1.6+star*780.));
  float moon=distance(v,normalize(vec3(-.95,.082,-.28)));
  c+=night*(vec3(.27,.44,.74)*exp(-moon*14.)+vec3(.86,.95,1.)*(1.-smoothstep(.036,.039,moon)));
}
c=mix(c,mix(cloudBase,cloudTop,smoothstep(.52,.72,cloud)),clouds*(1.-.39*night));
gl_FragColor=vec4(c,1.);
}`}));
sky.renderOrder=-5;scene.add(sky);
// Shapes sharing a mesh and a frame are submitted as a single instance batch.
const cube=new T.BoxGeometry(),leaf=new T.IcosahedronGeometry(1,0),ball=new T.SphereGeometry(1,16,10);
const clay=new T.MeshLambertMaterial(),cylinders={},groups=new Map();
const windowsLit=new T.MeshLambertMaterial({emissive:0xffae58});
const mastLit=new T.MeshLambertMaterial({emissive:0xf92722});
const world=new T.Group();scene.add(world);
function frame(x=0,z=0,a=0,y=0,parent=world){
 let g=new T.Group();parent.add(g);g.position.set(x,y,z);g.rotation.y=a;return g;
}
const dummy=new T.Object3D();
function put(g,geo,c,x,y,z,w,h,d,a=0,mat=clay,rot=null){
 if(mat===clay){
   if(c===glass||c===0x47282a||c===0x1d354d)mat=windowsLit;
   if(c===0xe83222||c===0xff3f19)mat=mastLit;
 }
 let list=groups.get(g);if(!list)groups.set(g,list=new Map());
 let key=geo.id+'_'+mat.id,b=list.get(key);if(!b)list.set(key,b={geo,mat,items:[]});
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
 if(rot)dummy.quaternion.copy(rot);else dummy.rotation.set(0,a,0);
 dummy.updateMatrix();b.items.push([dummy.matrix.clone(),new T.Color(c)]);
}
function bake(){
 for(let [g,batches] of groups)for(let {geo,mat,items} of batches.values()){
 let mesh=new T.InstancedMesh(geo,mat,items.length);
 items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
 mesh.castShadow=!(g===train||g===boat2||g===ferry);mesh.receiveShadow=true;g.add(mesh)}
 groups.clear();
}
const box=(g,c,x,y,z,w,h,d,a=0,m)=>put(g,cube,c,x,y,z,w,h,d,a,m);
function cyl(g,c,x,y,z,r,h,top=r,n=16,a=0,mat=clay){
 let k=n+'/'+(top/r).toFixed(4);
 let geo=cylinders[k]??=new T.CylinderGeometry(top/r,1,1,n);
 put(g,geo,c,x,y,z,r,h,r,a,mat);
}
function rod(g,c,A,B,w,d=w,mat=clay){
 let dir=B.clone().sub(A),p=A.clone().lerp(B,.5),l=dir.length();
 put(g,cube,c,p.x,p.y,p.z,w,l,d,0,mat,new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
}
function ring(g,c,x,y,z,r,w,h,n=32){cyl(g,c,x,y,z,r+w,h,r+w,n)}
function arch(g,c,x,y,z,w,h,d,outline=false){
// Semicircular trim, or the filled spandrel above an elliptical opening.
 const P=(i,s=0)=>V(x+(w/2+s)*cos(i*pi/16),y+(h+s)*sin(i*pi/16),z);
 for(let i=0;i<16;i++){
 let A=P(i),B=P(i+1);
 if(outline)rod(g,c,A,B,outline,d);
 else {let m=(A.y+B.y)/2;box(g,c,(A.x+B.x)/2,(y+h+.6+m)/2,z,A.x-B.x+.03,y+h+.6-m,d)}
 }
}
const stone=0xffdfac,cream=0xffedc9,trim=0xd49d70,coal=0x293848,glass=0x31516a,copper=0x459e92,patina=0x216568,gold=0xffb52a,brick=0xcf4930,rust=0x95302a;
const leaves=[0x679633,0x71a846,0xb0be42,0x31795a,0x46935e,0x85ad38,0xe2a534,0x438456];
function tree(g,x,z,s=1,y=.19,rich=true){
 let c=pick(leaves),h=(6+rand()*5)*s;
 if(rich)cyl(g,0x744838,x,y+h*.29,z,.37*s,h*.58,.2*s,6);
 put(g,leaf,c,x,y+h*.73,z,h*.42,h*.55,h*.43,rand()*3);
 if(rich)for(let j of [-1,1])put(g,leaf,c,x+j*h*.24,y+h*(.6+rand()*.4),z+h*(rand()-.5)*.4,h*.3,h*.37,h*.28,rand()*4);
}
function facade(){
 const el=document.createElement('canvas');el.width=el.height=512;let ctx=el.getContext('2d');
 function rect(c,...r){ctx.fillStyle=c;ctx.fillRect(...r)}
 rect('#fff',0,0,512,512);
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){
 let x=i*64,y=j*64;
 rect('#ededea',x,y+61,64,3);rect('#beb4ab',x+14,y+10,36,45);
 rect(pick(['#466077','#71859a','#34455c','#40526a','#fbdda0']),x+17,y+14,30,39);
 rect('#394058',x+17,y+14,30,5);rect('#e3dcd1',x+30,y+14,3,39);rect('#e3dcd1',x+17,y+27,30,3);
 rect('#aa9b90',x+11,y+54,42,5);rect('#fff',x+11,y+52,42,4)}
 const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;
 const lit=document.createElement('canvas');lit.width=lit.height=512;
 const mask=lit.getContext('2d');
 mask.fillStyle='black';mask.fillRect(0,0,512,512);
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){
   let x=i*64,y=j*64;
   mask.fillStyle=['#ffd191','#ffba70','#000000','#ffdc9c','#000000','#86c8ff','#000000'][((i+5)*(j+13)+i*3+j*j)%7];
   mask.fillRect(x+17,y+18,30,35);
   mask.fillStyle='black';mask.fillRect(x+30,y+18,3,35);mask.fillRect(x+17,y+27,30,3)
 }
 const glow=new T.CanvasTexture(lit);glow.colorSpace=T.SRGBColorSpace;glow.wrapS=glow.wrapT=T.RepeatWrapping;
 const mat=new T.MeshLambertMaterial({map:tex,emissive:0xffffff,emissiveMap:glow});
 mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
 vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vMapUv=uv*floor(vec2(abs(normal.x)>.5?dims.z:dims.x,dims.y)/vec2(3.55,3.8)+.5)/8.;
 vEmissiveMapUv=vMapUv;`)};return mat
}
const windows=facade();
// Water uses a second camera mirrored in the surface of the Spree.
let rt=new T.WebGLRenderTarget(800,450), mirror=camera.clone(),water=new T.Group();scene.add(water);
const riverMat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{night:lighting.skyUniforms.night,horizon:lighting.skyUniforms.horizon,evening:lighting.dusk,refl:{value:rt.texture},time:{value:0},res:{value:new T.Vector2()}},vertexShader:`
varying vec3 pos;
void main(){pos=position;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
fragmentShader:`
uniform vec3 horizon;uniform float night,evening;uniform sampler2D refl;uniform vec2 res;uniform float time;varying vec3 pos;
float h(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){
vec2 p=mat2(.6,.8,-.8,.6)*pos.xz;
float t=time;
float a=noise(p*vec2(.55,3.)+t*.86),b=noise(p*vec2(.21,1.3)-t*.41);
float w=a*.55+b*.45;
vec2 uv=gl_FragCoord.xy/res;
float dist=length(pos-cameraPosition);
uv.y+=((w-.5)*.135+.003*sin(p.y*18.+t))*min(1.,130./dist);
uv.x+=(b-.5)*.018;
vec3 reflected=pow(texture2D(refl,vec2(1.-uv.x,uv.y)).rgb,vec3(.4545));
float f=abs(normalize(cameraPosition-pos).y);
vec3 col=mix(vec3(.045,.405,.495),vec3(.22,.71,.72),w);
col=mix(col,horizon*vec3(.51,.43,.69),evening*.86);
col=mix(col,vec3(.025,.055,.17)+w*vec3(.014,.064,.11),night);
col=mix(col,reflected,(.15+.62*pow(1.-f,3.))*(1.-smoothstep(100.,130.,cameraPosition.y)));
col+=smoothstep(.79,.89,w)*vec3(.87,.86,.72)*min(1.,155./dist)*(1.-.94*evening);
col=mix(col,horizon,1.-exp(-dist*dist*.00000054));
gl_FragColor=vec4(col,1.);}`});
const ground=new T.Mesh(new T.PlaneGeometry(11000,11000),new T.MeshLambertMaterial({color:0xb5a490}));
ground.rotation.x=-pi/2;ground.position.y=-.42;ground.receiveShadow=true;scene.add(ground);
const paths=[];
function river(points){
 let branch=paths.length>0;let curve=new T.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z))),N=Math.ceil(curve.getLength()/12);
 let vertices=[],last;
 for(let i=0;i<=N;i++){
 let p=curve.getPointAt(i/N),u=curve.getTangentAt(i/N),r=points.reduce((best,a)=>hypot(a[0]-p.x,a[1]-p.z)<hypot(best[0]-p.x,best[1]-p.z)?a:best);
 let width=i?last.w+(r[2]-last.w)*.18:r[2],edge=V(u.z,0,-u.x).multiplyScalar(width);
 let pair=[p.clone().sub(edge),p.clone().add(edge)];paths.push([p.x,p.z,width]);
 if(i){
 vertices.push(last[0],last[1],pair[0],last[1],pair[1],pair[0]);
 for(let j=0;j<2;j++){
 let a=last[j],b=pair[j],m=a.clone().lerp(b,.5),ang=atan2(b.x-a.x,b.z-a.z),side=j?1:-1;
 if(branch&&(i<5||i>N-5))continue;
 if(!branch&&j===0&&((m.x>325&&m.x<404)||(m.x>-377&&m.x<-269)))continue;
 box(world,0x956958,m.x,.69,m.z,1.8,2.3,a.distanceTo(b)+.5,ang);
 if(i%2===0)lamps.push([m.x,2.7,m.z,19,i%10===0?0:1]);
 box(world,stone,m.x,1.88,m.z,2.1,.23,a.distanceTo(b)+.6,ang);
 box(world,0xd7bf99,m.x+side*6*cos(ang),.46,m.z-side*6*sin(ang),11,2.4,a.distanceTo(b)+1,ang);
 if(i%2&&Math.abs(m.x-905)>6)tree(world,m.x+side*7*cos(ang),m.z-side*7*sin(ang),.8+rand()*.64,1.64);
 }}
 last=pair;last.w=width
 }
 water.add(new T.Mesh(new T.BufferGeometry().setFromPoints(vertices),riverMat));
}
river([[-3000,-380,45],[-1900,-200,53],[-1040,-380,42],[-500,-285,36],[-200,-255,37],[17,-153,36],[72,-37,32],[85,157,31],[177,283,34],[410,335,40],[600,410,62],[920,650,74],[1360,980,87],[2200,1520,100],[3600,1860,100]]);
river([[-320,-266,15],[-220,-123,15],[-194,113,16],[-81,277,19],[235,418,21],[420,345,20]]);
function nearWater(x,z,margin){return paths.some(([a,b,r])=>Math.abs(a-x)<margin+r&&hypot(a-x,b-z)<margin+r)}

// Oberbaumbrücke. Local +z points upstream.
const ba=atan2(.8,.6),bridge=frame(920,650,ba);
const atBridge=(x,z)=>[920+.6*x+.8*z,650-.8*x+.6*z];
function span(g,x,w){
 arch(g,brick,x,.65,0,w,5.9,14);
 for(let side of [-1,1]){
 arch(g,trim,x,.65,7*side,w,5.9,.45,.69);
 for(let i=1;i<16;i++){
 let a=i*pi/16;box(g,stone,x+w*.5*cos(a),.78+5.9*sin(a),7.28*side,.22,.46,.14)}
 }}
for(let i=-3;i<=3;i++)span(bridge,i?Math.sign(i)*(13+20*Math.abs(i)):0,i?17:40);
box(bridge,brick,0,7.53,0,218,1.3,14);
for(let s of [-1,1]){
 box(bridge,trim,0,8.35,7*s,218,.51,.6);
 box(bridge,coal,0,9.43,7*s,218,.14,.13);
 for(let x=-108;x<=108;x+=2)box(bridge,coal,x,8.86,s*7,.1,1.1,.1);
 for(let j=0;j<=3;j++){
 let x=s*(23+j*20);
 box(bridge,rust,x,3,0,j?3.7:6.4,8,15);
 cyl(bridge,0x825851,x,1.25,7.2,j?2.45:4,3.8,1.75,8);
 }
 for(let i=0;i<17;i++){
 let x=s*(26+i*5.45);
 box(bridge,brick,x,11.38,-3,1.55,6.6,5);
 arch(bridge,brick,x+2.72*s,11.53,-3,4,2,5);
 arch(bridge,trim,x+2.72*s,11.53,-.42,4,2,.19,.24);
 box(bridge,trim,x,11.6,-3,1.97,.41,5.5);
 }
 box(bridge,brick,69*s,14.57,-3,94,2,5.6);
 for(let j=0;j<51;j++)box(bridge,brick,s*(24+j*1.86),15.94,-.4,1.02,1.05,.5);
 for(let y of [13.88,15.4])box(bridge,rust,69*s,y,-.15,94,.28,.3);
}
box(bridge,coal,0,14.65,-3,260,1.12,5.25);
arch(bridge,coal,0,8.3,-.56,44,6,.45,.52);
function turret(x){
 let g=frame(x,2,0,0,bridge);
 cyl(g,rust,0,11,0,3.9,13,4.35,12);
 cyl(g,brick,0,20,0,5.55,5.4,5.55,12);
 cyl(g,brick,0,27,0,3.62,9.8,3.62,12);
 for(let [y,r,h,c] of [[15.8,4.48,.5,trim],[17,5.3,.55,rust],[17.7,5.75,.65,trim],[22.3,5.8,.47,trim],[22.98,5.97,.82,rust],[23.74,5.5,.9,brick],[30,3.94,.6,rust],[30.63,4,.43,trim],[31.27,4.17,.9,brick]])cyl(g,c,0,y,0,r,h,r,12);
 for(let j=0;j<12;j++){
 let a=tau*(j+.5)/12;
 box(g,rust,4.59*sin(a),16.33,4.59*cos(a),.65,2.4,1,a);
 box(g,brick,3.72*sin(a),32,3.72*cos(a),1.04,1.34,.72,a);
 put(g,ball,rust,5.34*sin(a),20,5.34*cos(a),.85,.85,.85);
 put(g,ball,coal,5.6*sin(a),20,5.6*cos(a),.65,.65,.65);
 if(j%2){
 box(g,coal,3.5*sin(a),27.4,3.5*cos(a),.73,3.1,.25,a);
 put(g,ball,coal,3.5*sin(a),28.9,3.5*cos(a),.38,.54,.38)}
 }
 cyl(g,0xb73822,0,36.57,0,3.48,10.56,.14,16);
 for(let j=0;j<6;j++)cyl(g,rust,0,32.9+j*1.45,0,3.11-j*.46,.24,2.98-j*.46,16);
 cyl(g,coal,0,42.57,0,.135,3.93,.11,8);
 put(g,ball,gold,0,42,0,.51,.51,.51);
 box(g,coal,.67,43.75,0,1.9,.77,.1)
}
turret(-23);turret(23);
let train=frame(0,-3,0,15.38,bridge);
for(let i=-3;i<=3;i++){
 let x=i*12;
 box(train,0xffbc00,x,1.61,0,11.77,3.15,3.15);box(train,coal,x,.12,0,11.57,.47,2.69);
 box(train,0x676875,x,3.26,0,11.57,.32,3);
 box(train,coal,x,2,0,11.86,1.34,2.85);
 for(let j=-3;j<=3;j++){box(train,0x263346,x+j*1.61,2,0,1.34,1.42,3.23);
 if(Math.abs(j)==2)box(train,0xffaf00,x+j*1.61,1.61,0,.14,3,3.25)}
}
function boat(x,z,a,scale){
 let g=frame(x,z,a);g.scale.setScalar(scale);
 box(g,0x1c465a,0,.44,0,6,1.3,24);box(g,cream,0,1.33,0,6.21,.65,24.3);
 for(let s of [-1,1]){
 cyl(g,cream,0,1.18,12*s,3.1,.97,3.1,14);cyl(g,coal,0,.44,12*s,3,1,3,14)}
 box(g,glass,0,2.42,0,5.28,1.82,17.4);box(g,cream,0,3.44,0,5.9,.32,18);
 for(let i=-8;i<=8;i+=2)box(g,cream,0,2.5,i,5.48,1.8,.13);
 box(g,brick,0,3.87,-2,4.75,.43,11);
 cyl(g,coal,0,3.35,10,.08,4.2);box(g,brick,.52,5,10,1.2,.65,.09);
 for(let s of [-1,1])for(let i=0;i<38;i++)box(g,0xd4f2dc,s*(3+rand()*1.5+i*.14),.07,8+i*.78,.1+rand()*.45,.04,rand()*3,.18*s);
 return g
}
let ferry=boat(0,0,ba,.96),boat2=boat(0,0,ba+pi,1.2);
boat(91,91,.02,.78);boat(-75,-212,1.18,.83);
function crossing(x,z,a,w){
 let g=frame(x,z,a);
 box(g,trim,0,5.4,0,w,1.65,15);box(g,0x877774,0,6.32,0,w,.3,14);
 for(let s of [-1,1]){
 box(g,stone,0,6.61,s*7.3,w,1.4,.74);
 for(let j=-w/2;j<=w/2;j+=7)box(g,stone,j,7,s*7.3,.9,2,.9);
 cyl(g,trim,w*.166*s,2.12,0,2.75,6,2.9,8);
 box(g,trim,w*.166*s,2.12,0,5.4,6,15)
 }
}
crossing(81,68,-.08,113);crossing(68,-69,-.38,137);crossing(500,365,-1.23,181);crossing(174,280,-1.04,103);crossing(-195,70,-.06,56);crossing(-103,-214,-1.05,162);
function portal(g,x,y,z,w,h,c=glass,edge=stone){
 box(g,c,x,y+(h-w*.5)/2,z,w,h-w*.5,.34);
 put(g,ball,c,x,y+h-w*.5,z,w*.5,w*.5,.19);
 arch(g,edge,x,y+h-w*.5,z+.18,w,w*.5,.36,.15*w);
 for(let s of [-1,1])box(g,edge,x+s*w/2,y+(h-w*.5)/2,z+.19,.14*w,h-w*.5,.37);
 box(g,edge,x,y+.05,z+.19,w*1.3,.13*w,.62);
 box(g,edge,x,y+h*.42,z+.2,.058*w,h*.84,.1);
 box(g,edge,x,y+h-w*.5,z+.22,w,.064*w,.1)
}
function gable(g,z,y,w,h,c){
 let shape=new T.Shape();shape.moveTo(-w/2,0);shape.lineTo(0,h);shape.lineTo(w/2,0);shape.closePath();
 let mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}),new T.MeshLambertMaterial({color:c}));
 mesh.position.set(0,y,z);g.add(mesh);
 for(let s of [-1,1])rod(g,cream,V(0,y+h,z+.8),V(w/2*s,y,z+.8),.9,1.65);
 box(g,cream,0,y,z,w+1,.97,2.95)
}
function dome(g,x,y,z,r,h,major){
 let lathe=new T.SphereGeometry(1,32,14,0,tau,0,pi/2);
 put(g,lathe,copper,x,y,z,r,h,r);
 for(let i=0;i<(major?20:10);i++){
 let a=tau*i/(major?20:10);
 let p=u=>V(x+(r+.08)*sin(a)*cos(u),y+h*sin(u),z+(r+.08)*cos(a)*cos(u));
 for(let k=0;k<10;k++)rod(g,patina,p(k*pi/20),p((k+1)*pi/20),major?.61:.24);
 if(major){let t=p(.29);put(g,ball,patina,t.x,t.y,t.z,1.02,1.36,1.02);put(g,ball,gold,t.x,t.y+1.35,t.z,.36,.39,.36)}
 }
 cyl(g,patina,x,y,z,r*1.055,1,r*1.055,32);
 cyl(g,gold,x,y+h+1.83,z,.48,4,.12,10);
 put(g,ball,gold,x,y+h+2.35,z,.81,.81,.81);
}
const dom=frame(0,0,-1.29);
box(dom,stone,0,16,0,70,32,63);
for(let y of [3,6,26,30,32])box(dom,y===30?trim:cream,0,y,0,72,1.2,65);
for(let i=0;i<4;i++){
 let f=frame(0,0,i*pi/2,0,dom),z=i%2?35:31.5;
 box(f,stone,0,17,z,36,33,5);
 gable(f,z+2.5,33.6,39,6.8,trim);
 for(let x of [-15,-10,10,15]){
 cyl(f,cream,x,18,z+3.46,1.13,26,1,14);
 for(let y of [5,29.8,31.2])box(f,stone,x,y,z+3.46,2.94,1.23,2.89)
 }
 portal(f,0,5,z+2.57,15.3,24,glass,trim);
 for(let x of [-5,0,5])box(f,coal,x,9,z+3,4.43,10,.9);
 box(f,cream,0,14,z+3,18,1.26,2);
 for(let x of [-21,21])portal(f,x,11,z+.05,3,10);
 for(let j=0;j<6;j++)box(f,stone,0,j*.72+.2,z+9-j,28-j,.76,9);
 for(let x of [-15,15]){
 put(f,leaf,patina,x,36,z+3,1.06,2.74,1.1);put(f,ball,patina,x,38.94,z+3,.76,.76,.76)}
}
for(let x of [-28,28])for(let z of [-25,25]){
 let g=frame(x,z,0,0,dom);
 box(g,stone,0,19,0,14,38,14);
 for(let i=0;i<4;i++){let f=frame(0,0,i*pi/2,0,g);
 portal(f,0,8,7.06,6,15,glass,trim);
 portal(f,0,26,7.06,4,8,glass,trim);
 for(let x of [-6,6])box(f,cream,x,21,7.14,1.3,30,.97)}
 for(let y of [6,24,35,37])box(g,cream,0,y,0,16,1.15,16);
 cyl(g,trim,0,43,0,6.8,11,6.8,8,pi/8);
 for(let j=0;j<8;j++){
 let a=j*pi/4;
 box(g,coal,6.29*sin(a),43,6.29*cos(a),3,8,.35,a);
 cyl(g,cream,6.92*sin(a+.39),43,6.92*cos(a+.39),.74,11)}
 cyl(g,cream,0,49,0,7.56,1.8,7.56);
 dome(g,0,50,0,6.9,7.74,false)
}
cyl(dom,stone,0,43,0,24,21,24,32);
for(let j=0;j<16;j++){
 let a=j*pi/8, f=frame(0,0,a,0,dom);
 portal(f,0,39,24,5.26,11,glass,trim);
 for(let x of [-4.06,4.06])cyl(f,cream,x,44,23.91,.73,15,.67,10)
}
for(let y of [36,38,51,53,55])cyl(dom,y===53?trim:cream,0,y,0,25.39,1.55,25.39,48);
dome(dom,0,56,0,24.76,23.7,true);
cyl(dom,patina,0,82,0,4.25,7,3.18);cyl(dom,gold,0,87,0,3.26,6,.4);
for(let i=0;i<8;i++)cyl(dom,gold,3.73*sin(i*.785),82,3.73*cos(i*.785),.26,5);
cyl(dom,gold,0,92,0,.28,7);box(dom,gold,0,93,0,3.4,.55,.57);

// Rathausstraße
let hall=frame(430,109,-pi+.44);
box(hall,brick,0,14,0,122,28,85);
box(hall,0x68463e,0,28.6,0,121,1,84);
for(let z of [-32,32])box(hall,0x424453,0,30,z,118,3,14);
for(let i=0;i<4;i++){
 let g=frame(0,0,i*pi/2,0,hall),w=i%2?85:122,z=i%2?61:42.5;
 for(let y of [2,6,9,20,26,27.7])box(g,y===9||y===20?0xef9960:rust,0,y,z,w+1,.63,1.3);
 for(let j=0;j<Math.floor(w/5);j++){
 let x=j*5-Math.floor(w/5)*2.5+2.5;
 portal(g,x,10,z+.17,3.15,8.52,coal,0xec8350);
 portal(g,x,21,z+.17,2.4,4.16,coal,rust);
 box(g,coal,x,4.1,z+.13,2.35,3.48,.5);
 box(g,rust,x+2.31,13,z+.16,.39,25,.89);
 box(g,brick,x,28.8,z,3.8,1.2,1.23)
 }
}
let tower=frame(0,38,0,0,hall);
for(let [y,w,h] of [[17,21,34],[41,17,14],[57,14,18],[71,13,11]])box(tower,brick,0,y,0,w,h,w);
for(let [y,w] of [[3,22],[10,22],[21,22],[28,22],[33,22],[35,19],[47,18],[49,16],[64,15],[66,15],[76,15],[78,16]]){
 box(tower,rust,0,y,0,w,1.34,w);box(tower,0xff9556,0,y+.73,0,w+.1,.33,w+.1)}
for(let i=0;i<4;i++){
 let f=frame(0,0,i*pi/2,0,tower);
 portal(f,0,1,10.66,9.3,18,0x47282a,rust);
 for(let x of [-6,-3,0,3,6])portal(f,x,22,10.6,1.73,5,coal,0xe87e40);
 for(let x of [-2,2]){
 portal(f,x,37,8.55,2.62,8,coal,rust);portal(f,x,51,7.17,2.65,11,coal,rust)}
 for(let j=-5;j<=5;j++)box(f,rust,j*1.35,74.85,6.83,.57,1.7,.7);
 for(let [r,c,z] of [[4.29,rust,6.52],[3.58,gold,6.85],[3.31,cream,6.98]]){
 put(f,ball,c,0,70.7,z,r,r,.26)}
 for(let j=0;j<12;j++)box(f,coal,sin(j*pi/6)*2.84,70.7+cos(j*pi/6)*2.84,7.22,.22,.46,.12);
 rod(f,coal,V(0,70.7,7.32),V(1.34,73,7.32),.25);rod(f,coal,V(0,70.7,7.32),V(-1.77,71.5,7.32),.31);
 for(let [y,r,h] of [[17,9.79,34],[41,7.96,14],[57,6.51,18],[71.7,6.21,13]]){
 cyl(f,brick,r,y,r,1.45,h,1.45,8);for(let dy of [-1,1])cyl(f,rust,r,y+dy*(h/2-.97),r,1.62,1.17,1.62,8)}
}
cyl(tower,patina,0,81,0,6.9,5,.9,4,pi/4);cyl(tower,coal,0,86,0,.19,9);
for(let j of [-1,0,1])box(tower,j?brick:cream,-2.14,89+j*.76,0,4.5,.76,.14);
for(let i=0;i<8;i++)box(hall,stone,0,.24+i*.28,63-i,26,.3,7);
const tv=frame(485,-135);
const silver=0xd4dce4;
cyl(tv,0xe4dbcd,0,96,0,8.24,192,4.39,64);
for(let j=0;j<60;j++){
 let a=j*tau/60;rod(tv,0xbfb8b1,V(8.24*sin(a),0,8.24*cos(a)),V(4.39*sin(a),192,4.39*cos(a)),.067)}
for(let y of [26,35,92,135,174,181,185])cyl(tv,0xbeb6ac,0,y,0,8.49-y*.02,.48,8.49-y*.02,64);
for(let i=0;i<8;i++){
 let g=frame(0,0,i*pi/4,0,tv);
 box(g,glass,0,4,17,14.4,8,20);
 for(let x=-7;x<8;x+=2)box(g,silver,x,4,27,.2,8,.28);
 for(let s of [-1,1]){
 let roof=new T.Mesh(new T.BufferGeometry().setFromPoints([V(0,17,36),V(s*12,8,26),V(s*5,10,5),V(0,17,36),V(s*5,10,5),V(0,12,5)]),new T.MeshLambertMaterial({color:0xfff8ec,side:T.DoubleSide}));
 roof.geometry.computeVertexNormals();roof.castShadow=true;g.add(roof);
 rod(g,silver,V(0,17,36),V(s*12,8,26),.64);rod(g,silver,V(s*12,8,26),V(0,0,33),.6)}
}
const globeY=207,R=17.6;
const point=(i,j,r=R)=>V(r*sin(i*tau/72)*cos(j*pi/40),globeY+r*sin(j*pi/40),r*cos(i*tau/72)*cos(j*pi/40));
let verts=[],shades=[],paneGlow=[];
for(let i=0;i<72;i++)for(let j=-17;j<17;j++){
 const pane=j>=-7&&j<-3||j>=0&&j<1;
 let corners=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],p=point(i+.5,j+.5,pane?R:R+.16);
 for(let k=0;k<4;k++){
 let c=new T.Color(pane?pick([0x1d354d,0x28485e,0x41607a]):pick([0xfffaf1,0xdedee3,0xbfcdda,0xabbccc,0xffffff]));
 verts.push(corners[k],corners[(k+1)%4],p);for(let n=0;n<3;n++){shades.push(c.r,c.g,c.b);paneGlow.push(pane?(.5+.45*cos(i*.83)):0)}}
 if(pane)rod(tv,silver,corners[0],corners[3],.129)
}
let skin=new T.BufferGeometry().setFromPoints(verts);skin.setAttribute('color',new T.Float32BufferAttribute(shades,3));skin.computeVertexNormals();
let globe=new T.Mesh(skin,new T.MeshPhongMaterial({vertexColors:true,shininess:14,specular:0x858585}));tv.add(globe);
skin.setAttribute('pane',new T.Float32BufferAttribute(paneGlow,1));
globe.material.onBeforeCompile=shader=>{
 shader.uniforms.dusk=lighting.dusk;
 shader.vertexShader='attribute float pane; varying float lit;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n lit=pane;');
 shader.fragmentShader='uniform float dusk; varying float lit;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   totalEmissiveRadiance+=lit*dusk*vec3(1.35,.61,.19);
   totalEmissiveRadiance+=dusk*vec3(.038,.044,.18)*(1.-lit);`);
};
for(let j of [-16,-13,-10,-7,-5,-3,-2,0,1,8,13,16])cyl(tv,silver,0,globeY+R*sin(j*pi/40),0,R*cos(j*pi/40)+.26,.34,undefined,72);
cyl(tv,coal,0,235,0,4,25,4,32);
for(let y=223;y<248;y+=2)cyl(tv,y%4===3?silver:0x808a94,0,y,0,y%4===3?5.7:4.49,.47,undefined,48);
for(let i=0;i<16;i++){
 let a=tau*i/16;
 cyl(tv,silver,4.32*sin(a),235,4.32*cos(a),.16,22,.16,8);
 put(tv,ball,silver,5.48*sin(a),228+i%4*3.47,5.48*cos(a),1.16,1.27,.49,a)}
for(let i=0;i<16;i++){
 let y=247+i*7.5,r=3.12-Math.floor(i/4)*.77;
 cyl(tv,i%2?cream:0xe83222,0,y+3.75,0,r,7.5,r,24);
 cyl(tv,coal,0,y,0,r+.18,.29,undefined,24);
 if(i<5)cyl(tv,cream,0,y,0,r+1.6,.59,undefined,24)}
lamps.push([485,368,-135,6,2]);
for(let y of [187,225,247,277,307,337]){
 const r=y===187?6:y<=247?5:y<307?2.7:y<337?1.9:1;
 for(let j=0;j<4;j++)lamps.push([485+r*sin(j*pi/2),y,-135+r*cos(j*pi/2),5,2])
}
put(tv,ball,0xff3f19,0,367.7,0,.7,.7,.7);

// Museum Island, plazas, streets and surrounding courtyard blocks
const roofs=[0x724444,0xa54b37,0x535363,0x535162,0xbd5032,0xce6541,0x8e5240,0x436575];
const walls=[0xffe7be,0xe29b77,0xffd98e,0xffdfbb,0xefe4d4,0xf5c49e,0xe8a68b,0xfcebd1,0xeecdb7,0xb7cdd0];
const lots=[];
function block(g,x,z,w,d,h,detail=true,c=pick(walls),roof=pick(roofs)){
 let center=g.localToWorld(V(x,0,z));
 if(reservedSite(center.x,center.z,w/2,d/2))return;
 lots.push([center.x,center.z,w/2,d/2]);
 box(g,c,x,h*.5-.15,z,w,h+.7,d,0,windows);
 box(g,roof,x,h+.68,z,w+.5,1.33,d+.5);
 if(detail){
 box(g,cream,x,h-.14,z,w+.69,.55,d+.69);
 box(g,trim,x,1.62,z,w+.29,3.8,d+.29);
 if(rand()<.68){

 // Shared four-sided hipped roof
 put(g,hip,roof,x,h+2.55,z,w*.715,4,d*.715);
 for(let i=0;i<3;i++)box(g,0xae7352,x+w*(rand()-.5)*.54,h+4.4,z+d*.19,1.31,2.4,1.44)
 }else for(let i=0;i<3;i++)box(g,0xd4c6b8,x+w*(rand()-.5)*.57,h+1.6,z+d*(rand()-.5)*.59,w*.19,1.69,d*.17)
 }
}
const hip=new T.CylinderGeometry(.56,1,1,4,1,false,pi/4);
function park(x,z,w,d,n,a=0){
 let g=frame(x,z,a);
 box(g,0x96b660,0,.03,0,w,.7,d);
 for(let j=0;j<n;j++)tree(g,(rand()-.5)*w,(rand()-.5)*d,.77+rand()*.9,.4)
}
function road(x,z,X,Z,w){
 let l=hypot(X-x,Z-z),a=atan2(X-x,Z-z),g=frame((x+X)/2,(z+Z)/2,a);
 for(let k=0;k<l;k+=17)lamps.push([x+k*sin(a),3,z+k*cos(a),17,0]);
 box(g,0x837879,0,-.07,0,w,.58,l);
 for(let j=-l/2;j<l/2;j+=8){
 box(g,stone,0,.24,j,.21,.03,3.7);
 for(let s of [-1,1])if(rand()<.27){
 let c=pick([brick,cream,coal,glass,gold]),x=s*w*.27;
 box(g,c,x,.93,j,1.92,1.28,4.6);box(g,glass,x,1.74,j,1.77,.67,2.43);box(g,c,x,2,j,1.78,.2,2.13)
 }}
}
road(138,66,585,-298,19);road(126,182,559,-32,13);road(216,-239,533,247,16);road(-160,66,22,66,16);
park(-105,4,125,94,0);park(213,45,128,98,54,.36);park(332,-139,122,52,27,.56);
for(let s of [-1,1])for(let i=0;i<12;i++){
 tree(world,-167+i*10,s*42,.94);
 tree(world,151+i*15,-40+s*36,.92)
}
function fountain(x,z,r){
 cyl(world,stone,x,.53,z,r,1.33,r,36);cyl(world,0x3eaaa9,x,1.24,z,r-.81,.15,r-.81,36);
 cyl(world,patina,x,3,z,2.4,5,1);
 for(let i=0;i<12;i++){
 let a=i*pi/6;
 for(let j=0;j<9;j++){let t=j/9;put(world,ball,0xade7db,x+sin(a)*t*r*.8,1.54+4*(1-t*t)+5*t*(1-t),z+cos(a)*t*r*.8,.17,.34,.17)}
 }}
fountain(-113,4,10);fountain(340,-46,14);
block(world,-95,-101,124,54,23,true,stone,patina);
for(let i=0;i<19;i++)cyl(world,stone,-155+i*6.6,11.58,-68,1.27,23,1.17);
box(world,cream,-95,23,-68,126,2,14);
for(let x of [-143,-14])block(world,x,154,38,116,29,true,stone,0x616475);
for(let z of [112,195])block(world,-78,z,94,33,29,true,stone,0x616475);
dome(world,-143,32,154,15,12,false);
function church(x,z,twins){
 let g=frame(x,z,.35);box(g,brick,0,11,0,24,22,44);
 put(g,hip,0x834033,0,30,0,18,16,32);
 for(let j=0;j<4;j++){
 let f=frame(0,0,j*pi/2,0,g),z=j%2?12:22;
 for(let k=j%2?-3:-1;k<=(j%2?3:1);k++){
 portal(f,k*5.6,4,z+.08,3.3,15,glass,0xe47549);
 box(f,rust,k*5.6+2.78,10,z,.89,21,2.1)}
 box(f,trim,0,21,z,j%2?44:24,.54,1.3)}
 for(let s of twins?[-1,1]:[0]){
 let X=s*7;
 box(g,rust,X,22,19,12,44,12);
 for(let j=0;j<4;j++){let f=frame(X,19,j*pi/2,0,g);
 for(let x of [-3,0,3])portal(f,x,29,6.11,1.8,11,coal,brick);
 for(let y of [10,23,27,42])box(f,brick,0,y,6,12.7,.74,1);
 }
 box(g,stone,X,43,19,13,1.74,13);
 for(let j of [-3,0,3])box(g,coal,X+j,37,25,1.59,6,.45);
 cyl(g,patina,X,59,19,7.47,31,.38,8);
 put(g,ball,gold,X,75,19,.82,.82,.82)
 }}
church(322,177,true);church(318,-103,false);church(-560,-475,true);
for(let [x,z,w,d,h] of [[230,-269,75,54,32],[877,440,44,43,36],[-1140,490,40,52,115],[-1080,597,59,52,88],[1660,852,49,47,94]])block(world,x,z,w,d,h,true,0xa5c7d4,0x506178);
for(let s of [-1,1]){
 for(let j=-11;j<=10;j++){
 let z=j*41,x=s*(122+rand()*12),[X,Z]=atBridge(x,z);
 if(Math.abs(j)<1||hypot(X-1140,Z-506)<58)continue;
 let g=frame(X,Z,ba);
 block(g,0,0,29+rand()*9,38,15+rand()*20,true);
 for(let k=0;k<4;k++)tree(g,-s*28,k*9-14,.9)
 }
}
for(let j=0;j<3;j++){
 let g=frame(112+37*j,-145-12*j,.34);block(g,0,0,33,57,20+rand()*9)
}
for(let i=0;i<9;i++){
 let g=frame(187+32*i,202+11*i,-.37);
 if(i===4||i===5||nearWater(187+32*i,202+11*i,29))continue;
 block(g,0,0,31,34,13+rand()*9)
}
for(let j=0;j<9;j++)block(world,-280,135-j*45,43,42,19+rand()*11);
for(let j=0;j<6;j++)block(world,563,-15+j*42,48,41,23+rand()*12);
for(let i=-21;i<=21;i++)for(let j=-21;j<=21;j++){
 let d=hypot(i,j),x=330+i*151+42*sin(j*.64),z=j*140+38*sin(i*.5);
 if(d>22||reservedSite(x,z,24))continue;
 let a=.22*sin(j*.6)+.19*cos(i*.7),near=d<9;
 if((x>-301&&x<613&&z>-322&&z<258)||nearWater(x,z,70))continue;
 if(x>520&&x<1400&&Math.abs((x-920)*.6-(z-650)*.8)<196)continue;
 if([[636,-347],[745,-148],[1140,506],[870,-690],[-560,-400],[-1140,490],[-1080,597],[1660,852]].some(([u,v])=>hypot(x-u,z-v)<110))continue;
 let g=frame(x,z,a);
 for(let k=-60;k<=60;k+=16){
   lamps.push([x+k*cos(a)+60*sin(a),13,z+60*cos(a)-k*sin(a),29,0]);
   lamps.push([x-65*cos(a)+k*sin(a),12,z+65*sin(a)+k*cos(a),26,j%5===1?1:0]);
 }
 let green=rand()<.11||x< -1130&&z<265&&z> -125;
 box(g,green?0x799847:0xbeb092,0,-.18,0,127,.51,116);
 if(!green){
 for(let s of [-1,1])for(let k of [-1,1]){
 let h=14+rand()*17+(rand()<.04?rand()*33:0);
 block(g,k*27,s*41,53,24,h,near);
 if(k===1||rand()<.82)block(g,k*41,s*13,25,26,h*.94,near)
 }}
 for(let n=0;n<(green?29:9);n++){
 let X=(rand()-.5)*111,Z=green?(rand()-.5)*100:n<5?59:-59;
 tree(g,X,Z,near?1.05+rand()*.72:1.75+rand()*.67,.15,near)
 }
}
// Smaller streets and pocket parks fill the space between the large blocks.
const plazas=[[-66,0,131,119],[324,-35,223,88],[478,-142,63,69],[437,108,87,81],[320,182,32,36],[152,134,40,67],[4,-88,59,46]];
const inPlaza=(x,z,r)=>plazas.some(([a,b,w,d])=>Math.abs(x-a)<w+r&&Math.abs(z-b)<d+r);
const occupied=(x,z,r)=>lots.some(([a,b,w,d])=>Math.abs(x-a)<w+r&&Math.abs(z-b)<d+r);
const sideStreets=[[-460,64,-220,64],[-238,63,-238,307],[165,353,58,493],[567,270,1205,755],[500,524,1000,911],[675,-410,675,284],[684,280,1492,296],[-350,-155,-1067,-155],[100,495,586,508],[-77,-343,598,-353],[510,-258,783,24],[620,-49,620,170],[143,140,258,245]];
for(let [x,z,X,Z] of sideStreets){
 let n=Math.ceil(hypot(X-x,Z-z)/9);
 for(let i=0;i<n;i++){
 let u=(i+.5)/n,a=x+(X-x)*u,b=z+(Z-z)*u;
 if(!nearWater(a,b,13)&&!occupied(a,b,4)&&!reservedSite(a,b,5)){
 box(world,0x897878,a,-.07,b,12,.54,9.3,atan2(X-x,Z-z));
 box(world,stone,a,.21,b,.19,.02,3.8,atan2(X-x,Z-z));
 lots.push([a,b,6,6])
 }}
}
for(let j=-35;j<=35;j++)for(let i=-38;i<=37;i++){
 let x=i*53+370+16*cos(j*.46),z=j*51+14*sin(i*.27);
 if(hypot(x-330,z)>1910||nearWater(x,z,38)||occupied(x,z,26)||inPlaza(x,z,24)||rand()<.16)continue;
 if(x< -1130&&z<265&&z> -125)continue;
 let a=.18*sin(i+j*.3);
 block(frame(x,z,a),0,0,34+rand()*9,24+rand()*12,13+rand()*15,hypot(x-360,z)<845)
}
for(let i=0;i<2300;i++){
 let x=rand()*2550-900,z=rand()*1880-843;
 if(reservedSite(x,z,19)||occupied(x,z,8)||inPlaza(x,z,6)||nearWater(x,z,18))continue;
 let s=8+rand()*22;
 cyl(world,pick([0x829e50,0x97ac50,0x9bad57,0x889f48]),x,-.21,z,s,.58,s,9);
 for(let j=0;j<5;j++){
 let X=x+(rand()-.5)*s*1.6,Z=z+(rand()-.5)*s*1.6;
 if(!nearWater(X,Z,9))tree(world,X,Z,.78+rand()*1.23,.12,false)
 }
}
for(let [x,z,w,d,a] of [[387,-82,57,32,.55],[428,-127,42,18,.53],[489,-68,64,18,.51],[359,44,86,17,.47],[510,24,106,17,.49],[276,129,79,34,.5],[325,243,79,46,.2],[399,258,59,45,.4],[139,6,33,86,0],[129,130,32,68,.1],[70,-121,37,42,.49],[-102,-169,91,36,-.17],[-119,237,43,33,.27],[-31,261,53,36,.12],[78,311,60,37,-.41],[91,219,54,30,-.69]]){
 park(x,z,w,d,Math.round(w*d/95),a)
}
for(let i=0;i<10;i++){
 tree(world,405+i*12,-20-i*6,.9);tree(world,266+8*i,110-4*i);
 tree(world,552+rand()*42,-120-rand()*91,1.3);
 tree(world,484+i*8,-208-i*6,1.13)
}
for(let [x,z,a] of [[222,124,.46],[338,108,.45],[468,-11,.45],[544,-78,-.8],[425,-167,.47],[552,-135,.38]]){
 let g=frame(x,z,a);
 for(let i=-3;i<=3;i++){
 let u=i*11;
 box(g,0x304255,u,3.17,0,.19,7,.19);
 box(g,0x304255,u,6.49,1,.21,.23,2.2);
 lamps.push(g.localToWorld(V(u,6.17,1.8)).toArray().concat(8,0));
 box(g,cream,u,6.32,1.8,.57,.23,1.12)
 }}
// Fine radial paving around the tower base.
for(let i=0;i<32;i++){
 let a=i*tau/32;
 box(tv,0xd1b795,43*sin(a),-.17,43*cos(a),.73,.55,30,a)
}
for(let i=0;i<24;i++){
 let a=i*pi/12;box(tv,0xd9c298,43*sin(a),.46,43*cos(a),4.3,.99,1.4,a);
 box(tv,0x794833,43*sin(a),1.04,43*cos(a),4.5,.18,1.51,a)
}


const skyline=buildBerlin();
const showLandmarks=panoramaGuide(skyline,camera);

// Consolidate stationary scenery by district to keep draw calls low.
const buckets=new Map();
for(let [g,sets] of [...groups]){
 if(g===world||g===train||g===ferry||g===boat2)continue;
 g.updateWorldMatrix(true,false);let {x,z}=g.position;
 let k=Math.round(x/700)+','+Math.round(z/700);
 if(!buckets.has(k))buckets.set(k,frame());
 let b=buckets.get(k);
 if(!groups.has(b))groups.set(b,new Map());
 for(let [key,set] of sets){
 let target=groups.get(b);
 if(!target.has(key))target.set(key,{...set,items:[]});
 for(let item of set.items){item[0].premultiply(g.matrixWorld);target.get(key).items.push(item)}
 }
 groups.delete(g)
}
bake();
const updateLamps=installLights(T,scene,lamps,lighting.dusk,lighting.skyUniforms.time);
const accent=new T.PointLight(0xa653ff,0,126,1.5);
accent.position.set(451,176,-108);
const cathedralWash=new T.PointLight(0xffcc79,0,142,1.5);
cathedralWash.position.set(45,34,41);
scene.add(accent,cathedralWash);

// Time in seconds, position, yaw (clockwise from map north), pitch, field of view, roll.
const B=(t,x,y,z,yaw,pitch,fov,roll=0)=>[t,atBridge(x,z)[0],y,atBridge(x,z)[1],yaw-53.13,pitch,fov,roll];
const keys=[
 B(0,8,10.5,166,-2.5,2,43),B(4,3,11,103,-2,3,48,-1),B(7,-3,22,47,3,-3,58,1),
 B(9,0,29,1,1,-9,62,0),B(11,7,43,-88,-3,-12,62,-2),B(14,11,85,-332,-10,-14,59,-3),
 [17,419,109,325,-65,-14,56,1],[19,255,109,267,-49,-14,53,4],[21,109,95,193,-31,-14,51,3],
 [23,1,76,151,-1,-11,52,2],[25,-81,59,113,36,-6,51,1.8],[27,-125,51,46,70,-3,51,1],
 [29,-118,56,-31,104,-6,51,1],[31,-66,72,-97,139,-13,54,1.5],[33,11,81,-128,148,-15,57,-3],
 [35,99,80,-105,119,-14,54,-3],[37,192,66,-61,119,-10,49,0],
 [40,285,49,-18,130,-3,49,1],[42,353,43,-43,151,0,50,1.5],
 [44,423,38,-56,181,2,50,2],[46,486,37,-56,208,1,54,1],
 [48,542,42,-68,242,-6,60,3],[50,561,28,-108,285,1,66,2],
 [52,543,13,-154,251,12,68,-2],[54,518,19,-172,222,39,70,-2],
 [57,485,79,-183,180,51,68,0],[60,447,159,-161,124,39,63,-2],
 [62,441,200,-127,80,10,59,-1],[64,456,234,-102,41,-16,62,0],
 [66,486,267,-96,0,3,61,1],[69,508,328,-122,-60,11,60,1],
 [71,501,362,-143,-116,1,59,0],[73,489,382,-138,-129,-18,56,0],
 [74,485,386,-135,-124,-20,47,0],[76,485,386,-135,-104,-17.5,49,0],
 [78,485,386,-135,-64,-16,49,0],[81,485,386,-135,-4,-22,46,0],
 [84,485,386,-135,56,-29,49,0],[86.5,485,386,-135,106,-23,48,0],
 [89,485,386,-135,156,-24,49,0],
 [92,485,386,-135,216,-20,47,0],[94,485,386,-135,236,-20,47,0]];
const duration=94;
function sample(t){
 let i=1;while(i<keys.length-1&&keys[i][0]<t)i++;
 let a=keys[i-1],b=keys[i],prev=keys[i-2]||a,next=keys[i+1]||b,dt=b[0]-a[0],u=(t-a[0])/dt;
 return a.map((v,k)=>{
 let diff=b[k]-v;
 let m=(b[k]-prev[k])/(b[0]-prev[0])*dt,n=(next[k]-v)/(next[0]-a[0])*dt;
 if(!diff)m=n=0;
 if(i===keys.length-1)n=0;
 return v+diff*u*u*(3-2*u)+u*(1-u)*((1-u)*m-u*n)
 })
}
function resize(){
 let w=innerWidth,h=innerHeight;camera.aspect=w/h;
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,Math.sqrt(2350000/(w*h))));
 renderer.setSize(w,h);renderer.getDrawingBufferSize(riverMat.uniforms.res.value);
 rt.setSize(Math.min(w,960),Math.round(Math.min(w,960)/camera.aspect))
}
resize();addEventListener('resize',()=>{resize();seek(now)});
function draw(t){
 let [,x,y,z,yaw,pitch,fov,roll]=sample(t),deg=pi/180;
 camera.position.set(x,y,z);
 camera.rotation.set(pitch*deg,-yaw*deg,roll*deg,'YXZ');
 camera.fov=Math.min(91,2*Math.atan(Math.tan(fov*deg/2)*Math.max(1,1.35/camera.aspect))/deg);
 camera.near=Math.max(1.15,y*.024);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 let high=T.MathUtils.smoothstep(y,130,380);
 scene.fog.density=.00098-.000485*high;
 train.position.x=-25+10.2*t;train.visible=t<14;
 for(let [b,l,r] of [[ferry,-25,64+3.1*t],[boat2,32,-93-3.54*t]]){
 let p=atBridge(l,r);b.position.set(p[0],sin(t*1.6)*.063,p[1])}
 lighting.update(t);
 const electric=lighting.dusk.value;
 windows.emissiveIntensity=electric*1.16;
 windowsLit.emissiveIntensity=electric*.85;
 mastLit.emissiveIntensity=electric*.79;
 accent.intensity=electric*460;cathedralWash.intensity=electric*768;
 updateLamps(renderer.domElement.height);
 riverMat.uniforms.time.value=t;
 if(y<130){
 mirror.copy(camera);mirror.position.y=-y;
 let dir=camera.getWorldDirection(V());dir.y*=-1;
 mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1;
 mirror.lookAt(mirror.position.clone().add(dir));
 sky.position.copy(mirror.position);
 water.visible=ground.visible=false;renderer.setRenderTarget(rt);renderer.render(scene,mirror);
 renderer.shadowMap.autoUpdate=false;
 ground.visible=water.visible=true;renderer.setRenderTarget(null)
 }
 sky.position.copy(camera.position);renderer.render(scene,camera);
 window.stats=[renderer.info.render.calls,renderer.info.render.triangles];
}
const $=id=>document.getElementById(id);
const chapters=[[0,'Oberbaumbrücke'],[17,'Berliner Dom'],[34.5,'Rotes Rathaus'],[49,'Fernsehturm'],[74,'360° Panorama']];
let now=0,playing=location.hash!=='#test',last=performance.now(),chapter=-1;
function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
const music=soundtrack($('music'),()=>now,()=>playing&&!document.hidden);
function seek(t,continuous=false){
 now=Math.max(0,Math.min(t,duration));
 if(!continuous)music.sync();
 draw(now);
 showLandmarks(now);
 let id=chapters.findLastIndex(([s])=>s<=now);
 if(chapter!==id){chapter=id;$('location').textContent=chapters[id][1];$('counter').textContent='0'+(id+1)+'   /   05';$('label').getAnimations().forEach(a=>a.cancel());if(playing&&t>0)$('label').animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0px)'}],{duration:570})}
 $('time').textContent=clock(now)+' / 1:34';$('seek').value=now;
 $('seek').style.setProperty('--pos',(now/duration*100)+'%');
 const label=playing?'Pause':now>=duration?'Replay':'Play';
 if($('toggle').getAttribute('aria-label')===label)return;
 $('toggle').setAttribute('aria-label',label);
 $('toggle').innerHTML=playing?'<svg viewBox="0 0 24 24"><path d="M5 3h5v18H5zm9 0h5v18h-5z"/></svg>':'<svg viewBox="0 0 24 24"><path d="M5 2L22 12 5 22z"/></svg>';
}
window.seek=seek;
function toggle(){playing=!playing;if(now===duration)now=0;last=performance.now();seek(now)}
$('toggle').onclick=toggle;
$('seek').oninput=e=>seek(+e.target.value);
for(let [s,name] of chapters.slice(1)){
 let marker=document.createElement('button');marker.className='mark';marker.title=name;marker.setAttribute('aria-label','Jump to '+name);
 marker.style.left=100*s/duration+'%';marker.onclick=()=>seek(s);$('track').append(marker)
}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
function clean(){document.body.classList.toggle('clean')}
$('hide').onclick=clean;renderer.domElement.onclick=()=>document.body.classList.contains('clean')?clean():toggle();
addEventListener('keydown',e=>{
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.code==='KeyH')clean();
 if(e.code==='KeyL'&&!e.repeat&&now>=74)$('places').click();
 if(e.code==='KeyM'&&!e.repeat)$('music').click();
 if(e.code==='KeyF')$('full').click();
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(now+(e.key==='ArrowLeft'?-5:5))}
});
document.addEventListener('visibilitychange',()=>{last=performance.now();music.sync()});
function tick(ms){
 if(playing&&!document.hidden){
 let t=music.time()??(now+Math.max(0,Math.min(.1,(ms-last)/1000)));
 if(t>=duration)playing=false;seek(t,playing)
 }
 last=ms;requestAnimationFrame(tick)
}
seek(0);last=performance.now();requestAnimationFrame(tick);
