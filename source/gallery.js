import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';

const $=(s)=>document.querySelector(s), canvas=$('#viewport'), TAU=Math.PI*2;
const palette=[0xff535e,0xffb45c,0xeaff8a,0x65efab,0x62dfff,0x748aff,0xbb77ff,0xff75c9].map(x=>new THREE.Color(x));
let seed=23;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const unit=()=>{const z=rand()*2-1,a=rand()*TAU,r=Math.sqrt(1-z*z);return vec(r*Math.cos(a),r*Math.sin(a),z)};
const scene=new THREE.Scene();scene.background=new THREE.Color(0x010103);
const camera=new THREE.PerspectiveCamera(49,1,.2,1100);
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setClearColor(0x010103,1);renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07;renderer.outputColorSpace=THREE.SRGBColorSpace;
const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.065;controls.autoRotate=true;controls.autoRotateSpeed=.24;controls.minDistance=12;controls.maxDistance=390;
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.85,.62,.17);composer.addPass(bloom);composer.addPass(new OutputPass());
let art=new THREE.Group(), moving=[], animatedMaterials=[], time=0,mode='synapse', paused=false,high=true,frames=0,stamp=performance.now(),last=stamp;scene.add(art);
const fogMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{t:{value:0}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader: `
varying vec3 v;uniform float t;
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec3(8.7,3.2,5.1);a*=.5;}return s;}
// Soft rose, violet and blue nebulae: no spiral discs or bright galactic cores.
void main(){
 vec3 p=normalize(v);
 float drift=t*.003;
 vec3 q=p+vec3(.012*sin(drift),.014*cos(drift*.7),.009*sin(drift*.8));
 float a=fb(q*3.4+vec3(.2,.6,1.1)),b=fb(q*5.2+vec3(3.1,7.2,2.4));
 float dust=pow(max(0.,a-.37)*1.8,2.);
 float wisps=pow(max(0.,b-.43)*1.9,2.);
 float band=exp(-pow(abs(p.y+.15*sin(p.x*4.))/.48,2.));
 float tone=.5+.5*sin(p.x*3.+p.z*2.+b*4.+drift);
 vec3 rose=vec3(.032,.009,.023),violet=vec3(.022,.012,.038),blue=vec3(.008,.018,.036);
 vec3 tint=mix(mix(rose,violet,smoothstep(.0,.55,tone)),blue,smoothstep(.48,1.,tone));
 float plume=pow(max(0.,a+.40*b-.50)*1.6,2.)*exp(-pow(abs(p.y-.20*sin(p.x*3.+p.z*2.))/.38,2.));vec3 c=vec3(.00016,.00018,.00040)+dust*band*tint*.60+wisps*mix(violet,blue,b)*.20+plume*mix(rose,violet,tone)*.23;
 gl_FragColor=vec4(c,1.);
}
`});
const bg=new THREE.Mesh(new THREE.SphereGeometry(490,32,20),fogMat);bg.frustumCulled=false;scene.add(bg);
function dispose(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});scene.remove(g)}
function cloud(positions,colors,sizes,opacity=1){
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setAttribute('aSize',new THREE.Float32BufferAttribute(sizes,1));
 const mat=new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},pixel:{value:renderer.getPixelRatio()},opacity:{value:opacity}},vertexShader:`attribute float aSize;varying vec3 c;varying float phase;uniform float pixel;uniform float t;void main(){c=color;phase=sin(t*.85+position.x*.17+position.y*.29);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(aSize*pixel*190./max(8.,-p.z),1.,115.)*(1.+phase*.1);}`,fragmentShader:`varying vec3 c;varying float phase;uniform float opacity;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*5.2)*(1.-smoothstep(.76,1.,r));float core=exp(-r*r*34.);gl_FragColor=vec4(c*(.6+core*2.2),a*opacity*(.86+.14*phase));}`});
 const obj=new THREE.Points(geo,mat);obj.frustumCulled=false;art.add(obj);animatedMaterials.push(mat);return obj;
}
function starfield(){
 const p=[],c=[],s=[];for(let i=0;i<3500;i++){const q=unit().multiplyScalar(110+rand()*245);p.push(...q.toArray());const k=palette[i%palette.length].clone().multiplyScalar(.25+rand()*.45);c.push(...k.toArray());s.push(.18+rand()*.32)}const stars=cloud(p,c,s,.32);stars.material.vertexShader=stars.material.vertexShader.replace('115.)','1.65)');stars.material.needsUpdate=true
}
function cortexPoint(side,u,v,r=1){const f=1+.09*Math.sin(u*11+Math.sin(v*4)*2.8)+.035*Math.cos(v*17-u*9);return vec(side*(24+Math.cos(v)*Math.sin(u)*22*f*r),Math.cos(u)*34*f*r+4,Math.sin(v)*Math.sin(u)*43*f*r)}
function positionsFor(m){
 let nodes=[];
 if(m==='cortex'){for(let i=0;i<310;i++){const side=i%2?1:-1,u=.10+Math.acos(1-2*rand())*.94,v=rand()*TAU,r=i<240?.94+rand()*.07:.38+rand()*.53;nodes.push({p:cortexPoint(side,u,v,r),c:palette[(Math.floor(v/TAU*4)+i%2)%4],size:.38+rand()*.72,side})}}
 else if(m==='synapse'){for(let i=0;i<360;i++){const side=i%2?1:-1,u=Math.acos(1-2*rand()),v=rand()*TAU,r=.36+.64*Math.cbrt(rand());const f=1+.13*Math.sin(u*9+2*Math.sin(v*4))+.06*Math.cos(v*13-u*6);const x=Math.sin(u)*Math.cos(v),y=Math.cos(u),z=Math.sin(u)*Math.sin(v);const p=vec(side*(15+19*x*r*f),3+y*34*r*(1+.055*Math.sin(u*9+2*Math.sin(v*4))),z*48*r*(1+.055*Math.cos(v*5)));const hue=( (side<0?.57:.065)+.095*Math.sin(p.z*.075+p.x*.03)+.065*Math.sin(p.y*.08-p.x*.06)+rand()*.075+1)%1;nodes.push({p,c:new THREE.Color().setHSL(hue,.80,.48+rand()*.18),size:.18+rand()*.42,side})}for(let i=0;i<84;i++){const a=i/84*TAU*3,b=i/84*TAU*7,R=9.5+1.6*Math.sin(a*2),r=3.1+rand()*1.7;const k=i/84, yy=1-2*(k+.5/84), rr=Math.sqrt(1-yy*yy), phi=i*2.39996323; const p= i<60 ? vec(8.7*rr*Math.cos(phi),-2+8.7*yy,8.7*rr*Math.sin(phi)) : vec((R+r*Math.cos(b))*Math.cos(a)*.58,-2+(R+r*Math.cos(b))*Math.sin(a),(r*Math.sin(b)+2*Math.sin(a*2))*1.65);nodes.push({p,c:new THREE.Color().setHSL((.80+.065*Math.sin(a)+.035*Math.cos(b)+1)%1,.62,.40+rand()*.13),size:.065+rand()*.10,side:0})}}
 else {const hubs=[vec(-37,8,-10),vec(24,18,-16),vec(6,-24,24),vec(38,-13,15),vec(-10,26,15)];for(let i=0;i<220;i++){const h=i%hubs.length;const p=hubs[h].clone().add(unit().multiplyScalar(Math.pow(rand(),1.6)*23));nodes.push({p,c:palette[h],size:.37+rand()*.95,side:h})}for(let i=0;i<60;i++){let h=i%hubs.length,j=(h+1)%hubs.length;nodes.push({p:hubs[h].clone().lerp(hubs[j],rand()).add(unit().multiplyScalar(rand()*5)),c:palette[h],size:.4+rand()*.7,side:h})}}
 return nodes;
}
function curve(a,b,amp=1){const d=b.clone().sub(a),len=d.length();const n=unit().cross(d).normalize().multiplyScalar(len*.20*amp);const m=unit().cross(d).normalize().multiplyScalar(len*.13*amp);return new THREE.CubicBezierCurve3(a.clone(),a.clone().addScaledVector(d,.28).add(n),a.clone().addScaledVector(d,.76).add(m),b.clone())}
const lineP=[],lineC=[],lineU=[],lineS=[];
function linePath(path,colA,colB,intensity,steps,phase){
 let a=path.getPoint(0);for(let i=1;i<=steps;i++){const b=path.getPoint(i/steps);lineP.push(...a.toArray(),...b.toArray());const x=colA.clone().lerp(colB,(i-1)/steps).multiplyScalar(intensity),y=colA.clone().lerp(colB,i/steps).multiplyScalar(intensity);lineC.push(...x.toArray(),...y.toArray());lineU.push((i-1)/steps,i/steps);lineS.push(phase,phase);a=b}
}
function connectNodes(nodes,m){
 const used=new Set();for(let i=0;i<nodes.length;i++){const a=nodes[i];const nearest=nodes.map((b,j)=>({j,d:a.p.distanceToSquared(b.p)})).filter(x=>x.j!==i).sort((a,b)=>a.d-b.d);const k=m==='synapse'?5:3;
 for(let q=0;q<k;q++){const j=nearest[q].j,key=i<j?i+':'+j:j+':'+i;if(used.has(key))continue;used.add(key);const b=nodes[j],path=curve(a.p,b.p,m==='synapse'?1.85:.85);const phase=rand()*TAU;linePath(path,a.c,b.c,m==='synapse'?(a.side===0||b.side===0?.65:.62):.39,24,phase);if(rand()<.87)moving.push({path,phase:rand(),speed:.10+rand()*.20,c:a.c.clone().lerp(b.c,.4)});

 if(m==='synapse')rand(); // Preserve seeded sequence; no thick tubes.
 }}
 return used.size;
}
function dendrites(nodes,m){
 for(let i=0;i<nodes.length;i++){const a=nodes[i],n=m==='synapse'?5:3,scale=m==='synapse'?8.4:3.7;
 for(let j=0;j<n;j++){const dir=unit(),length=scale*(.4+rand())*(m==='synapse'?(a.size*.5+.7):1);const b=a.p.clone().addScaledVector(dir,length);const p=curve(a.p,b,1.8);linePath(p,a.c,a.c,.27,16,rand()*TAU);if(a.side===0&&j%2===0)moving.push({path:p,phase:rand(),speed:.18+rand()*.12,c:a.c.clone()});
 for(let k=0;k<2;k++){const tip=b.clone().addScaledVector(dir,length*.21).addScaledVector(unit(),length*.48);linePath(curve(b,tip,1),a.c,a.c,.17,7,rand()*TAU);if(m==='synapse'&&i<14){const end=tip.clone().addScaledVector(unit(),length*.20);linePath(curve(tip,end),a.c,a.c,.13,5,rand()*TAU)}}
 }}
}
function corticalFolds(){
 for(const side of [-1,1])for(let k=0;k<23;k++){const v=k/23*TAU;let a=null;for(let j=0;j<=90;j++){const u=.08+j/90*(Math.PI-.16);const p=cortexPoint(side,u,v+.11*Math.sin(u*9+k*.6)+.06*Math.sin(u*17),1.025);if(a)linePath(new THREE.LineCurve3(a,p),palette[side===1?2:0],palette[1],.17,1,k*.3);a=p}}
 for(let j=0;j<20;j++){const a=vec(-6,4+(j-10)*.6,-10+Math.sin(j*.5)*13),b=a.clone();b.x=6;linePath(curve(a,b,1.4),palette[2],palette[1],.42,16,j*.5)}
}
function lineMesh(){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(lineP,3));g.setAttribute('color',new THREE.Float32BufferAttribute(lineC,3));g.setAttribute('arc',new THREE.Float32BufferAttribute(lineU,1));g.setAttribute('phase',new THREE.Float32BufferAttribute(lineS,1));
 const mat=new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0}},vertexShader:'attribute float arc;attribute float phase;varying vec3 c;varying float u;varying float ph;void main(){c=color;u=arc;ph=phase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 c;varying float u;varying float ph;uniform float t;void main(){float d=abs(fract(u-t*.17+ph*.15915+.5)-.5);float p=exp(-d*d*520.);float h=fract(ph*.15915+u*.44-t*.022);vec3 spectrum=.5+.5*cos(6.2831853*(h+vec3(0.,.666667,.333333)));spectrum=mix(vec3(.42),spectrum,.64);vec3 spark=mix(c,spectrum*.48,.30*p);gl_FragColor=vec4(c*.65+spark*p*2.45,.46+p*.35);}`});
 art.add(new THREE.LineSegments(g,mat));animatedMaterials.push(mat);
}
let signals=null,signalData=[];
function particles(){
 const p=[],c=[],s=[];signalData=[];for(const m of moving){for(let j=0;j<2;j++){p.push(0,0,0);c.push(...m.c.toArray());s.push(j===0?.72:.32);signalData.push({path:m.path,phase:(m.phase+j*.035)%1,speed:m.speed,c:m.c})}}signals=cloud(p,c,s,.72);signals.material.vertexShader=signals.material.vertexShader.replace('115.)','3.2)');signals.material.needsUpdate=true
}
function soma(nodes){
const p=[],c=[],sizes=[],tiny=[];for(const n of nodes){p.push(...n.p.toArray());c.push(...n.c.toArray());sizes.push(n.side===0?.34+n.size*.4:.48+n.size*.65);tiny.push(n.side===0?.16:.23);for(let j=0;j<3;j++)rand();}
const halo=cloud(p,c,sizes,.48),core=cloud(p,c,tiny,.95);
for(const [obj,limit] of [[halo,8.0],[core,3.8]]){obj.material.vertexShader=obj.material.vertexShader.replace('115.)',limit.toFixed(1)+')');obj.material.needsUpdate=true;}
}
function tissueDust(nodes,m){
 const p=[],c=[],s=[];const N=m==='cortex'?12500:m==='cosmic'?10000:7000;for(let i=0;i<N;i++){const n=nodes[i%nodes.length];let q;if(m==='cortex'&&i<6500){q=cortexPoint(i%2?1:-1,.09+rand()*2.96,rand()*TAU,.96+rand()*.09)}else{q=n.p.clone().add(unit().multiplyScalar(Math.pow(rand(),.85)*(m==='synapse'?8:4.5)))}p.push(...q.toArray());const color=n.c.clone().multiplyScalar(.18+rand()*.40);c.push(...color.toArray());s.push(.22+rand()*.65)}cloud(p,c,s,.64)
}
const info={synapse:['01 / NEBULOSA','Synaptic Flow','Consciencia emergente'],cortex:['02 / CORTEX','Hemisferios vivos','La silueta de una corteza cerebral estilizada, construida con filamentos, pliegues y miles de partículas.'],cosmic:['03 / COSMIC MIND','Universo cognitivo','Cúmulos de conocimiento conectados por filamentos y corrientes de actividad.']};
function bridges(nodes){const core=nodes.slice(360);for(let i=0;i<core.length;i++){const a=core[i],b=core[(i+1)%core.length],p=curve(a.p,b.p,.72);linePath(p,a.c,b.c,.57,18,i*.22);if(i%2===0)moving.push({path:p,phase:i/core.length,speed:.16,c:a.c.clone().lerp(b.c,.5)});if(i%3===0){for(const side of [-1,1]){const n=nodes.slice(0,360).filter(n=>n.side===side).sort((x,y)=>x.p.distanceToSquared(a.p)-y.p.distanceToSquared(a.p))[i%4];const q=curve(n.p,a.p,1.3);linePath(q,n.c,a.c,.42,24,i*.22);moving.push({path:q,phase:rand(),speed:.10+rand()*.1,c:n.c.clone().lerp(a.c,.5)})}}}}
function sophon(){for(let k=0;k<4;k++){let a=null;for(let j=0;j<=144;j++){const v=j/144*TAU,r=57+k*3,p=vec(r*Math.cos(v),r*Math.sin(v)*Math.cos(k*1.03),r*Math.sin(v)*Math.sin(k*1.03));if(a)linePath(new THREE.LineCurve3(a,p),palette[k],palette[(k+3)%palette.length],.055,1,k);a=p}}}
let nucleus=null;
let quantumShells=[];
function nucleusField(){
 nucleus=new THREE.Group();nucleus.position.set(0,-2,0);quantumShells=[];
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},open:{value:0}},vertexShader:`varying vec3 v;varying vec3 n;varying vec3 eye;uniform float t;uniform float open;void main(){vec3 p=position;vec3 q=normalize(p);float fold=sin(q.x*5.+q.y*3.+t*.4)*sin(q.z*6.-t*.23);p*=1.+.035*fold+open*.12*fold;v=p;n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(p,1.);eye=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,fragmentShader:`varying vec3 v;varying vec3 n;varying vec3 eye;uniform float t;uniform float open;void main(){vec3 p=normalize(v);float rim=pow(1.-abs(dot(normalize(n),normalize(eye))),2.4);float a=atan(p.z,p.x),b=asin(clamp(p.y,-1.,1.));float w=sin(a*9.+sin(b*8.+t*.27)*2.);float veins=pow(.5+.5*w,16.)*pow(.5+.5*sin(b*14.+sin(a*5.)*2.-t*.18),3.);float fil=pow(.5+.5*sin(a*12.+b*8.+sin(b*9.-t*.3)*2.),24.);float pat=.5+.5*sin(a*3.+b*5.+sin(a*4.-t*.21)*1.5+t*.14);vec3 violet=vec3(.31,.17,.51),lilac=vec3(.46,.29,.61),rose=vec3(.53,.20,.38);vec3 c=mix(violet,lilac,smoothstep(.04,.62,pat));c=mix(c,rose,smoothstep(.58,1.,pat)*.68);gl_FragColor=vec4(c*.90*(.05+rim*.22+veins*.20+open*fil*.23),.025+rim*.095+veins*.07+open*.025);}`});
 nucleus.add(new THREE.Mesh(new THREE.SphereGeometry(7.5,48,36),material));animatedMaterials.push(material);
 // Continuous closed folds, not rigid electron rings. These are extensions of the same nucleus.
 for(let k=0;k<5;k++){const count=240,pts=[],colors=[];const col=new THREE.Color().setHSL(.73+k*.039,.46,.43);for(let j=0;j<=count;j++){let u=j/count*TAU;const r=7.6+1.4*Math.cos(3*u+k*.8);const q=vec(r*Math.cos(u),r*Math.sin(u),2.2*Math.sin(3*u+k*.9));q.applyEuler(new THREE.Euler(k*.52,k*.69,k*.31));pts.push(q);const c=col.clone().lerp(new THREE.Color(0xb28ac4),.24+.20*Math.sin(4*u+k));colors.push(c.r,c.g,c.b)}const geo=new THREE.BufferGeometry().setFromPoints(pts);geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));const mat=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.025,depthWrite:false,blending:THREE.AdditiveBlending});const line=new THREE.Line(geo,mat);nucleus.add(line);quantumShells.push({line,mat,k});}
 art.add(nucleus);
}
function peripheralGrowth(nodes){
 let local=91827;const rnd=()=>{local=(Math.imul(local,1664525)+1013904223)>>>0;return local/4294967296;};
 const randomDir=()=>{const z=rnd()*2-1,a=rnd()*TAU,r=Math.sqrt(1-z*z);return vec(r*Math.cos(a),r*Math.sin(a),z);};
 const pos=[],col=[],fade=[],phase=[],arc=[],growth=[];const tips=[],explorers=[];
 function fiber(a,b,c,alpha,p,terminal=0,g0=-1,g1=-1,steps=12){
  const mid=a.clone().lerp(b,.5).addScaledVector(randomDir(),a.distanceTo(b)*.18);
  const path=new THREE.QuadraticBezierCurve3(a,mid,b);let prev=path.getPoint(0);
  for(let j=1;j<=steps;j++){const u=j/steps,v=(j-1)/steps,next=path.getPoint(u);pos.push(...prev.toArray(),...next.toArray());col.push(c.r,c.g,c.b,c.r,c.g,c.b);fade.push(alpha*(1-v*terminal),alpha*(1-u*terminal));phase.push(p,p);arc.push(v,u);growth.push(g0<0?-1:g0+(g1-g0)*v,g0<0?-1:g0+(g1-g0)*u);prev=next;}
 }
 for(const side of [-1,1]){
  const center=vec(side*25,0,0);
  const outer=nodes.filter(n=>n.side===side).sort((a,b)=>b.p.distanceToSquared(center)-a.p.distanceToSquared(center)).slice(0,55);
  for(const n of outer){const outward=n.p.clone().sub(center).normalize();for(let j=0;j<2;j++){
   const dir=outward.clone().multiplyScalar(.85).addScaledVector(randomDir(),.58).normalize();
   const a=n.p.clone(),b=a.clone().addScaledVector(dir,4+rnd()*6);const p=rnd()*TAU;
   fiber(a,b,n.c,.24,p,.35);
   for(let k=0;k<2;k++){const branch=dir.clone().addScaledVector(randomDir(),.8).normalize();const c=b.clone().addScaledVector(branch,4+rnd()*7);fiber(b,c,n.c,.14,p+.6,.62);
    for(let z=0;z<2;z++){const end=c.clone().addScaledVector(branch.clone().addScaledVector(randomDir(),.85).normalize(),3+rnd()*6);fiber(c,end,n.c,.075,p+1.2,.96);tips.push({p:end,c:n.c,phase:p,side});}
   }
  }}
 }
 for(let i=0;i<tips.length;i+=3){const a=tips[i];let best=null,dist=100;for(let j=0;j<tips.length;j++){if(i===j)continue;const d=a.p.distanceToSquared(tips[j].p);if(d>4&&d<dist){dist=d;best=tips[j];}}if(best){const end=a.p.clone().lerp(best.p,.72);fiber(a.p,end,a.c,.07,a.phase,.85);}}
 // Sparse fourth- to sixth-order exploratory dendrites. Existing morphology stays intact.
 // New segments grow in successive waves; the smallest terminals almost dissolve into the vacuum.
 for(let i=0;i<tips.length;i+=10){
  const n=tips[i],center=vec(n.side*25,0,0),out=n.p.clone().sub(center).normalize();
  const color=n.c.clone().lerp(new THREE.Color(n.side<0?0x9b85bf:0xb39aab),.48);
  const ph=n.phase,dir=out.clone().addScaledVector(randomDir(),.38).normalize();
  const joint=n.p.clone().addScaledVector(dir,8+rnd()*6);
  fiber(n.p,joint,color,.105,ph,.45,0,.37,10);
  for(let j=0;j<2;j++){
   const branch=dir.clone().addScaledVector(randomDir(),.72).normalize();
   const fork=joint.clone().addScaledVector(branch,5+rnd()*4);
   fiber(joint,fork,color,.087,ph,.52,.37,.66,9);
   for(let k=0;k<2;k++){
    const fine=branch.clone().addScaledVector(randomDir(),.9).normalize();
    const end=fork.clone().addScaledVector(fine,3+rnd()*4.5);
    fiber(fork,end,color,.058,ph,.72,.66,.88,7);
    explorers.push({p:end,c:color,phase:ph,side:n.side,root:i});
    if(k===0){
     const hair=end.clone().addScaledVector(fine.clone().addScaledVector(randomDir(),.7).normalize(),2.5+rnd()*3);
     fiber(end,hair,color,.037,ph,.86,.88,1.,6);
    }
   }
  }
 }
 // Brief tentative crosslinks between nearby tips, never permanent bright bridges.
 const used=new Set();
 for(let i=0;i<explorers.length;i+=4){
  const a=explorers[i];let best=-1,dist=150;
  for(let j=0;j<explorers.length;j++){const b=explorers[j];if(i===j||a.root===b.root||a.side!==b.side)continue;const d=a.p.distanceToSquared(b.p);if(d>4&&d<dist){best=j;dist=d}}
  if(best<0)continue;const key=Math.min(i,best)+':'+Math.max(i,best);if(used.has(key))continue;used.add(key);
  const b=explorers[best],mid=a.p.clone().lerp(b.p,.5);
  fiber(a.p,mid,a.c,.055,a.phase,.40,.82,.99,8);
  fiber(b.p,mid,b.c,.055,b.phase,.40,.82,.99,8);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('growth',new THREE.Float32BufferAttribute(growth,1));g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('fade',new THREE.Float32BufferAttribute(fade,1));g.setAttribute('phase',new THREE.Float32BufferAttribute(phase,1));g.setAttribute('arc',new THREE.Float32BufferAttribute(arc,1));
 const mat=new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0}},vertexShader:`attribute float fade;attribute float phase;attribute float arc;attribute float growth;varying vec3 c;varying float f;varying float ph;varying float u;varying float depth;varying float gr;void main(){c=color;f=fade;ph=phase;u=arc;gr=growth;vec4 p=modelViewMatrix*vec4(position,1.);depth=-p.z;gl_Position=projectionMatrix*p;}`,fragmentShader:`uniform float t;varying vec3 c;varying float f;varying float ph;varying float u;varying float depth;varying float gr;void main(){float pulse=pow(.5+.5*sin(u*5.-t*.65+ph),5.);float distanceFade=1.-.6*smoothstep(100.,230.,depth);float mask=1.;float exploration=0.;if(gr>=0.){float life=fract(t*.028+ph*.15915);float reach=smoothstep(.03,.70,life);mask=(1.-smoothstep(reach-.035,reach+.025,gr))*(1.-smoothstep(.82,1.,life));exploration=exp(-pow(abs(gr-reach)*16.,2.))*mask;}gl_FragColor=vec4(c*(.55+.28*pulse+.30*exploration),f*distanceFade*(.66+.34*pulse)*mask);}`});art.add(new THREE.LineSegments(g,mat));animatedMaterials.push(mat);
}

// Sparse electrical influx: a visual metaphor for information entering the hemispheres.
// Compact luminous packets, no trailing filaments; absorption lights existing synapses.
function cosmicInflux(nodes){
 const starts=[],mids=[],ends=[],phases=[],colors=[],intensities=[],localP=[],localD=[],localPh=[],localC=[];
 const targets=nodes.filter(n=>n.side!==0&&n.p.length()>25);
 if(!targets.length)return;
 for(let i=0;i<10;i++){
  const side=i%2?-1:1, pool=targets.filter(n=>n.side===side&&Math.sign(n.p.x)===side);
  if(!pool.length)continue;
  const n=pool[(i*37+11)%pool.length],angle=i*2.399963;
  const start=vec(side*(76+8*Math.sin(angle)),43*Math.sin(angle),32*Math.cos(angle)-14);
  const mid=start.clone().lerp(n.p,.53).add(vec(0,8*Math.sin(angle*2),7*Math.cos(angle)));
  const c=new THREE.Color([0x9caec9,0xb3a3c6,0xc0ad9c,0x93abbc,0xb7afc9,0xa9bbc0][i%6]),ph=i/10;intensities.push([.63,.93,.49,.78,1.08][i%5]);
  starts.push(...start.toArray());mids.push(...mid.toArray());ends.push(...n.p.toArray());phases.push(ph);colors.push(...c.toArray());
  for(let j=0;j<lineP.length;j+=6){
   const ax=lineP[j],ay=lineP[j+1],az=lineP[j+2],bx=lineP[j+3],by=lineP[j+4],bz=lineP[j+5];
   const da=Math.hypot(ax-n.p.x,ay-n.p.y,az-n.p.z),db=Math.hypot(bx-n.p.x,by-n.p.y,bz-n.p.z);
   if(Math.min(da,db)>9)continue;
   localP.push(ax,ay,az,bx,by,bz);localD.push(da,db);localPh.push(ph,ph);localC.push(...c.toArray(),...c.toArray());
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(starts,3));g.setAttribute('intensity',new THREE.Float32BufferAttribute(intensities,1));g.setAttribute('mid',new THREE.Float32BufferAttribute(mids,3));g.setAttribute('target',new THREE.Float32BufferAttribute(ends,3));g.setAttribute('phase',new THREE.Float32BufferAttribute(phases,1));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 const mat=new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},pixel:{value:renderer.getPixelRatio()}},vertexShader:`attribute vec3 mid;attribute vec3 target;attribute float phase;attribute float intensity;uniform float t;uniform float pixel;varying float life;varying float ph;varying vec3 c;void main(){float age=fract(t*.043+phase);float u=clamp((age-.05)/.40,0.,1.);float k=u*u*(3.-2.*u);vec3 p=mix(mix(position,mid,k),mix(mid,target,k),k);life=intensity*smoothstep(.04,.11,age)*(1.-smoothstep(.46,.61,age));ph=phase;c=color;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(pixel*390./max(8.,-mv.z)*intensity,2.,12.)*(.92+.08*sin(t*4.+phase*20.));}`,fragmentShader:`uniform float t;varying float life;varying float ph;varying vec3 c;void main(){vec2 q=(gl_PointCoord-.5)*2.;float r=length(q);float a=atan(q.y,q.x);float mask=1.-smoothstep(.72,1.,r);float core=exp(-r*r*14.);float halo=exp(-r*r*4.);float electric=exp(-pow(abs(r-(.57+.10*sin(a*7.+t*4.+ph*12.)+.05*cos(a*13.-t*3.)))*19.,2.))*pow(.5+.5*cos(a*3.+t*2.),3.);vec3 light=mix(c,vec3(.76,.80,.85),core*.5);gl_FragColor=vec4(light*(.35+core*.55+electric*.42),life*mask*(halo*.32+core*.48+electric*.25));}`});
 const points=new THREE.Points(g,mat);points.frustumCulled=false;art.add(points);animatedMaterials.push(mat);
 const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(localP,3));lg.setAttribute('distanceFromNode',new THREE.Float32BufferAttribute(localD,1));lg.setAttribute('phase',new THREE.Float32BufferAttribute(localPh,1));lg.setAttribute('color',new THREE.Float32BufferAttribute(localC,3));
 const lm=new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0}},vertexShader:`attribute float distanceFromNode;attribute float phase;varying float dist;varying float ph;varying vec3 c;void main(){dist=distanceFromNode;ph=phase;c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform float t;varying float dist;varying float ph;varying vec3 c;void main(){float age=fract(t*.043+ph);float timeIn=clamp((age-.44)/.16,0.,1.);float wave=exp(-pow(abs(dist-timeIn*10.)/1.6,2.));float gate=smoothstep(.43,.46,age)*(1.-smoothstep(.58,.65,age));gl_FragColor=vec4(c*.8,wave*gate*(1.-smoothstep(6.,10.,dist))*.55);}`});
 art.add(new THREE.LineSegments(lg,lm));animatedMaterials.push(lm);
}
function build(m){nucleus=null;mode=m;seed=m==='synapse'?713:m==='cortex'?915:321;dispose(art);art=new THREE.Group();scene.add(art);moving=[];animatedMaterials=[];lineP.length=lineC.length=lineU.length=lineS.length=0;signals=null;starfield();const nodes=positionsFor(m);tissueDust(nodes,m);soma(nodes);const edges=connectNodes(nodes,m);dendrites(nodes,m);if(m==='cortex')corticalFolds();if(m==='synapse'){bridges(nodes);nucleusField();peripheralGrowth(nodes);}lineMesh();particles();if(m==='synapse')cosmicInflux(nodes);camera.position.set(m==='cortex'?22:0,m==='cortex'?29:10,m==='synapse'?145:154);controls.target.set(0,1,0);controls.update();bloom.strength=m==='synapse'?.68:m==='cortex'?.75:.85;document.body.dataset.mode=m;resize()}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.fov= w<h ? Math.min(95, 49*Math.max(1,h/w)*.85):49;camera.updateProjectionMatrix();renderer.setSize(w,h,false);composer.setSize(w,h);for(const mat of animatedMaterials)if(mat.uniforms.pixel)mat.uniforms.pixel.value=renderer.getPixelRatio()}
window.addEventListener('resize',resize);build('synapse');controls.saveState();let active=false,blend=0,tour=null,resetMotion=null;let opening=false;
function drawRegions(){for(const [key,p] of Object.entries(nexusRegions)){const el=document.getElementById(key);const v=art.localToWorld(p.clone()).project(camera);el.hidden=!active||opening||nexusFocused||v.z>1;el.style.left=Math.max(12,Math.min(88,(v.x+1)*50))+'%';el.style.top=Math.max(14,Math.min(80,(1-v.y)*50))+'%';}}
function toggle(){active=!active;controls.autoRotate=!active;document.body.dataset.sophia=active?'active':'idle';}
let down=null,lastTap=0,timer=null;canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,id:e.pointerId}});canvas.addEventListener('pointercancel',()=>down=null);canvas.addEventListener('pointerup',e=>{if(!down||down.id!==e.pointerId||Math.hypot(e.clientX-down.x,e.clientY-down.y)>9||opening||nexusFocused){down=null;return}down=null;const now=performance.now();if(now-lastTap<300){clearTimeout(timer);lastTap=0;camera.position.set(0,10,145);controls.target.set(0,1,0);controls.update();return}lastTap=now;const p=nucleus.getWorldPosition(new THREE.Vector3()).project(camera);if(Math.hypot(e.clientX-(p.x+1)*canvas.clientWidth/2,e.clientY-(1-p.y)*canvas.clientHeight/2)<Math.max(30,canvas.clientHeight*.065))timer=setTimeout(toggle,300);});
for(const key of ['mercury','neo'])document.getElementById(key).onclick=async()=>{if(opening)return;opening=true;try{if(await navigateTo(key))window.eveOpen(key)}finally{opening=false}};window.eveReturn=()=>navigateTo(null);window.eveActivate=()=>{if(!active)toggle()};
const nexusRegions={mercury:vec(-23,19,12),neo:vec(23,19,12)};
const nexusColors={mercury:0xd1b18d,neo:0xa0c7b1};
let nexusMotion=null,nexusGroup=null,nexusPulse=null,nexusOrb=null,nexusFlow=null,nexusActivationStart=0,nexusReturnRotate=true,nexusFocused=false;
function clearNexus(){if(nexusGroup){dispose(nexusGroup);nexusGroup=null;nexusPulse=null;nexusOrb=null;nexusFlow=null}}
function illuminateRegion(key,point=null){
 clearNexus();if(!nexusRegions[key])return;
 const p=point||nexusRegions[key];nexusActivationStart=performance.now();nexusGroup=new THREE.Group();scene.add(nexusGroup);
 const c=new THREE.Color(nexusColors[key]);
 const positions=[],arcs=[],phases=[],weights=[],distance=[];
 let seed=12743+Object.keys(nexusRegions).indexOf(key)*373;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const direction=()=>{const z=rnd()*2-1,a=rnd()*TAU,r=Math.sqrt(1-z*z);return vec(r*Math.cos(a),r*Math.sin(a),z)};
 function fiber(a,b,phase,strength,offset=0,span=1){
  const mid=a.clone().lerp(b,.5).addScaledVector(direction(),a.distanceTo(b)*.13);
  const path=new THREE.QuadraticBezierCurve3(a,mid,b);let prev=path.getPoint(0);
  for(let j=1;j<=16;j++){const u=j/16,next=path.getPoint(u);positions.push(...prev.toArray(),...next.toArray());arcs.push(offset+span*(j-1)/16,offset+span*u);phases.push(phase,phase);weights.push(strength,strength);distance.push(prev.distanceTo(p),next.distanceTo(p));prev=next}
 }
 // No luminous sphere: an open, irregular soma traced by thin membrane filaments.
 for(let k=0;k<4;k++){let prev=null;const tilt=new THREE.Euler(k*.57,k*.83,k*.35);const phase=rnd();
  for(let i=0;i<=48;i++){const a=i/48*TAU,r=1.65+.24*Math.sin(a*5+k)+.12*Math.cos(a*3+k*.8);const q=vec(r*Math.cos(a),r*Math.sin(a),.31*Math.sin(a*4+k)).applyEuler(tilt).add(p);if(prev){positions.push(...prev.toArray(),...q.toArray());arcs.push((i-1)/48,i/48);phases.push(phase,phase);weights.push(.85,.85);distance.push(prev.distanceTo(p),q.distanceTo(p))}prev=q}
 }
 for(let i=0;i<13;i++){
  const theta=i*2.39996323,z=1-2*(i+.5)/13,r=Math.sqrt(1-z*z),dir=vec(r*Math.cos(theta),r*Math.sin(theta),z);
  const start=p.clone().addScaledVector(dir,1.5),joint=p.clone().addScaledVector(dir,4.1+rnd()*2.2);
  const phase=rnd();fiber(start,joint,phase,.86,0,.4);
  for(let j=0;j<3;j++){const branch=dir.clone().addScaledVector(direction(),.55+rnd()*.55).normalize();const tip=joint.clone().addScaledVector(branch,3.8+rnd()*3.4);fiber(joint,tip,phase,.65,.4,.32);
   for(let k=0;k<2;k++){const v=branch.clone().addScaledVector(direction(),.7).normalize();fiber(tip,tip.clone().addScaledVector(v,2+rnd()*3),phase,.40,.72,.28)}
  }
 }
 // Reuse actual nearby segments from the existing procedural neural network.
 // Select only local segments, retaining their original phase and arc coordinates.
 const radius=16;for(let i=0;i<lineP.length;i+=6){const ax=lineP[i],ay=lineP[i+1],az=lineP[i+2],bx=lineP[i+3],by=lineP[i+4],bz=lineP[i+5];const dx=(ax+bx)*.5-p.x,dy=(ay+by)*.5-p.y,dz=(az+bz)*.5-p.z,dist=Math.hypot(dx,dy,dz);if(dist>radius)continue;const j=i/3;positions.push(ax,ay,az,bx,by,bz);arcs.push(lineU[j]||0,lineU[j+1]||0);const phase=(lineS[j]||0)*.15915;phases.push(phase,phase);const w=.68*(1-dist/radius);weights.push(w,w);distance.push(Math.hypot(ax-p.x,ay-p.y,az-p.z),Math.hypot(bx-p.x,by-p.y,bz-p.z))}
 // Incoming axons converge on the focus before the dendritic wave expands.
 for(let i=0;i<4;i++){const dir=direction();const a=p.clone().addScaledVector(dir,24+i*2),b=p.clone().addScaledVector(dir,1.3);fiber(a,b,rnd(),.77,0,1)}
 const g=new THREE.BufferGeometry();g.setAttribute('radial',new THREE.Float32BufferAttribute(distance,1));g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('arc',new THREE.Float32BufferAttribute(arcs,1));g.setAttribute('phase',new THREE.Float32BufferAttribute(phases,1));g.setAttribute('weight',new THREE.Float32BufferAttribute(weights,1));
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},age:{value:0},base:{value:c}},vertexShader:`attribute float arc;attribute float phase;attribute float weight;attribute float radial;varying float u;varying float ph;varying float w;varying float rad;void main(){u=arc;ph=phase;w=weight;rad=radial;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform float t;uniform float age;uniform vec3 base;varying float u;varying float ph;varying float w;varying float rad;void main(){float d=abs(fract(u-t*.52+ph+.5)-.5);float pulse=exp(-d*d*155.);float incoming=exp(-pow(abs(rad-(24.-age*34.))/3.2,2.))* (1.-smoothstep(.72,.96,age));float wave=exp(-pow(abs(rad-max(0.,age-.48)*17.)/3.,2.))*smoothstep(.42,.60,age)*(1.-smoothstep(1.7,2.8,age));float gate=smoothstep(.35,.95,age);float activation=max(incoming,wave);float hue=fract(ph+u*.44+t*.045+rad*.025);vec3 spectrum=.5+.5*cos(6.2831853*(hue+vec3(0.,.666667,.333333)));vec3 col=mix(base*.52,spectrum*.78,.27+.57*max(pulse,activation));gl_FragColor=vec4(col*(.40+.8*pulse+.65*activation),clamp(w*(gate*(.16+.50*pulse)+activation*.68),0.,.90));}`});
 nexusPulse=new THREE.LineSegments(g,mat);nexusGroup.add(nexusPulse);
 // An energized translucent soma, with a structured membrane rather than a white light.
 const orbMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},age:{value:0},base:{value:c}},vertexShader:`varying vec3 q;varying vec3 normalView;varying vec3 eye;void main(){q=normalize(position);normalView=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);eye=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,fragmentShader:`varying vec3 q;varying vec3 normalView;varying vec3 eye;uniform float t;uniform float age;uniform vec3 base;void main(){float a=atan(q.z,q.x),b=asin(clamp(q.y,-1.,1.));float rim=pow(1.-abs(dot(normalize(normalView),normalize(eye))),2.1);float mesh=pow(.5+.5*sin(a*8.+sin(b*5.+t*.8)*2.),18.)*pow(.5+.5*cos(b*9.-t*.7),4.);float wave=pow(.5+.5*sin(b*14.+a*3.-t*3.),12.);float h=.5+.5*sin(a*2.+b*4.+t*.6);vec3 tint=mix(base*.53,mix(vec3(.32,.23,.55),vec3(.51,.25,.42),h),.55);float onset=.35+.65*smoothstep(.08,.38,age);float breath=.87+.13*sin(t*2.7);float ignition=exp(-pow(abs(age-.72)*2.5,2.));float veins=max(mesh,wave*.65);gl_FragColor=vec4(tint*(.52+rim*.64+veins*.85+ignition*.22),onset*breath*(.13+rim*.23+veins*.36));}`});
 nexusOrb=new THREE.Mesh(new THREE.SphereGeometry(point?2.45:key==='omen'?3.0:3.25,32,24),orbMat);nexusOrb.position.copy(p);nexusOrb.renderOrder=4;nexusGroup.add(nexusOrb);
 // Connect the soma to actual nearby network vertices, with visible packets flowing both ways.
 const candidates=[];for(let i=0;i<lineP.length;i+=6){const v=vec(lineP[i],lineP[i+1],lineP[i+2]),d=v.distanceTo(p);if(d>5&&d<19)candidates.push({v,d})}candidates.sort((a,b)=>a.d-b.d);
 const chosen=[];for(const x of candidates){if(chosen.every(y=>y.distanceTo(x.v)>4.1)){chosen.push(x.v);if(chosen.length===10)break}}
 const from=[],to=[],mid=[],phs=[],cols=[],links=[],linkArc=[],linkColors=[];
 for(let i=0;i<chosen.length;i++){const end=chosen[i],dir=end.clone().sub(p).normalize(),start=p.clone().addScaledVector(dir,point?2.1:2.7),bend=start.clone().lerp(end,.5).addScaledVector(direction(),1.1);const path=new THREE.QuadraticBezierCurve3(start,bend,end),tone=c.clone().lerp(new THREE.Color([0x998ccf,0xb6a0d4,0x88afc5,0xc0a1b6][i%4]),.62);let prev=start;
 for(let j=1;j<=20;j++){const v=path.getPoint(j/20);links.push(...prev.toArray(),...v.toArray());linkArc.push((j-1)/20,j/20);linkColors.push(...tone.toArray(),...tone.toArray());prev=v}
 for(let k=0;k<2;k++){from.push(...(k?end:start).toArray());to.push(...(k?start:end).toArray());mid.push(...bend.toArray());phs.push((i*.173+k*.47)%1);cols.push(...tone.toArray())}}
 const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(links,3));lg.setAttribute('color',new THREE.Float32BufferAttribute(linkColors,3));const lm=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.48,depthWrite:false,blending:THREE.AdditiveBlending});const ls=new THREE.LineSegments(lg,lm);ls.renderOrder=3;nexusGroup.add(ls);
 const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.Float32BufferAttribute(from,3));fg.setAttribute('destination',new THREE.Float32BufferAttribute(to,3));fg.setAttribute('bend',new THREE.Float32BufferAttribute(mid,3));fg.setAttribute('phase',new THREE.Float32BufferAttribute(phs,1));fg.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
 const fm=new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},pixel:{value:renderer.getPixelRatio()}},vertexShader:`attribute vec3 destination;attribute vec3 bend;attribute float phase;uniform float t;uniform float pixel;varying vec3 c;varying float a;void main(){float u=fract(t*.85+phase);vec3 p=mix(mix(position,bend,u),mix(bend,destination,u),u);a=smoothstep(0.,.10,u)*(1.-smoothstep(.88,1.,u));c=color;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(290.*pixel/max(8.,-mv.z),2.,6.);}`,fragmentShader:`varying vec3 c;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float f=exp(-r*r*5.)*(1.-smoothstep(.70,1.,r));gl_FragColor=vec4(c*.95,f*a*.82);}`});nexusFlow=new THREE.Points(fg,fm);nexusFlow.frustumCulled=false;nexusFlow.renderOrder=5;nexusGroup.add(nexusFlow);


 if(key==='omen'&&!point){const z=p.clone().add(vec(0,0,8));const l=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([vec(0,5,0),vec(5,0,0),vec(0,-5,0),vec(-5,0,0)]),new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.65,depthWrite:false}));l.position.copy(z);nexusGroup.add(l)}
}
function navigateTo(key){if(tour)return Promise.resolve(false);if(nexusMotion){nexusMotion.done(false);nexusMotion=null}resetMotion=null;if(!nexusFocused)nexusReturnRotate=controls.autoRotate;controls.autoRotate=false;controls.enabled=false;const p=nexusRegions[key]||vec(0,1,0);const to=key==='omen'?vec(0,6,69):key?p.clone().add(vec(p.x<0?-12:12,7,67)):vec(0,10,145);if(key){nexusFocused=true;illuminateRegion(key)}else clearNexus();return new Promise(done=>{nexusMotion={from:camera.position.clone(),target:controls.target.clone(),to,focus:p.clone(),start:performance.now(),duration:matchMedia('(prefers-reduced-motion: reduce)').matches?30:key?2450:1100,travel:key?1650:1100,done,key}})}
// Stable symbolic micro-regions within each module, with distinct focus for every detail.
const microKeys={mercury:['bitcoin','ventures'],neo:['identity','commands','resources','operations']};
function focusPoint(key,p,distance=44){if(tour)return Promise.resolve(false);if(nexusMotion){nexusMotion.done(false);nexusMotion=null}resetMotion=null;if(!nexusFocused)nexusReturnRotate=controls.autoRotate;controls.autoRotate=false;controls.enabled=false;nexusFocused=true;illuminateRegion(key,p);const to=p.clone().add(vec(p.x<0?-5:5,3,distance));return new Promise(done=>{nexusMotion={from:camera.position.clone(),target:controls.target.clone(),to,focus:p.clone(),start:performance.now(),duration:matchMedia('(prefers-reduced-motion: reduce)').matches?30:2100,travel:1450,done,key}})}
window.sophonDetail=(key,section)=>{const a=microKeys[key]||[],i=Math.max(0,a.indexOf(section)),p=nexusRegions[key];if(!p)return Promise.resolve(false);const theta=i*TAU/Math.max(a.length,1)-Math.PI/2;const q=p.clone().add(vec(5.5*Math.cos(theta),5.5*Math.sin(theta),2.5+2*Math.sin(theta*2)));return focusPoint(key,q,44)};
window.sophonFocusModule=key=>navigateTo(key);
window.sophonNavigate=navigateTo;window.sophonReturn=()=>navigateTo(null);
function advanceNexus(now){if(nexusPulse){nexusPulse.material.uniforms.t.value=now*.001;nexusPulse.material.uniforms.age.value=Math.max(0,(now-nexusActivationStart)*.001);}if(nexusFlow)nexusFlow.material.uniforms.t.value=Math.max(0,(now-nexusActivationStart)*.001);if(nexusOrb){nexusOrb.material.uniforms.t.value=now*.001;nexusOrb.material.uniforms.age.value=Math.max(0,(now-nexusActivationStart)*.001);nexusOrb.rotation.y=now*.00035;}if(!nexusMotion)return;const m=nexusMotion,u=Math.min(1,(now-m.start)/m.duration),v=Math.min(1,(now-m.start)/Math.min(m.travel||m.duration,m.duration)),k=v*v*(3-2*v);camera.position.lerpVectors(m.from,m.to,k);controls.target.lerpVectors(m.target,m.focus,k);if(u===1){nexusMotion=null;controls.enabled=true;if(!m.key){controls.autoRotate=nexusReturnRotate;nexusFocused=false}m.done(true)}}

