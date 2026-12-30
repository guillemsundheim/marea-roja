// Superficie del mar: malla polar centrada en la camara (hasta el horizonte) + cinta densa pegada a la costa,
// con un unico shader. La cinta lleva las rompientes y la resaca, que necesitan vertices cada ~40 cm.
import * as THREE from 'three';
import { MOVIL } from '../../core/device.js';
import { WAVES_GLSL, NW } from './waves.js';
import { MAP, TILE } from './bake.js';
import { BOUNDS, COSTA, DEF } from '../../core/track.js';
import { costaUniform } from '../../core/costa.js';

const LOW = ['movil', 'baja'];
/** Franja de x con rompientes y resaca (DEF.mar.cinta). */
const [CX0, CX1] = DEF.mar?.cinta ?? [-720, 720], RIB = { x0: CX0, x1: CX1, chunk: MOVIL ? 144 : 72, o0: -17, o1: 74 };
const f = (x) => { const s = String(x); return /[.e]/.test(s) ? s : s + '.0'; }, e = (x) => (Number.isInteger(x) ? x + '.' : String(x));

const COMMON = /* glsl */`
uniform sampler2D uSdf, uHeight;
vec4 shoreMap(vec2 p){ vec4 m=texture2D(uSdf,(p-vec2(${f(MAP.x0)},${f(MAP.z0)}))/vec2(${f(MAP.w)},${f(MAP.h)}));
  m.x=mix(m.x,max(m.x,110.),smoothstep(-20.,40.,max(p.x-${e(BOUNDS.maxX)},${e(BOUNDS.minX)}-p.x))); return m; }  // fuera del mapa la costa lejana es del terreno
float bedH(vec2 p){ return texture2D(uHeight,(p-vec2(${f(MAP.x0)},${f(MAP.z0)}))/vec2(${f(MAP.w)},${f(MAP.h)})).r; }
/* Cuanto mar de fondo queda a distancia D de la costa */
float swellAtt(float D,float rock){ return mix(.08+.92*smoothstep(4.,55.,D),.3+.7*smoothstep(0.,22.,D),rock)*smoothstep(-5.,2.,D); }
bool inRibbon(vec2 p){ float o=p.y-coastZ(p.x); return ${RIB.x0 === -RIB.x1 ? `abs(p.x)<${f(RIB.x1 - 3)}` : `p.x>${f(RIB.x0 + 3)}&&p.x<${f(RIB.x1 - 3)}`}&&o<${f(RIB.o1 - 4)}; }   // solape para que no asomen grietas
`;

const VS = /* glsl */`
${WAVES_GLSL}
${COMMON}
uniform sampler2D uFoam; uniform vec2 uGrid; uniform float uNear2; uniform vec3 uSkyE;
#if SKY==1
uniform sampler2D uSky;
#endif
varying vec3 vW; varying vec4 vP; varying vec3 vS; varying vec3 vSkyE;
void main(){
#ifdef RIBBON
  vec2 p=vec2(position.x+modelMatrix[3].x,0.); p.y=coastZ(p.x)+position.z; float cut=2.5;
#else
  vec2 p=uGrid+position.xz; float cut=max(2.5,length(position.xz)*.07);
#endif
  vec4 m=shoreMap(p); float D=m.x, rock=m.w; vec2 dir=normalize(m.yz+vec2(0.,1e-4));
  float att=swellAtt(D,rock);
  vec3 d=att>.001?gerstner(p,cut)*att:vec3(0.);
  float slope=0.,crest=0.,bias=0.;
  if(D<95.&&D>-3.){
    float e=.22; Shore a=shoreWave(p.x,D-e,rock), b=shoreWave(p.x,D+e,rock), c=shoreWave(p.x,D,rock);
    d.y+=c.h; d.xz-=dir*c.lean; crest=c.H*c.f;
    // borboton: la espuma rota no es un tubo liso
    float lump=(textureLod(uFoam,vec2(p.x/6.1,D/9.+c.n*.31),2.).b-.5)*1.5+(textureLod(uFoam,vec2(p.x/2.3,D/3.+c.n*.17),1.).b-.5)*.6;
    float lk=c.br*c.f*c.H*.75; d.y+=lump*lk; d.xz-=dir*lump*lk*.7;
    slope=(b.h-a.h)/max(2.*e-(b.lean-a.lean),.28);
  }
  float y=d.y;
#ifdef RIBBON
  if(D<9.){
    vec4 s=swash(p.x,-D,rock); float t=s.x+D;
    if(D<0.){ float h=max(bedH(p),0.); y=max(h+(t>0.?swashThick(t,s.y):0.)+.012,y); bias=.10; }
    else y+=swashThick(t,s.y)*smoothstep(9.,0.,D);
  }
#endif
  vec3 w=vec3(p.x+d.x,y,p.y+d.z);
#if SKY==1
  // irradiancia del cielo sobre un plano horizontal, de las mips del equirect
  vSkyE=1.5708*(textureLod(uSky,vec2(.12,.70),6.).rgb+textureLod(uSky,vec2(.62,.70),6.).rgb*.8+textureLod(uSky,vec2(.37,.72),6.).rgb*.7)*.8;
#else
  vSkyE=uSkyE;
#endif
  vW=w; vP=vec4(p,D,rock); vS=vec3(dir*slope,crest);
  vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v;
  gl_Position.z-=uNear2*bias/max(gl_Position.w,.2);
  gl_Position.z=min(gl_Position.z,gl_Position.w*.9999995); // mas alla del plano lejano: se pega a el
}`;