let activity=.12;function animate(now){requestAnimationFrame(animate);if(document.hidden){last=now;return}const dt=Math.min(.05,(now-last)/1000);last=now;if(!paused){activity=.18+.10*Math.sin(time*.7);time+=dt;}if(resetMotion){const m=resetMotion;m.elapsed+=dt;const u=Math.min(1,m.elapsed/.65),k=u*u*(3-2*u);camera.position.lerpVectors(m.from,vec(0,10,145),k);controls.target.lerpVectors(m.target,vec(0,1,0),k);if(u===1){controls.autoRotate=m.rotate;resetMotion=null}}advanceNexus(now);controls.update();blend+=(Number(active)-blend)*(1-Math.exp(-dt*5));fogMat.uniforms.t.value=time;bg.rotation.y=controls.getAzimuthalAngle()*.035;for(const m of animatedMaterials)m.uniforms.t.value=time;if(signals){const a=signals.geometry.getAttribute('position'),col=signals.geometry.getAttribute('color');for(let i=0;i<signalData.length;i++){const s=signalData[i],u=(time*s.speed+s.phase)%1,v=s.path.getPoint(u),fade=Math.min(1,u/.08,(1-u)/.08);a.setXYZ(i,v.x,v.y,v.z);col.setXYZ(i,s.c.r*fade,s.c.g*fade,s.c.b*fade)}a.needsUpdate=true;col.needsUpdate=true}if(nucleus){nucleus.rotation.y=time*.12;nucleus.scale.setScalar(1+.022*Math.sin(time*.85));nucleus.children[0].material.uniforms.open.value=blend;for(const q of quantumShells){const u=blend*blend*(3-2*blend);q.line.scale.set(1+u*(.24+q.k*.09),1+u*(.16+q.k*.07),1+u*(.35+q.k*.11));q.line.rotation.set(u*.23*Math.sin(time*.24+q.k),u*(q.k*.19+time*.045),u*.17*Math.cos(time*.21+q.k));q.mat.opacity=(.025+u*.16)*.90;}}art.scale.setScalar(1+.012*Math.sin(time*.65));bloom.strength=.62+activity*.28;drawRegions();composer.render();if(++rendered===2)document.body.dataset.ready='true';frames++;if(now-stamp>1000){frames=0;stamp=now}}
requestAnimationFrame(animate);