const FS = /* glsl */`
precision highp sampler2DArray;
${WAVES_GLSL}
${COMMON}
uniform sampler2DArray uDetail; uniform sampler2D uFoam, uRip; uniform vec4 uRipC;
uniform float uT, uPix, uSub; uniform vec3 uSun, uSunE; uniform vec2 uRes; uniform mat4 uInvP, uView; uniform mat4 uCamW;
uniform float uHasObs; uniform vec2 uWet; uniform sampler2D uObs; uniform vec4 uObsR;
#ifdef HAS_DEPTH
uniform highp sampler2D uDepth;
#endif
#ifdef HAS_COLOR
uniform sampler2D uColor;
#endif
#if SKY==1
uniform sampler2D uSky;
#elif SKY==2
uniform samplerCube uSky;
#endif
uniform float uSkyMip;
varying vec3 vW; varying vec4 vP; varying vec3 vS; varying vec3 vSkyE;
#define PI 3.14159265
FOG_CHUNK
SHADOW_CHUNK
SKY_CHUNK

vec3 sky(vec3 d,float r){
#if SKY==1
  return textureLod(uSky,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),r*uSkyMip).rgb;
#elif SKY==2
  return textureLod(uSky,d,r*uSkyMip).rgb;
#else
  float mu=max(dot(d,uSun),0.); float h=pow(1.-max(d.y,0.),5.);
  return mix(vec3(.16,.30,.52),mix(vec3(.62,.60,.58),vec3(1.5,.85,.42),pow(mu,3.)),h)+vec3(1.,.6,.3)*(.35*pow(mu,8.)+.8*pow(mu,60.));
#endif
}
vec4 det(vec2 uv,float fr){ fr=mod(fr,${TILE.F}.); float a=floor(fr), b=a>${TILE.F - 2}.5?0.:a+1.; return mix(texture(uDetail,vec3(uv,a)),texture(uDetail,vec3(uv,b)),fr-a); }
/* Capa de detalle girada y reescalada; el ritmo sigue la dispersion en aguas profundas */
void layer(vec2 p,vec2 r,float size,float rate,float amp,inout vec2 s,inout float var){
  mat2 R=mat2(r.x,r.y,-r.y,r.x); vec4 t=det(R*p/size,uT*rate);
  s+=amp*(t.xy*R); var+=amp*amp*max(t.z-dot(t.xy,t.xy),0.);
}
float foamMask(vec2 p,float cov,float fw,out float hi){
  // dos escalas de encaje; el umbral baja con la cobertura y de lejos se promedia
  vec4 a=texture2D(uFoam,p/8.3), b=texture2D(uFoam,p.yx*vec2(1.,-1.)/2.9+.3), c=texture2D(uFoam,p/23.+.7);
  float h=clamp(a.r*.70+b.r*.34+b.g*.22+(c.b-.5)*.5,0.,1.);
  hi=clamp(b.a*.5+a.r*.45+(c.b-.35)*.6,0.,1.);
  float th=1.-cov, sharp=smoothstep(th,th+mix(.24,.46,cov),h*(.72+.55*cov)+cov*.12);
  return mix(sharp,cov*cov*(1.3-.42*cov),smoothstep(.25,2.2,fw))*smoothstep(0.,.05,cov);
}
// capas giradas y de tamano no multiplo: alineadas se veia la cuadricula del azulejo
float foamH(vec2 p){ return texture2D(uFoam,p/3.4+.2).b*.75+texture2D(uFoam,mat2(.83,.557,-.557,.83)*p/1.93).b*.5+texture2D(uFoam,mat2(.42,-.907,.907,.42)*p/.87).b*.22; }
void main(){
  vec2 p=vP.xy; float D=vP.z, rock=vP.w;
#ifndef RIBBON
  if(D<-12.||inRibbon(p)) discard;
#endif
  vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; bool under=!gl_FrontFacing;
  float fw=dist*uPix/max(abs(V.y),.03), fwc=min(fw,dist*uPix*12.);   // huella del pixel (m)
  float land=smoothstep(1.5,-1.,D);                                     // zona de resaca

  // ------------------------------------------------ pendientes
  float var=.0006, jac=0.; vec2 s=vec2(0.);
  float att=swellAtt(D,rock);
  vec4 g1=texture2D(uFoam,p/410.+uT*vec2(-.0009,-.0021)), g2=texture2D(uFoam,p/97.+uT*vec2(.004,-.009)+.4);
  float gust=smoothstep(.32,.68,g1.b*.65+g2.b*.35);          // rachas: manchas de rizado
  if(att>.002){ float v2=0.; s=gerstnerSlope(p,fwc*1.6,v2,jac)*att; var+=v2*att*att; }
  float da=mix(.30,1.,smoothstep(-1.,40.,D))*(1.-land*.85);
  float hf=mix(.55,1.35,gust)*da;
  layer(p,vec2(.94,-.342),117.,3.66,.62*da,s,var);
  layer(p,vec2(.82,.572),21.,8.65,.80*da,s,var);
  layer(p,vec2(.966,-.259),4.9,17.9,.92*hf,s,var);
  if(dist<70.){ float v2=0.; vec2 s2=vec2(0.); layer(p,vec2(.6,.8),1.37,33.8,1.05*hf,s2,v2); 
#ifndef LOWQ
    if(dist<28.){ float v3=0.; vec2 s3=vec2(0.); layer(p,vec2(-.28,.96),.41,46.,.75*hf,s3,v3); s2+=s3*smoothstep(28.,10.,dist); }
#endif
    float k=smoothstep(70.,25.,dist); s+=s2*k; var+=mix(.012,v2,k); } else var+=.012*hf;
  s+=vS.xy;
  float rfoam=0.;
  if(uRipC.w>.5){ vec2 u=(p-uRipC.xy)*uRipC.z+.5; if(all(greaterThan(u,vec2(.02)))&&all(lessThan(u,vec2(.98)))){
    float e=.00390625; vec4 c=texture2D(uRip,u); rfoam=c.b;
    s+=vec2(texture2D(uRip,u+vec2(e,0.)).r-texture2D(uRip,u-vec2(e,0.)).r,texture2D(uRip,u+vec2(0.,e)).r-texture2D(uRip,u-vec2(0.,e)).r)*1.52; } }
  vec3 N=normalize(vec3(-s.x,1.,-s.y)); if(under) N=-N;

  // ------------------------------------------------ espuma
  float cov=0., thick=9.; vec4 sw=vec4(0.); float cover=1., edge=0., wet=0., fresh=0.; vec2 fp=p;
  float L=p.x;
  if(D<95.){
    vec4 mp=shoreMap(p); vec2 dir=mp.yz;
    Shore w=shoreWave(L,D,rock);
    float br=w.br, brk=smoothstep(w.Db+2.,w.Db-4.,D)*(1.-rock);
    float age=w.q>0.?w.q*T_SHORE:(w.q+1.)*T_SHORE;
    float ampP=w.q>0.?w.amp:shoreAmp(L,w.n-1.), DbP=mix(9.,27.,ampP), brP=smoothstep(DbP+1.,DbP-5.,D)*(1.-rock);
    float nz=g2.b;
    float roll=br*smoothstep(-2.6,-1.3,w.delta+(texture2D(uFoam,p/5.).b-.5)*1.5+(texture2D(uFoam,p/19.+w.n*.13).b-.5)*3.)*smoothstep(5.5,.3,w.delta);
    float lip=smoothstep(w.Db+7.,w.Db+1.,D)*smoothstep(-.9,-.1,w.delta)*smoothstep(1.4,.2,w.delta)*(1.-rock)*smoothstep(.35,.7,texture2D(uFoam,vec2(L/23.,w.n*.37)).b+.12);
    float trail=brP*(exp(-age/1.05)*mix(.58,.80,ampP)+.30*exp(-age/7.)*smoothstep(19.,6.,D));
    // restos de espuma de la ola anterior que la siguiente levanta en su cara
    float face=smoothstep(w.Db+16.,w.Db+3.,D)*smoothstep(-5.5,-1.,w.delta)*smoothstep(2.5,0.,w.delta)*(1.-rock);
    trail=max(trail,face*(.24+.30*texture2D(uFoam,vec2(L/7.,D/19.+w.n*.21)).b));
    // el frente llega macizo; por detras la espuma se desgarra en vetas que apuntan al mar
    if(D<30.&&rock<1.){
      float ve=texture2D(uFoam,vec2(L/8.3+w.n*.37,(D+age*1.1)/17.)).b*.62+texture2D(uFoam,p/3.9+.13).b*.38;
      float cap=mix(1.4,.40+.46*smoothstep(.36,.66,ve),max(smoothstep(.5,2.8,w.delta),smoothstep(-.8,-2.4,w.delta))*smoothstep(30.,18.,D)*(1.-rock));
      roll=min(roll,cap); trail=min(trail,cap);
    }
    cov=max(max(roll*(.80+.5*texture2D(uFoam,p/3.3).b),lip*.8),trail);
    // la espuma vieja se estira hacia el mar con la corriente de retorno
    fp+=dir*(age*.55+vW.y*1.3)*(1.-rock);   // y sube con la cara de la ola para no estirarse
    // roca: batiente que sube y baja con cada ola
    float surge=.5+.5*sin((uShoreP+shoreJit(L)*2.)*6.2832*.5+L*.05);
    float n7=texture2D(uFoam,p/13.+vec2(0.,uT*.01)).b, n8=texture2D(uFoam,p/41.).b;
    float rk=smoothstep(2.+6.*surge,.0,D+(n7-.5)*9.)*(.38+.5*surge+(n8-.5)*.9)+.34*smoothstep(20.,2.,D+(nz-.5)*18.);
    cov=mix(cov,max(cov,rk),rock);
  }
  // borreguillos en mar abierto, donde la racha aprieta
  float wc=smoothstep(.15,.33,jac*att+(texture2D(uFoam,p/37.+uT*vec2(-.004,-.012)).b-.5)*.42+(texture2D(uFoam,p/9.).b-.5)*.12)*smoothstep(.32,.85,gust)*smoothstep(20.,60.,D);
  cov*=mix(1.,.62+.76*texture2D(uFoam,p/17.+.13).b,smoothstep(22.,8.,D));             // claros y corros
  cov=max(cov,max(wc*1.2-.36,0.)); cov=max(cov,rfoam);
  // obstaculos (pilares, pantalanes): anillo de espuma que respira
  if(uHasObs>.5){ vec2 u=(p-uObsR.xy)*uObsR.zw; if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){ float o=(1.-texture2D(uObs,u).r)*8.;
    float sg=.5+.5*sin(uT*1.35+p.x*.12); cov=max(cov,smoothstep(1.6+1.5*sg,.05,o+(g2.b-.5)*1.5)*.95); cov=max(cov,.42*smoothstep(5.,1.,o+(texture2D(uFoam,p/19.).b-.5)*5.)); } }

  // ------------------------------------------------ profundidad y lo que hay detras
  vec2 suv=gl_FragCoord.xy/uRes, ru=suv; float bed=bedH(p); float depthV=max(vW.y-bed,0.02);
  float path=depthV/max(V.y*.75+.25,.2); vec3 bedP=vW-V*(depthV/max(V.y,.05));
#ifdef HAS_DEPTH
  {
    float z=texture2D(uDepth,suv).r; vec4 q=uInvP*vec4(suv*2.-1.,z*2.-1.,1.); vec3 sp=(uCamW*vec4(q.xyz/q.w,1.)).xyz;
    float th=max(dot(vW-sp,V),0.); if(z>.99999999) th=200.;
    // cuerpos que cortan el agua: anillo de contacto
    if(D>4.){ float cv=vW.y-sp.y; float expected=depthV/max(V.y,.05); cov=max(cov,smoothstep(.55,.0,th)*step(th,expected*.7)*.8*smoothstep(260.,120.,dist)); }
    thick=th; path=th; bedP=sp;
    #ifdef HAS_COLOR
    vec2 off=(uView*vec4(N.x,0.,N.z,0.)).xy*vec2(1.,1.)*min(th,2.5)*.35/max(dist,1.5); off=clamp(off,-.06,.06);
    ru=clamp(suv+off,.001,.999); float z2=texture2D(uDepth,ru).r; vec4 q2=uInvP*vec4(ru*2.-1.,z2*2.-1.,1.); vec3 sp2=(uCamW*vec4(q2.xyz/q2.w,1.)).xyz;
    if(dot(vW-sp2,V)>.02){ path=min(dot(vW-sp2,V),200.); bedP=sp2; } else ru=suv;
    #endif
  }
#endif

  // ------------------------------------------------ resaca y arena mojada
#ifdef RIBBON
  if(D<3.){
    float lobe=((texture2D(uFoam,p/14.).b-.5)*2.8+(texture2D(uFoam,p/3.7).b-.5)*.8)*smoothstep(1.5,-1.5,D);
    sw=swash(L,-D-lobe,rock);
    float nzl=texture2D(uFoam,p/1.9).b, t=sw.x+lobe+D; cover=smoothstep(.0,.10+fw*.5,t);
    edge=exp(-max(t,0.)/mix(.22,.42,sw.y))*cover; 
    float back=1.-sw.y;
    float lace=cover*(mix(.50,.40,back)*exp(-max(t,0.)/mix(1.8,3.2,back))+.20);
    float k=smoothstep(1.2,-.6,D);
    // recien subida: labio denso y, detras, vetas que viajan con el (t = distancia al borde), no una sabana
    float vt=texture2D(uFoam,vec2(L/4.7,t/12.+.21)).b*.6+texture2D(uFoam,vec2(L/1.7,t/3.1)).b*.4, sheet=.29+.46*smoothstep(.36,.68,vt);
    cov=mix(cov,min(cov,max(sheet,exp(-max(t,0.)/(.35+1.1*nzl)))),k);
    cov=max(cov*mix(1.,cover,k),k*max(edge*mix(1.05,.70,back)*(.75+.5*nzl),lace));
    float line=exp(-pow((-D-(sw.w+lobe))*3.2,2.))*step(.1,sw.w)*(1.-cover)*sw.z*.52; cov=max(cov,line*k);
    fresh=sw.z*(1.-cover); wet=max(fresh,uWet.x*smoothstep(8.6,4.2,-D+(g2.b-.5)*3.+lobe*.6))*(1.-rock);
    depthV=mix(depthV,max(swashThick(t,sw.y),.004),k); path=mix(path,depthV/max(V.y,.12),k);
    if((cover<.002&&wet<.004)||(rock>.5&&D<-1.2)||(D<.5&&bed>1.7)) discard; // la lamina no trepa por muros ni rocas altas
    float a2=smoothstep(.2,-1.2,D);
    // sobre la arena la lamina es casi un espejo
    s=mix(s,s*.22+vec2(0.,-.02),a2); N=normalize(vec3(-s.x,1.,-s.y)); var=mix(var,mix(.0035,.0009,max(fresh,cover)),a2);
  }
#endif

  // ------------------------------------------------ reflejo y sol
  vec3 sunE=uSunE;
#if defined(SUN_SHADOW) && !defined(LOWQ)
  if(dist<270.){ float ns=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uT*37.); sunE*=mrSunShadow(vW+vec3(0.,.05,0.),vec3(0.),ns); }
#endif
  float sg=sqrt(var); float nv=max(dot(N,V),.001);
  vec2 vh=normalize(V.xz+1e-5); vec3 Nr=normalize(N+vec3(vh.x,0.,vh.y)*sg*1.15*exp(-max(V.y,0.)/(sg*2.+.02)));
  vec3 R=reflect(-V,Nr); R.y=abs(R.y)+.004; R=normalize(R);
  float ndv=max(dot(Nr,V),.0);
  float F=.02+.98*pow(1.-ndv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
  vec3 refl=min(sky(normalize(R+vec3(0.,sg*.35,0.)),clamp(log2(sg*330.+1.)/6.,0.,1.)),vec3(14.));
  vec3 H=normalize(uSun+V); float nh=max(dot(N,H),1e-3), a2=2.*var+.00035, t2=(1.-nh*nh)/(nh*nh);
  float Dn=exp(-t2/a2)/(PI*a2*nh*nh*nh*nh); float Fh=.02+.98*pow(1.-max(dot(V,H),0.),5.);
  float nl=max(dot(N,uSun),0.);
  vec3 spec=sunE*vec3(1.,.84,.62)*min(Fh*Dn/(4.*max(nv,.09))*smoothstep(0.,.05,nl)*.62,26.);
  // chispas: microfacetas sueltas que la varianza borra a media distancia
  float gl=texture2D(uFoam,p*.31+uT*vec2(.021,-.047)).a*texture2D(uFoam,p.yx*.43-uT*vec2(.037,.011)).a;
  spec*=mix(1.,.25+3.4*smoothstep(.12,.62,gl),smoothstep(12.,60.,dist)*smoothstep(2500.,500.,dist)*(1.-land));

  // ------------------------------------------------ cuerpo de agua
  vec3 Ed=(sunE*uSun.y+vSkyE)/PI;
  vec3 abso=vec3(.40,.090,.056)+vec3(.05)*smoothstep(30.,0.,D)*(1.-rock);
  vec3 T=exp(-abso*(path+depthV*.35));
  float shal=exp(-depthV*.21);
  vec3 alb=mix(vec3(.006,.040,.080),vec3(.022,.150,.180),shal);
  alb=mix(alb,vec3(.22,.20,.145),.38*smoothstep(16.,2.,D)*(1.-rock));                // arena en suspension
  vec3 body=alb*Ed;
  // subsuperficie: crestas a contraluz
  float back=pow(max(dot(normalize(vec3(V.x,0.,V.z)),-normalize(vec3(uSun.x,0.,uSun.z))),0.),2.5);
  float hgt=max(vW.y*.8*att+.18,0.)+vS.z*1.25, facing=smoothstep(0.02,.55,dot(N,vec3(vh.x,0.,vh.y))+.12);
  float lipT=vS.z/max(1.2,vS.z+.5);                               // fina arriba, espesa en la base
  body+=vec3(.016,.112,.104)*sunE*back*facing*(hgt*.10+.30*lipT*lipT)*(.7+.6*g2.b);
  body+=vec3(.010,.10,.085)*sunE*lipT*lipT*.10;

  // ------------------------------------------------ causticas sobre el fondo
  vec3 cau=vec3(1.);
  if(depthV<7.&&cover>.01&&dist<140.){
    vec2 cp=bedP.xz+uSun.xz*depthV*.6; float r=8.65*1.3;
    float c=det(cp/9.5,uT*r).a, c2=det(mat2(.8,.6,-.6,.8)*cp/6.3+.3,uT*r*1.2).a;
    float k=smoothstep(.03,.7,depthV)*smoothstep(7.,1.5,depthV)*smoothstep(140.,50.,dist);
    cau+=(min(c,c2)*1.35-.62)*k*vec3(1.,.96,.84);
  }

  // ------------------------------------------------ composicion (alfa premultiplicado)
  float Ta=dot(T,vec3(.25,.45,.30)); vec3 C; float A;
  float sk=1.-F;
#ifdef RIBBON
  float onSand=smoothstep(.4,-.6,D);
#else
  float onSand=0.;
#endif
  C=body*(1.-T)*sk+refl*F+spec; 
  float w2=max(wet,cover), Aw=1.-(1.-uWet.y*w2)*mix(1.,Ta,cover)*sk;      // opacidad de la pelicula sobre la arena
  vec3 film=mix(refl*F*(.25+.75*fresh)+spec*fresh,C,cover)*w2, through=vec3(0.);
#ifdef HAS_COLOR
  // el fondo se ve sin su propio brillo de sol: lo pone ya la superficie
  vec3 bg=texture2D(uColor,ru).rgb, lim=Ed*.62; float over=max(max(bg.r/lim.r,bg.g/lim.g),1.); bg/=mix(1.,over,max(cover,1.-onSand));
  A=1.; through=mix(bg*T*cau*sk,bg*(1.-Aw),onSand); C=mix(C,film,onSand);
#else
  A=mix(1.-Ta*sk,Aw,onSand);
  C+=Ed*vec3(.42,.34,.22)*T*(cau-1.)*.55*sk*(1.-onSand); C=mix(C,film,onSand);
#endif
  // espuma
  float hi; float fm=foamMask(fp,clamp(cov,0.,1.),fwc,hi);
  
  if(fm>.001){
    // relieve de la espuma: grumos con luz y sombra propias
    float e=max(.035,fwc), h0=foamH(fp); vec2 g=vec2(foamH(fp+vec2(e,0.)),foamH(fp+vec2(0.,e)))-h0;
    vec3 Nf=normalize(N-vec3(g.x,0.,g.y)*(.21/e)*smoothstep(1.2,.1,fwc));
    float dl=max((dot(Nf,uSun)+.30)/1.30,0.);
    float bub=(texture2D(uFoam,fp/.47).a-.36)*.34+(texture2D(uFoam,fp.yx/.17).a-.36)*.42*smoothstep(.016,.003,fwc);   // burbujas, solo de cerca
    vec3 fc=vec3(.86,.88,.87)*(sunE*(dl*.92+.10*back)+vSkyE*(.75+.25*Nf.y))/PI*mix(.34,1.12,smoothstep(.12,1.02,h0*.85+hi*.12+.10+bub));
    float th=mix(.93,.80,land);
    C=mix(C,fc,fm*th); A=mix(A,1.,fm*th); through*=1.-fm*th;
  }
  bool sub=under&&uSub>.5;
  if(sub){
    // desde abajo: ventana de Snell (el cielo entero en un cono de 97 grados) y, fuera de ella, espejo del fondo
    vec3 I=-V, n=normalize(vec3(-s.x*1.3,1.,-s.y*1.3)); float ci=max(dot(I,n),0.), st=1.777*(1.-ci*ci), win=smoothstep(1.05,.72,st);
    vec3 up=I*1.333+n*(sqrt(max(1.-st,0.))-1.333*ci); up.y=max(up.y,.02); up=normalize(up);
    vec3 tr=min(sky(up,.12),vec3(5.))*vec3(.80,.97,.94)+sunE*vec3(.9,1.,.8)*(1.6*pow(max(dot(up,uSun),0.),90.)+.12*pow(max(dot(up,uSun),0.),6.));
    vec3 rf=reflect(I,-n); vec3 Tr=exp(-abso*min(depthV/max(-rf.y,.06),40.));
    float net=det(p/6.3,uT*8.65).a*det(p.yx/9.1+.3,uT*10.4).a;                       // luz que baila en la cara interior
    vec3 mir=vec3(.42,.34,.22)*Ed*Tr*.9+vec3(.03,.24,.26)*(1.-Tr)+vec3(.05,.20,.18)*Ed*min(net,2.5)*.35;
    C=mix(mir,tr,win*.97); C=mix(C,vec3(.50,.70,.68)*Ed*1.25,fm*.75); A=1.; through=vec3(0.);
  } else if(under){ C=mix(vec3(.01,.10,.11)*Ed*2.5,sky(vec3(-V.x,abs(V.y),-V.z),.3)*.6,smoothstep(.55,.8,-V.y)); A=1.; through=vec3(0.); }
#if defined(HAS_COLOR) && defined(RIBBON)
  float Ao=mix(1.,Aw,onSand*(1.-fm)); vec3 col=Ao>.0005?applyAtmosphere(C/Ao,vW)*Ao:vec3(0.);   // la niebla solo va en lo que anade el agua
#else
  vec3 col=A>.0005?applyAtmosphere(C/A,vW)*A:vec3(0.);
#endif
  col+=through; if(sub) col=C;   // bajo el agua la niebla la pone el postproceso
#if SKY==1
  // el ultimo tramo se funde con el cielo que tiene justo encima
  if(dist>900.&&!sub){ float k=smoothstep(900.,5200.,dist); vec3 hd=normalize(vec3(-V.x,.012,-V.z));
  #ifdef HAS_SKYMAP
    vec3 hz=mrSky(hd);
  #else
    vec3 hz=sky(hd,0.);
  #endif
    col=mix(col,hz,k*k*(3.-2.*k)*.97); }
#endif
#ifdef DBG
  col=vec3(cov); A=1.;
#endif
  gl_FragColor=vec4(col,A);
#ifdef TONEMAP
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}`;

const FALLBACK_FOG = /* glsl */`
vec3 applyAtmosphere(vec3 c,vec3 w){ vec3 d=w-cameraPosition; float l=length(d); d/=l; float mu=max(dot(vec3(d.x,0.,d.z),uSun),0.);
  return mix(c,mix(vec3(.46,.62,.72),vec3(1.2,.80,.50),pow(mu,3.)),1.-exp(-l*.00045)); }`;

export function createSurface(ctx, baked, ripples) {
  const u = {
    uWave: { value: Array.from({ length: NW }, () => new THREE.Vector4()) }, uShoreP: { value: 0 }, uCosta: { value: COSTA && costaUniform(COSTA) }, uT: { value: 0 },
    uSdf: { value: baked.shore.sdf }, uHeight: { value: baked.shore.height }, uDetail: { value: baked.detail }, uFoam: { value: baked.foam },
    uGrid: { value: new THREE.Vector2() }, uNear2: { value: 0.3 }, uPix: { value: 0.001 }, uSub: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
    uInvP: { value: new THREE.Matrix4() }, uCamW: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() },
    uSun: { value: ctx.sunDir }, uSunE: { value: new THREE.Color(4.2, 2.9, 1.75) }, uSkyE: { value: new THREE.Color(1.5, 1.75, 2.2) },
    uSky: { value: null }, uSkyMip: { value: 0 }, uDepth: { value: null }, uColor: { value: null },
    uWet: { value: new THREE.Vector2(0.72, 0.46) }, uObs: { value: null }, uObsR: { value: new THREE.Vector4() }, uHasObs: { value: 0 }, ...ripples.uniforms,
  };
  const ru = ctx.render?.uniforms, fog = ctx.render?.glsl?.fog, shadow = ctx.render?.glsl?.shadow, defs = { SKY: 0 };
  if (ru?.sunColor) u.uSunE = ru.sunColor;
  if (ru?.resolution) u.uRes = ru.resolution;
  if (ru?.tDepth) { u.uDepth = ru.tDepth; defs.HAS_DEPTH = 1; if (ru.tOpaque) { u.uColor = ru.tOpaque; defs.HAS_COLOR = 1; } }
  if (ctx.render?.glsl?.sky && ru?.tSky) { defs.HAS_SKYMAP = 1; u.tSky = ru.tSky; }
  if (shadow && ru.tSunShadow) { defs.SUN_SHADOW = 1; u.tSunShadow = ru.tSunShadow; u.sunMats = ru.sunMats; u.sunCasc = ru.sunCasc; }
  if (!ctx.render) defs.TONEMAP = 1;
  const sky = ctx.render?.skyTexture;
  if (sky) { defs.SKY = sky.isCubeTexture ? 2 : 1; u.uSky.value = sky; u.uSkyMip.value = sky.generateMipmaps || sky.mipmaps?.length > 1 ? 6 : 0; }
  if (ctx.terrain) u.uWet.value.set(0.10, 0.24); // la arena del terreno ya trae su franja mojada: aqui solo lo recien lavado
  if (LOW.includes(ctx.render?.quality)) defs.LOWQ = 1;
  if (ctx.params?.has('oceandbg')) defs.DBG = 1;
  const make = (extra) => new THREE.ShaderMaterial({
    name: 'mar', uniforms: u, defines: { ...defs, ...extra }, vertexShader: VS, fragmentShader: FS.replace('FOG_CHUNK', () => fog ?? FALLBACK_FOG).replace('SHADOW_CHUNK', () => (defs.SUN_SHADOW ? shadow : '')).replace('SKY_CHUNK', () => (defs.HAS_SKYMAP ? ctx.render.glsl.sky : '')),
    transparent: true, premultipliedAlpha: true, depthWrite: true, side: THREE.DoubleSide, forceSinglePass: true,
  });
  const matFar = make({}), matRib = make({ RIBBON: 1 }), { talls } = DEF, ajustes = []; // DEF.talls: lo que segun donde este la camara no hace falta dibujar
  const group = new THREE.Group(); group.name = 'mar';

  // malla polar: los anillos crecen en progresion geometrica hasta 60 km
  {
    const A = MOVIL ? 128 : 288, ratio = 1 + (2 * Math.PI) / A * 1.15, radii = [0]; for (let r = 0.6; r < 60000; r *= r > 5000 ? 1.25 : ratio) radii.push(r);
    const R = radii.length, pos = new Float32Array(R * A * 3), idx = [];
    for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = ((j + (i & 1) * 0.5) / A) * Math.PI * 2, o = (i * A + j) * 3; pos[o] = Math.cos(a) * radii[i]; pos[o + 2] = Math.sin(a) * radii[i]; }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < A; j++) { const a = i * A + j, b = i * A + ((j + 1) % A), c = a + A, d = b + A; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, matFar); m.frustumCulled = false; m.renderOrder = 10; m.name = 'mar.lejos'; group.add(m);
    if (talls) { // tierra adentro el sombreador tira entero todo lo que queda a mas de 12 m de la orilla, salvo pasados los lados del mapa: los anillos que no llegan ni a una cosa ni a la otra, ni se mandan
      const P = [], { minX, maxX } = BOUNDS; for (let x = minX; x <= maxX; x += 8) P.push(x, ctx.track.coastZ(x)); let i = 0;
      ajustes.push((c) => {
        let q = 1e12; for (let k = 0; k < P.length; k += 2) { const x = P[k] - c.x, z = P[k + 1] - c.z; q = Math.min(q, x * x + z * z); }
        const d = c.z < ctx.track.coastZ(c.x) ? Math.min(Math.sqrt(q), c.x - minX, maxX - c.x) - 20 : 0; while (i < R - 2 && radii[i + 1] < d) i++; while (i && radii[i] >= d) i--; g.setDrawRange(i * A * 6, Infinity);
      });
    }
  }
  // cinta de costa por tramos (se descartan los que no se ven)
  {
    const st = MOVIL ? 0.84 : 0.42, os = []; for (let o = RIB.o0; o < RIB.o1;) { os.push(o); o += o < 26 ? st : Math.min(MOVIL ? 3.6 : 2.2, st + (o - 26) * 0.05); } os.push(RIB.o1);
    const nx = 40, w = RIB.chunk, pos = new Float32Array((nx + 1) * os.length * 3), idx = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j < os.length; j++) { const k = (i * os.length + j) * 3; pos[k] = (i / nx) * w; pos[k + 2] = os[j]; }
    for (let i = 0; i < nx; i++) for (let j = 0; j < os.length - 1; j++) { const a = i * os.length + j, b = a + 1, c = a + os.length, d = c + 1; idx.push(a, b, c, b, d, c); }
    // malla de lejos: una columna de cada cuatro y una fila de cada dos. En las dos orillas del tramo siguen todas las filas, que ahi cose con el vecino
    const cerca = idx.length, C = 4, no = os.length; if (talls) for (let i = 0; i < nx; i += C) for (let j = 0; j < no - 1; j += 2) {
      const q = Math.min(no - 1, j + 2), a = i * no + j, b = i * no + q, c = a + C * no, d = b + C * no;
      if (!i) { for (let k = a; k < b; k++) idx.push(k, k + 1, c); idx.push(b, d, c); } else if (i === nx - C) { idx.push(a, b, c); for (let k = c; k < d; k++) idx.push(b, k + 1, k); } else idx.push(a, b, c, b, d, c);
    }
    const pa = new THREE.BufferAttribute(pos, 3), ia = new THREE.BufferAttribute(new Uint16Array(idx), 1);
    for (let x = RIB.x0; x < RIB.x1; x += w) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setIndex(ia);
      let z0 = 1e9, z1 = -1e9; for (let k = 0; k <= w; k += 4) { const c = ctx.track.coastZ(x + k); z0 = Math.min(z0, c); z1 = Math.max(z1, c); }
      const box = new THREE.Box3(new THREE.Vector3(0, -1, z0 + RIB.o0), new THREE.Vector3(w, 3, z1 + RIB.o1)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(g, matRib); m.position.x = x; m.renderOrder = 10; m.name = 'mar.orilla'; m.updateMatrixWorld(); m.matrixAutoUpdate = false; group.add(m);
      if (talls) ajustes.push((c, zoom) => { if (Math.hypot(Math.max(0, x - c.x, c.x - x - w), Math.max(0, box.min.z - c.z, c.z - box.max.z), c.y) > talls.orilla * zoom) g.setDrawRange(cerca, Infinity); else g.setDrawRange(0, cerca); });
    }
  }
  // las matrices se leen justo antes de dibujar: el render desplaza la proyeccion un subpixel (TAA)
  const sync = (r, _s, cam) => {
    if (!ru?.resolution) r.getDrawingBufferSize(u.uRes.value);
    u.uPix.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / u.uRes.value.y;
    u.uInvP.value.copy(cam.projectionMatrixInverse); u.uCamW.value.copy(cam.matrixWorld); u.uView.value.copy(cam.matrixWorldInverse);
  };
  for (const m of group.children) m.onBeforeRender = sync;
  ctx.events?.on?.('render:quality', (e) => {
    const low = LOW.includes(e?.quality); if (low === !!matFar.defines.LOWQ) return;
    for (const m of [matFar, matRib]) { if (low) m.defines.LOWQ = 1; else delete m.defines.LOWQ; m.needsUpdate = true; }
  });
  return {
    group, uniforms: u, materials: [matFar, matRib],
    update(t) { const cam = ctx.camera; u.uT.value = t; u.uGrid.value.set(cam.position.x, cam.position.z); u.uNear2.value = 2 * cam.near; if (talls) { const zoom = Math.max(1, 0.6 / Math.tan((cam.fov * Math.PI) / 360)); for (const f of ajustes) f(cam.position, zoom); } },
  };
}
