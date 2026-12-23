// All GLSL. Chunks are shared by string interpolation.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s;}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.;a*=.5;}return s;}
`;
const SKYU = `
uniform vec3 uSunDir,uKeyDir,uSunCol,uSkyTop,uSkyHor,uSkyBot; uniform float uTime; uniform int uWorld;
`;
// Procedural sky, also used for reflections on metal and water.
const SKY = NOISE + SKYU + `
vec3 skyBase(vec3 d){
 float h=d.y; vec3 c=h>0.?mix(uSkyHor,uSkyTop,pow(clamp(h,0.,1.),.55)):mix(uSkyHor,uSkyBot,pow(clamp(-h*1.6,0.,1.),.5));
 float s=max(dot(d,uSunDir),0.); c+=uSunCol*(pow(s,6.)*.16+pow(s,64.)*.35); return c;}
vec3 skyFull(vec3 d){
 vec3 c=skyBase(d); float s=dot(d,uSunDir);
 vec2 q=d.xz/(abs(d.y)+.18);
 if(uWorld==1){ float cl=fbm(q*1.1+uTime*.008); c=mix(c,vec3(1.15,1.02,.86)*(.75+.5*cl),smoothstep(.42,.75,cl)*.7*smoothstep(-.02,.25,d.y)); c+=uSunCol*smoothstep(.9985,.9992,s)*2.5; }
 else if(uWorld==2){ float ca=0.; vec2 p=q*2.2; for(int i=0;i<3;i++){p+=vec2(sin(p.y*1.7+uTime*.2),cos(p.x*1.5-uTime*.17));ca+=.03/(abs(sin(p.x+p.y))+.05);} c+=uSunCol*ca*.35*smoothstep(-.1,.7,d.y); c+=uSunCol*smoothstep(.93,1.,s)*.8; }
 else if(uWorld==3){ float sm=fbm(vec2(q.x*1.4+uTime*.02,q.y*1.2-uTime*.015)); c=mix(c,uSkyTop*.35,smoothstep(.4,.8,sm)*.85*smoothstep(-.1,.3,d.y)); c+=vec3(2.2,.5,.08)*pow(clamp(1.-abs(d.y+.03)*5.,0.,1.),3.)*(.35+.4*fbm(vec2(d.x*8.,uTime*.12))); }
 else { vec2 g=vec2(atan(d.x,-d.z)*42.,d.y*60.); vec2 id=floor(g); float r=h21(id); vec2 o=fract(g)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.7;
  float tw=uWorld==5?1.:.6+.4*sin(uTime*2.+r*40.); c+=vec3(.8,.88,1.)*smoothstep(.09*r,.0,length(o))*step(.62,r)*tw*2.*smoothstep(-.1,.25,d.y);
  float nb=fbm(q*1.4+3.); vec3 neb=uWorld==4?mix(vec3(.45,.12,.6),vec3(.1,.45,.75),nb):vec3(.2,.26,.5); c+=neb*pow(nb,3.)*1.5*smoothstep(-.2,.5,d.y);
  if(uWorld==4){ vec3 pc=normalize(vec3(-.5,.42,-.8)); float a=dot(d,pc); float R=.955; if(a>R){ vec3 t=normalize(cross(pc,vec3(.2,1.,.1))); vec3 b=cross(pc,t); vec2 e=vec2(dot(d,t),dot(d,b))/sqrt(1.-R*R); float z=sqrt(max(0.,1.-dot(e,e))); vec3 nn=t*e.x+b*e.y-pc*z; float l=max(dot(nn,uSunDir),0.); float bd=fbm(vec2(e.y*7.+fbm(e*3.)*1.5,2.)); c=mix(vec3(.95,.62,.42),vec3(.45,.24,.5),bd)*(l*1.2+.05); }
   vec3 t=normalize(cross(pc,vec3(.2,1.,.1))),b=cross(pc,t); vec2 e=vec2(dot(d,t),dot(d,b)*3.6+dot(d,t)*.5); float rr=length(e); if(a>0.&&rr>.38&&rr<.66&&!(a>R&&dot(d,b)<0.)) c+=vec3(1.,.8,.6)*(.25+.5*n2(vec2(rr*70.,1.)))*smoothstep(.38,.41,rr)*smoothstep(.66,.62,rr)*.6; }
  if(uWorld==5){ vec3 pc=normalize(vec3(.28,.34,-.9)); vec3 t=normalize(cross(vec3(0,1,0),pc)),b=cross(pc,t); vec2 e=vec2(-dot(d,t),dot(d,b))/.2; float r2=length(e); if(dot(d,pc)>0.&&r2<1.06){ float ang=atan(e.x,e.y); vec3 m=vec3(.92,.94,1.)*(.55+.3*fbm(e*3.)); float tick=smoothstep(.035,.02,abs(fract(ang*12./6.28318+.5)-.5)*r2*.52)*step(.8,r2)*step(r2,.93); float ha=-.02; float mn=smoothstep(.028,.018,abs(e.x*cos(ha)-e.y*sin(ha)))*step(0.,e.y)*step(e.y,.76); float h2=-.52; float hr=smoothstep(.04,.028,abs(e.x*cos(h2)-e.y*sin(h2)))*step(0.,e.x*sin(h2)+e.y*cos(h2))*step(r2,.5); m=mix(m,vec3(.06,.07,.14),max(max(tick,mn),max(hr,smoothstep(.06,.05,r2)))); m=mix(m,vec3(.75,.6,.35),smoothstep(.95,.97,r2)); c=mix(c,m*1.5,smoothstep(1.06,1.02,r2)); } c+=vec3(.5,.55,.8)*exp(-max(r2-1.,0.)*2.2)*.3; }
 }
 return c;}
`;
const LIGHTS = `
#define NL 20
uniform int uNL; uniform vec4 uLP[NL]; uniform vec4 uLC[NL];
uniform sampler2D uGI,uWave; uniform vec4 uGIR; uniform float uGIK;
vec2 giUV(vec2 p){return (p-uGIR.xy)/uGIR.zw;}
`;
const FOG = `
uniform vec3 uFogCol; uniform vec2 uFog; uniform vec3 uCam;
vec3 fogged(vec3 c,vec3 wp){ vec3 v=wp-uCam; float d=length(v); vec3 dir=v/d; float hf=exp(-max(wp.y-uFog.y,-4.)*.035);
 float f=1.-exp(-max(d-16.,0.)*uFog.x*mix(.65,1.35,clamp(hf,0.,1.))); vec3 fc=mix(uFogCol,skyBase(dir),.45)+uSunCol*pow(max(dot(dir,uSunDir),0.),5.)*.22; return mix(c,fc,clamp(f,0.,1.)); }
`;

export const surfVS = depth => HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aM;
layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iC; layout(location=7) in vec4 iT; layout(location=8) in vec4 iE;
uniform mat4 uVP; uniform float uTime; uniform vec4 uPush; uniform float uWind; uniform sampler2D uPaint,uWave; uniform vec2 uPtS,uBeat; uniform vec4 uGIR,uCols[10]; uniform int uNC; uniform float uHush,uTide;
out vec3 vW,vN,vL; out vec4 vC,vM,vT,vE;
// How much of its colour a place has back. What is still paper stands still.
float alive(vec2 q){ float c=1.-uHush; for(int i=0;i<uNC;i++) c=max(c,smoothstep(uCols[i].z,uCols[i].z-4.,length(q-uCols[i].xy))); if(uTide>-900.) c=max(c,smoothstep(uTide,uTide-6.,q.x)); vec2 u=q/uPtS; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) c=max(c,textureLod(uPaint,u,0.).r); return c; }
void main(){
 vec4 p=vec4(aP,1.); vec3 w=vec3(dot(iA,p),dot(iB,p),dot(iC,p)); vec3 n=aN.xyz; vec3 nw=vec3(dot(iA.xyz,n),dot(iB.xyz,n),dot(iC.xyz,n));
 float sw=aM.z; if(sw>0.){ vec3 o=vec3(iA.w,iB.w,iC.w); float ph=o.x*.35+o.z*.6; float g=sin(uTime*1.3+ph)+.5*sin(uTime*2.9+ph*2.1+aP.y)+.35*sin(uTime*7.+w.x*3.+w.y*2.); float al=alive(o.xy),air=.1+.9*al; w.x+=g*sw*uWind*.22*air*(1.-uBeat.y*al*.45); w.z+=cos(uTime*1.1+ph)*sw*uWind*.1*air;
  // on the beat it leans from one side to the other and dips
  float bt=uBeat.x-fract(o.x*.11+o.z*.07)*.14,bn=floor(bt),bf=bt-bn; w.x+=(mod(bn,2.)*2.-1.)*(1.-2.*exp(-7.*bf)*cos(10.*bf))*uBeat.y*al*sw*.15; w.y-=exp(-5.*bf)*uBeat.y*al*sw*.07;
  // a hum goes through the grass as it goes through the air
  vec2 gu=(w.xy-uGIR.xy)/uGIR.zw; if(gu.x>0.&&gu.x<1.&&gu.y>0.&&gu.y<1.) w.x+=clamp(textureLod(uWave,gu,0.).r,-.8,.8)*sw*.55*exp(-w.z*w.z*.05);

  vec2 d=w.xy-uPush.xy; float k=exp(-dot(d,d)*1.1)*sw*exp(-w.z*w.z*.3); w.x+=sign(d.x+.001)*k*uPush.w; w.y-=k*.25; }
 vW=w; vN=nw; vL=aP; vC=aC; vM=aM; vT=iT; vE=iE; gl_Position=uVP*vec4(w,1.);
}`;
export const depthFS = HEAD + `void main(){}`;
export const depthDisFS = HEAD + `in vec4 vE; in vec3 vW; void main(){ if(vE.x>0.&&fract(sin(dot(floor(vW.xy*20.),vec2(12.9,78.2)))*43758.)<vE.x) discard; }`;

export const surfFS = HEAD + SKY + LIGHTS + FOG + `
in vec3 vW,vN,vL; in vec4 vC,vM,vT,vE; out vec4 o;
uniform sampler2DShadow uShadow; uniform mat4 uSVP; uniform vec3 uAmbUp,uAmbDn,uTopCol,uRockA,uRockB; uniform float uShOn,uKeep; uniform vec4 uRim;
float shadow(vec3 w,vec3 n){ if(uShOn<.5) return 1.; vec4 s=uSVP*vec4(w+n*.09,1.); vec3 c=s.xyz*.5+.5; if(any(greaterThan(abs(s.xyz),vec3(.995)))) return 1.;
 float a=h21(gl_FragCoord.xy)*6.283,r=0.; vec2 e=vec2(cos(a),sin(a))/float(textureSize(uShadow,0).x); vec2 f=vec2(-e.y,e.x); c.z-=.0009;
 r+=texture(uShadow,vec3(c.xy+e*.8,c.z)); r+=texture(uShadow,vec3(c.xy-e*1.5,c.z)); r+=texture(uShadow,vec3(c.xy+f*2.1,c.z)); r+=texture(uShadow,vec3(c.xy-f*2.6,c.z)); r+=texture(uShadow,vec3(c.xy+(e+f)*2.3,c.z)); r+=texture(uShadow,vec3(c.xy+(e-f)*1.4,c.z)); return r/6.; }
float bumpH(vec3 p,int m){ return m==1? fbm3(p*vec3(1.1,2.1,1.1))*1.1+n3(p*7.)*.09+abs(n3(p*vec3(.7,1.7,.7)+4.)-.5)*.9 : m==2? n3(p*9.)*.05+n3(p*31.)*.02 : m==6? sin(p.x*60.)*sin(p.y*60.)*.01 : m==7? fbm3(p*1.6)*.5+n3(p*14.)*.03 : m==8? (abs(fract(p.y*.9)-.5)<.03?0.:.12)+n3(p*5.)*.1 : 0.; }
uniform sampler2D uTerr; uniform vec2 uTS;
float inrock(vec2 p){ return texture(uTerr,p*2./uTS).a*5.; }
vec4 stones(vec2 p,int w,out vec2 ct){ // x: distance to the joint, y: a number for each stone, z: height within it, ct: way to the middle of the stone
 if(w==2||w==3){ vec2 k=w==2?vec2(.46,.95):vec2(.34,.62); p*=k; float r=floor(p.y); p.x+=.5*mod(r,2.)+h21(vec2(r,3.))*.35; vec2 i=floor(p),f=p-i; ct=(.5-f)/k; float e=min(min(f.x,1.-f.x)*(w==2?2.:1.8),min(f.y,1.-f.y)); return vec4(e*.62,h21(i+.5),f.y-.5,0.); }
 vec2 k=w==1?vec2(.62,.9):w==4?vec2(.42,.5):vec2(.95,1.2); p*=k; p+=(vec2(n2(p*1.4),n2(p*1.4+9.))-.5)*.35; float jit=w==4?1.:w==5?.55:.85; vec2 i=floor(p),f=p-i,id=i; float a=9.,b=9.; ct=vec2(0.);
 for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=i+g; vec2 r=g+.5+(vec2(h21(c),h21(c+37.7))-.5)*jit-f; float d=length(r); if(d<a){ b=a; a=d; id=c; ct=r; } else if(d<b) b=d; }
 float ly=-ct.y; ct/=k; return vec4((b-a)*.5,h21(id+.5),ly,0.); }
float seg(vec2 p,vec2 b){ return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.)); }
// Things the rock has kept: bells, shells, cogs, orbits and stopped clocks, drawn as line work deep inside the ground
float buried(vec2 p,int w,out vec2 c){ const vec2 K=vec2(4.4,3.6); vec2 g=floor(p/K); float r=h21(g+7.); c=(g+.5+(vec2(h21(g+1.3),h21(g+5.9))-.5)*.3)*K; if(r>.6) return 0.;
 float t=(r/.6-.5)*1.3; vec2 q=p-c; q=mat2(cos(t),-sin(t),sin(t),cos(t))*q*1.05; float l=length(q),an=atan(q.y,q.x),d=9.;
 if(w==1){ float pr=q.y>.3?.4*sqrt(max(0.,1.-pow((q.y-.3)/.42,2.))):.4+.36*pow(clamp((.3-q.y)/.9,0.,1.),2.4); if(q.y<.72&&q.y>-.6) d=abs(abs(q.x)-pr); if(abs(q.x)<.76) d=min(d,abs(q.y+.6)); if(abs(q.x)<.5) d=min(d,abs(q.y+.34)); d=min(d,min(abs(length(q-vec2(0.,-.74))-.12),abs(length(q-vec2(0.,.84))-.11))); }
 else if(w==2){ float ph=log(max(l,.03))/.64-an/6.2832; if(l<.85) d=abs(fract(ph+.5)-.5)*l*.64; float rb=abs(fract(an*3.2+l*1.5)-.5)*l*.31; if(l<.85&&l>.3) d=min(d,rb+.012); }
 else if(w==3){ float R=.66+.1*smoothstep(-.25,.25,sin(an*10.)); d=min(abs(l-R),min(abs(l-.44),abs(l-.14))); if(l<.44&&l>.14) d=min(d,abs(sin(an*2.5))*l*.4); }
 else if(w==4){ d=min(abs(l-.2),min(abs(length(q*vec2(1.,2.1))-.52),abs(length(q*vec2(1.,1.45))-.86))); d=min(d,abs(length(q-vec2(.86*cos(r*30.),.593*sin(r*30.)))-.09)); }
 else { d=abs(l-.78); if(l<.7&&l>.58) d=min(d,abs(fract(an*1.90986+.5)-.5)*l*.52); d=min(d,min(seg(q,vec2(0.,.5)),seg(q,vec2(-.17,.29)))); }
 return smoothstep(.05,.02,d); }
void main(){
 //DIS
 vec3 N=normalize(vN); vec3 Vv=normalize(uCam-vW); if(dot(N,Vv)<0.&&!gl_FrontFacing) N=-N; int m=int(vM.w*255.+.5);
 vec3 alb=vC.rgb*vC.rgb*vT.rgb; float rough=vM.x,metal=vM.y,em=vC.a*vT.a; vec3 emi=vec3(0.);
 float dist=length(uCam-vW);
 float brit=0.;
 if(m==2||m==7||m==8){ vec3 bp=(m==2)?vL*2.:vW; float e=m==2?.03:.045+dist*.0012; float h0=bumpH(bp,m); if(dist<48.){ vec3 g=vec3(bumpH(bp+vec3(e,0,0),m),bumpH(bp+vec3(0,e,0),m),bumpH(bp+vec3(0,0,e),m))-h0; N=normalize(N-(g-N*dot(g,N))/e*(m==8?.22:.2)*smoothstep(48.,20.,dist)); }
  if(m==2){ float pt=smoothstep(.52,.72,fbm3(vL*3.1+abs(vE.y))); alb=mix(alb,vec3(.07,.3,.25),pt*vE.z); rough=mix(rough,.8,pt*vE.z); metal*=1.-pt*vE.z*.8; }
  if(m==7){ rough=.5; alb*=.85+.25*h0; }
  if(m==8){ alb*=.6+.6*fbm3(vW*.8); }
 }
 bool rock=m==10||(m==1&&vC.b>.97);
 if(m==1&&!rock) alb*=.82+.32*smoothstep(.46,.54,n3(vL*3.3));
 if(rock){ vec3 G=normalize(vN),aG=abs(G); float back=m==1?1.:step(vW.z,-5.4),front=step(.55,aG.z),ud=m==1?2.:vC.g*2.; bool plate=back<.5&&vC.r<.3; brit=back<.5&&vC.r>.3&&vC.r<.7?1.:0.;
  vec2 q=front>.5?vW.xy:aG.x>aG.y?vec2(vW.z,vW.y):vW.xz; float qs=mix(1.,.55,back); vec2 ct; vec4 S=stones(q*qs,uWorld,ct); ct/=qs; float gap=smoothstep(.015,.075,S.x),nr=smoothstep(62.,26.,dist)*mix(1.,.6,back);
  // every stone takes one tone from how deep its middle lies, so the ground darkens stone by stone
  float dc=back>.5?(vC.r<.9?1.15:0.):front>.5?inrock(vW.xy+ct):0.; float t=smoothstep(.15,2.2,dc+(S.y-.5)*1.1*step(.01,dc)); float s2=fract(S.y*7.31);
  vec3 rc=mix(uRockA,uRockB,.14+.42*floor(s2*3.)); rc*=mix(.94+.3*smoothstep(-.05,.3,S.z),1.,t); rc*=mix(mix(.4,1.,gap),1.,t*.8); rc=mix(mix(uRockA,uRockB,.55),rc,nr); alb=rc*1.14*mix(1.08,.15,t);
  if(uWorld==3&&back<.5) emi+=vec3(2.6,.5,.05)*(1.-smoothstep(.0,.05,S.x))*smoothstep(.55,.75,n3(vW*.45+uTime*.05))*nr*(1.-t*.7);
  if(uWorld==4&&front>.5&&back<.5) N=normalize(N+vec3(S.y-.5,s2-.5,0.)*.9*nr*(1.-t));
  if(brit>.5){ float ck=abs(n3(vec3(q*2.3,4.))-.5); alb=mix(vec3(.62,.4,.16)*(.75+.4*S.y),vec3(.16,.08,.03),max(1.-gap,smoothstep(.035,.012,ck)))*mix(1.,.55,t); }
  else if(plate){ vec2 pq=q*vec2(.5,.8); pq.x+=.5*mod(floor(pq.y),2.); vec2 pf=fract(pq),pe=min(pf,1.-pf)/vec2(.5,.8); float jn=smoothstep(.03,.06,min(pe.x,pe.y)),rv=smoothstep(.1,.07,length(pe-.2)); alb=mix(vec3(.05,.045,.06),mix(vec3(.2,.17,.22),vec3(.3,.25,.29),h21(floor(pq))),jn)*(1.+rv*1.1)*mix(1.,.5,t); metal=.55; rough=.42; }
  else if(t>.5&&front>.5&&back<.5){ vec2 mc; float ln=buried(vW.xy,uWorld,mc); if(ln>0.&&inrock(mc)>1.7) alb=mix(alb,uRockB*.62,ln*smoothstep(.5,.9,t)); }
  if(brit<.5&&!plate){
   // grass, moss, ash, crystal dust or snow: strokes along the top, and a fringe that hangs over the edge
   float run=aG.x>.55?vW.z:vW.x; float dr=uWorld==1?.13+.2*n2(vec2(run*.8,3.))+.24*(1.-abs(fract(run*2.3+n2(vec2(run*1.1,1.))*1.6)-.5)*2.):.15+.2*abs(sin(run*1.9+sin(run*.83)*2.2))+.12*n2(vec2(run*1.3,2.));
   float lip=step(ud,dr)*step(-.3,G.y),top=step(.5,G.y+(n3(vW*2.2)-.5)*.16)*max(back,step(ud,.03)),gr=max(top,lip)*vT.a; alb*=1.-.5*(1.-gr)*smoothstep(.2,0.,ud-dr);
   float sk=top>.5?n2(vec2(vW.x*1.1+n2(vW.xz*vec2(.8,2.6))*1.6,vW.z*5.)):n2(vec2(run*8.,ud*1.4+n2(vec2(run*2.,5.))*2.)); float ct2=uWorld==1?.36:uWorld==5?.12:uWorld==4?.2:.3;
   vec3 gc=uTopCol*(1.+(smoothstep(.44,.56,sk)-.5)*ct2)*(top>.5?1.:mix(1.12,.74,clamp(ud/dr,0.,1.)))*(1.+.45*front*smoothstep(.07,.03,ud)); alb=mix(alb,gc,gr); rough=mix(.86,.95,gr); }
  em=0.; }
 if(m==4){ float f=pow(1.-max(dot(N,Vv),0.),2.); vec3 r=reflect(-Vv,N); float ft=n3(vL*4.+vW*.3); emi+=alb*(.35+f*1.6+ft*.35)*(1.+vE.w*3.); alb*=.4; rough=.08; metal=.25; }
 if(m==9){ float f=n3(vec3(vW.xy*1.4+vec2(0.,-uTime*.5),uTime*.3)); emi+=alb*(1.+f*2.5); }
 // lighting. Pim and friends keep their own colours: world light reaches them mostly as brightness
 float own=vE.y<0.?.78:0.; vec3 sunC=mix(uSunCol,vec3(1.12,1.,.84)*max(dot(uSunCol,vec3(.33)),1.1),own),aU=mix(uAmbUp,vec3(max(dot(uAmbUp,vec3(.33)),.34)),own),aD=mix(uAmbDn,vec3(max(dot(uAmbDn,vec3(.33)),.12)),own);
 vec3 L=uKeyDir; float nl=dot(N,L); float sh=nl>0.||m==3?shadow(vW,normalize(vN)):0.; vec3 H=normalize(L+Vv);
 vec3 F0=mix(vec3(.04),alb,metal); vec3 dif=alb*(1.-metal); float a=max(rough*rough,.02),a2=a*a; float nh=max(dot(N,H),0.),nv=max(dot(N,Vv),.02);
 float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)); vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,Vv),0.),5.);
 float wrap=m==3?.45:m==6?.25:0.; float ndl=clamp((nl+wrap)/(1.+wrap),0.,1.); ndl=mix(ndl,smoothstep(.02,.1,ndl)*.38+smoothstep(.36,.46,ndl)*.34+smoothstep(.74,.84,ndl)*.22,.75);
 vec3 c=(dif*.95+min(D*F*.25/(nv*.6+.4),vec3(6.))*step(0.,nl))*sunC*ndl*sh*1.25;
 if(m==3) c+=dif*uSunCol*pow(max(dot(-Vv,L),0.),3.)*1.6*sh;
 vec3 amb=mix(aD,aU,N.y*.5+.5); c+=dif*amb*.8;
 vec3 R=reflect(-Vv,N); vec3 env=skyBase(R); env=mix(env,vec3(dot(env,vec3(.33)))*vec3(1.1,1.,.86),own); vec3 Fe=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.); c+=env*Fe*mix(1.1,.25,rough)*(metal>.5?1.4:1.);
 for(int i=0;i<uNL;i++){ vec3 d=uLP[i].xyz-vW; float r=uLP[i].w,l2=dot(d,d); if(l2>r*r) continue; float l=sqrt(l2); vec3 ld=d/l; float at=pow(1.-l/r,2.)/(1.+l2*.35); float k=clamp((dot(N,ld)+.25)/1.25,0.,1.); vec3 hh=normalize(ld+Vv); float sp=pow(max(dot(N,hh),0.),mix(90.,6.,rough))*(1.-rough*.8); c+=uLC[i].rgb*at*(dif*k+F0*sp*3.+(m==3?dif*.4:vec3(0.))); }
 // flatland global illumination and the visible sound wave
 float zf=exp(-abs(vW.z)*.22); vec2 gu=giUV(vW.xy+N.xy*.35); if(uGIK>0.&&all(greaterThan(gu,vec2(0.)))&&all(lessThan(gu,vec2(1.)))){ vec3 gi=texture(uGI,gu).rgb; gi=gi/(1.+dot(gi,vec3(.33))*.45); c+=gi*(dif*.9+.03+F0*metal*.6)*zf*uGIK; vec4 wv=texture(uWave,gu); float wa=min(abs(wv.r),1.2)*exp(-abs(vW.z)*.12); c+=(dif*1.4+.02)*wa*vec3(1.,.82,.5)*1.3; if(rock) c+=vec3(1.,.7,.3)*wa*wa*smoothstep(.62,.7,n3(vW*3.))*2.; }
 float rim=pow(1.-nv,3.)*smoothstep(-.3,.6,N.y+.2)+pow(1.-nv,1.5)*max(dot(N,uSunDir),0.)*.6; c+=uRim.rgb*rim*uRim.a*(vE.y<0.?2.4:1.)*(dif+.06);
 c+=emi+(rock?vec3(0.):vC.rgb*vC.rgb*vT.rgb*em*2.4);
 c=fogged(c,vW); if(vE.w>0.&&m!=4) c=mix(c,vec3(1.6,1.5,1.35),clamp(vE.w,0.,1.)*.85);
 o=vec4(min(c,vec3(40.)),1.-max(max(uKeep,vE.y<0.?1.:0.),brit*.8));
}`;

// Discard switches off hidden surface removal on tile-based GPUs, so only dissolving things pay for it.
export const surfDisFS = surfFS.replace('//DIS', 'if(vE.x>0.){ float q=n3(vW*7.); if(q<vE.x) discard; }');

export const FSQ = HEAD + `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
export const skyVS = HEAD + `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,.99999,1.); }`;
export const skyFS = HEAD + SKY + `in vec2 uv; out vec4 o; uniform mat4 uIVP; uniform vec3 uCam; void main(){ vec4 p=uIVP*vec4(uv*2.-1.,1.,1.); o=vec4(skyFull(normalize(p.xyz/p.w-uCam)),1.); }`;

// Water and lava surfaces: refraction of the resolved scene, waves, foam at the lip.
export const waterVS = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aD; uniform mat4 uVP; uniform float uTime; out vec3 vW; out vec4 vD;
void main(){ vec3 p=aP; if(aD.x>.5){ p.y+=(sin(p.x*1.3+uTime*1.7)+sin(p.x*2.9-uTime*2.3+p.z))*.035*aD.z; } vW=p; vD=aD; gl_Position=uVP*vec4(p,1.); }`;
export const waterFS = HEAD + SKY + LIGHTS + FOG + `in vec3 vW; in vec4 vD; out vec4 o; uniform sampler2D uScene; uniform vec2 uRes; uniform vec3 uWaterA,uWaterB;
void main(){ vec2 su=gl_FragCoord.xy/uRes; bool top=vD.x>.5&&vD.y>.5; float dep=vD.w; vec3 Vv=normalize(uCam-vW);
 if(vD.z<.5){ // lava
  vec2 q=top?vW.xz*vec2(.8,.8):vec2(vW.x*.8,vW.y*1.1); float f=fbm(q+vec2(uTime*.12,uTime*.05)+fbm(q*2.-uTime*.1)); float cr=smoothstep(.38,.62,f); vec3 c=mix(vec3(6.,1.35,.12),vec3(.22,.03,.015),cr); c+=vec3(9.,4.,.8)*pow(1.-cr,6.)*.5; if(!top) c*=mix(.35,1.,exp(-dep*.6)); c+=vec3(5.,2.2,.3)*smoothstep(.16,0.,dep)*step(.5,1.-float(top)); o=vec4(fogged(c,vW),.05); return; }
 float n=fbm(vW.xz*1.5+uTime*.25+vW.y)-.5; vec2 off=vec2(sin(vW.y*5.+uTime*2.+vW.x*2.),cos(vW.x*4.+uTime*1.6))*.0035+n*.006;
 if(top){ vec3 N=normalize(vec3((fbm(vW.xz*2.+uTime*.4)-.5)*.7,1.,(fbm(vW.zx*2.-uTime*.35)-.5)*.7)); float fr=.05+.95*pow(1.-max(dot(N,Vv),0.),4.); vec3 rf=skyBase(reflect(-Vv,N)); vec3 bg=texture(uScene,su+N.xz*.02).rgb; vec3 c=mix(bg*uWaterA*1.6+uWaterB*.25,rf,clamp(fr,0.,.85)); float sp=pow(max(dot(reflect(-Vv,N),uSunDir),0.),120.); c+=uSunCol*sp*5.; c+=vec3(.7)*smoothstep(.62,.8,n2(vW.xz*3.+uTime*.3))*.12; o=vec4(fogged(c,vW),.3); return; }
 vec3 bg=texture(uScene,su+off).rgb; float ab=clamp(dep*.11,0.,.85); vec3 c=mix(bg*mix(vec3(1.),uWaterA*1.7,.75),uWaterB,ab*.55+.12);
 float ca=0.; vec2 p=vW.xy*.75; for(int i=0;i<3;i++){ p+=vec2(sin(p.y*1.6+uTime*.6),cos(p.x*1.4-uTime*.5)); ca+=.02/(abs(sin(p.x+p.y))+.06);} c+=uSunCol*ca*.35*exp(-dep*.22);
 vec2 gu=giUV(vW.xy); c+=texture(uGI,gu).rgb*uGIK*.14*(uWaterA+.2); float wv=texture(uWave,gu).r; c+=vec3(.8,1.,.95)*wv*wv*2.;
 float lip=smoothstep(.1,.02,abs(dep-.03)); c+=(uSunCol*.6+.35)*lip*.8*vD.z; o=vec4(fogged(c,vW),.3); }`;

// Instanced camera-facing particles. shape: 0 soft glow, 1 spark, 2 smoke, 3 leaf, 4 ring, 5 snowflake, 6 bubble
export const partVS = HEAD + `layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; layout(location=2) in vec4 iS; uniform mat4 uVP; uniform vec3 uRight,uUp; out vec2 q; out vec4 vC; flat out int sh; flat out float vA; out vec3 vW;
void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; q=c; float cs=cos(iS.x),sn=sin(iS.x); vec2 s=vec2(c.x*iS.z,c.y)*iP.w; s=vec2(s.x*cs-s.y*sn,s.x*sn+s.y*cs); vec3 w=iP.xyz+uRight*s.x+uUp*s.y; vC=iC; sh=int(iS.y+.5); vA=fract(iS.y)>.1?0.:.62; vW=w; gl_Position=uVP*vec4(w,1.); }`;
export const partFS = HEAD + NOISE + `in vec2 q; in vec4 vC; flat in int sh; flat in float vA; in vec3 vW; out vec4 o; uniform sampler2D uDepth; uniform vec2 uRes,uNF; uniform vec3 uCam;
float lin(float z){z=z*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
void main(){ float r=length(q),a=0.; vec3 c=vC.rgb; float add=1.;
 if(sh==0) a=pow(max(1.-r,0.),2.2); else if(sh==1) a=pow(max(1.-r,0.),1.2)*1.4; else if(sh==2){ a=smoothstep(1.,.1,r+fbm(q*1.6+vC.a*3.+vW.xy*.3)*.7-.25)*.55; add=0.; }
 else if(sh==3){ float w=abs(q.x)-(1.-q.y*q.y)*.42; a=smoothstep(.04,-.04,w); c*=.75+.35*step(0.,q.x); add=0.; } else if(sh==4) a=smoothstep(.12,.0,abs(r-.86))*1.2; else if(sh==5){ a=smoothstep(.9,.2,r); add=.25; }
 else { a=smoothstep(.12,0.,abs(r-.8))*.8+smoothstep(.22,0.,length(q-vec2(-.35,.4)))*.9; add=.5; }
 float d=lin(texture(uDepth,gl_FragCoord.xy/uRes).r)-lin(gl_FragCoord.z); a*=clamp(d*(sh==2?1.2:4.),0.,1.)*vC.a; if(a<.002) discard; o=vec4(c*a,min(a,1.)*(1.-add*(1.-vA))); }`;

// ---- 2D light: emission map, radiance cascades, wave equation ----
export const emitVS = HEAD + `layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; uniform vec4 uGIR; out vec2 q; out vec4 vC; void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; q=c; vC=iC; vec2 p=(iP.xy+c*iP.z-uGIR.xy)/uGIR.zw; gl_Position=vec4(p*2.-1.,0.,1.); }`;
export const emitFS = HEAD + `in vec2 q; in vec4 vC; out vec4 o; void main(){ float r=length(q); if(r>1.) discard; o=vec4(vC.rgb*smoothstep(1.,.3,r),0.); }`;
export const occFS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uTerr,uWave; uniform vec4 uGIR; uniform vec2 uTS; uniform vec3 uFluidC; void main(){ vec2 w=uGIR.xy+uv*uGIR.zw; vec4 t=texture(uTerr,w*2./uTS); float s=smoothstep(.35,.65,t.r); if(w.x<0.||w.x*2.>uTS.x) s=1.; float wv=texture(uWave,uv).r; o=vec4(t.g*vec3(2.6,.62,.08)+t.b*uFluidC+vec3(1.,.75,.42)*min(wv*wv,1.)*.5*(1.-s),s); }`;
export const rcFS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uEm,uPrev; uniform int uL,uN; uniform vec2 uSz; uniform vec3 uSkyAmb;
vec4 march(vec2 a,vec2 d,float t0,float t1){ int n=clamp(int((t1-t0)/1.5),2,14); float st=(t1-t0)/float(n); vec3 c=vec3(0.); float T=1.; for(int i=0;i<n;i++){ vec2 p=(a+d*(t0+(float(i)+.5)*st))/uSz; if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.)))) break; vec4 e=texture(uEm,p); float s=exp(-e.a*st*.17); c+=T*e.rgb*st*.16; T*=s; if(T<.01) break; } return vec4(c,T); }
void main(){ int sp=1<<uL; int k=2<<uL; ivec2 px=ivec2(gl_FragCoord.xy); ivec2 pc=ivec2(uSz)/sp; ivec2 tile=px/pc; // direction-major atlas: k*k... tiles of probes
 int nd=sp; if(tile.x>=sp||tile.y>=sp){o=vec4(0.);return;} ivec2 pi=px-tile*pc; vec2 pos=(vec2(pi)+.5)*float(sp); int base=tile.y*nd+tile.x; float cnt=float(nd*nd*4); float t0=uL==0?0.:pow(4.,float(uL-1))*2.; float t1=pow(4.,float(uL))*2.; vec4 acc=vec4(0.);
 for(int j=0;j<4;j++){ int di=base*4+j; float an=(float(di)+.5)/cnt*6.2831853; vec2 d=vec2(cos(an),sin(an)); vec4 r=march(pos,d,t0,t1);
  if(uL<uN-1){ int s2=sp*2; ivec2 p2=ivec2(uSz)/s2; ivec2 t2=ivec2(di%s2,di/s2); vec2 q=clamp(pos/float(s2),vec2(.5),vec2(p2)-.5); vec4 up=texture(uPrev,(vec2(t2*p2)+q)/uSz); r=vec4(r.rgb+r.a*up.rgb,r.a*up.a); } else r.rgb+=r.a*uSkyAmb*max(d.y,0.);
  acc+=r; }
 o=acc*.25; }`;
// Stable while 8 * .25 < 4 - 2 * 8 * .05. Keep notes out here: a line comment inside a one-line shader hides the rest of it.
export const waveFS = HEAD + NOISE + `in vec2 uv; out vec4 o; uniform sampler2D uW,uTerr; uniform vec4 uGIR; uniform vec2 uTS,uShift,uPx; uniform vec4 uSrc[6]; uniform int uNS; uniform float uDamp;
float sol(vec2 u){ vec2 w=uGIR.xy+u*uGIR.zw; return step(.5,texture(uTerr,w*2./uTS).r); }
void main(){ vec2 u=uv+uShift; vec2 c=any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))?vec2(0.):texture(uW,u).rg; float s=sol(uv); float wet=any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))?0.:texture(uW,u).b,wa=0.; float L=0.,Q=0.,ve=c.r-c.g;
 for(int i=0;i<4;i++){ vec2 d=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); vec2 q=u+d*uPx; float b=sol(uv+d*uPx); vec3 h3=texture(uW,q).rgb; vec2 h=h3.rg; wa+=h3.b; L+=mix(h.r,c.r,b)-c.r; Q+=mix(h.r-h.g,ve,b)-ve; }
 float n=(2.*c.r-c.g+L*.25+Q*.05); n=mix(c.r,n,1.)*uDamp; vec2 w=uGIR.xy+uv*uGIR.zw; for(int i=0;i<uNS;i++){ float d=length(w-uSrc[i].xy); n+=uSrc[i].w*exp(-pow(d/uSrc[i].z,2.)*3.); }
 vec2 e=min(uv,1.-uv)*24.; n*=clamp(min(e.x,e.y),.0,1.)*.04+.96; float dry=.9958+.0032*n2(w*.9); wet=max(mix(wet,wa*.25,.8)*dry-.0004,smoothstep(.05,.42,abs(n))*(1.-s)); o=vec4(s>.5?0.:clamp(n,-3.,3.),c.r*(s>.5?0.:1.),clamp(wet,0.,1.),1.); }`;

// ---- post ----
export const ssaoFS = HEAD + NOISE + `in vec2 uv; out vec4 o; uniform sampler2D uDepth; uniform mat4 uIP; uniform vec2 uPx; uniform float uPS;
vec3 vp(vec2 u){ float z=texture(uDepth,u).r; vec4 p=uIP*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }
void main(){ vec3 P=vp(uv); if(-P.z>70.){o=vec4(1.);return;} vec3 dx=vp(uv+vec2(uPx.x,0.))-P,dx2=P-vp(uv-vec2(uPx.x,0.)),dy=vp(uv+vec2(0.,uPx.y))-P,dy2=P-vp(uv-vec2(0.,uPx.y)); vec3 N=normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2,abs(dy.z)<abs(dy2.z)?dy:dy2));
 float a=h21(gl_FragCoord.xy)*6.283,s=0.; float rad=1.1; for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float an=a+float(i)*2.4; vec2 u=uv+vec2(cos(an),sin(an))*sqrt(f)*rad*uPS/-P.z*vec2(uPx.x/uPx.y,1.); vec3 d=vp(u)-P; float l=length(d); s+=max(dot(N,d)/(l+.001)-.08,0.)*smoothstep(rad*2.,rad*.3,l); }
 o=vec4(pow(clamp(1.-s/12.*2.1,0.,1.),1.5)); }`;
export const blurFS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT,uDepth; uniform vec2 uD; void main(){ float d0=texture(uDepth,uv).r,s=0.,w=0.; for(int i=-3;i<=3;i++){ vec2 u=uv+uD*float(i); float d=texture(uDepth,u).r; float k=exp(-abs(d-d0)*900.)*exp(-float(i*i)*.12); s+=texture(uT,u).r*k; w+=k; } o=vec4(s/w); }`;
export const downFS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uTh; void main(){ vec3 c=texture(uT,uv).rgb*4.; vec2 p=uPx; c+=texture(uT,uv+p*vec2(1,1)).rgb+texture(uT,uv+p*vec2(-1,1)).rgb+texture(uT,uv+p*vec2(1,-1)).rgb+texture(uT,uv+p*vec2(-1,-1)).rgb; c/=8.; if(uTh>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uTh*.6,uTh*1.6,l); c=min(c,vec3(12.)); } o=vec4(c,1.); }`;
export const upFS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uK; void main(){ vec2 p=uPx; vec3 c=texture(uT,uv).rgb*4.; c+=(texture(uT,uv+vec2(p.x,0)).rgb+texture(uT,uv-vec2(p.x,0)).rgb+texture(uT,uv+vec2(0,p.y)).rgb+texture(uT,uv-vec2(0,p.y)).rgb)*2.; c+=texture(uT,uv+p).rgb+texture(uT,uv-p).rgb+texture(uT,uv+vec2(p.x,-p.y)).rgb+texture(uT,uv+vec2(-p.x,p.y)).rgb; o=vec4(c/16.*uK,1.); }`;
export const raysFS = HEAD + NOISE + `in vec2 uv; out vec4 o; uniform sampler2D uT,uDepth; uniform vec3 uSun; void main(){ vec2 d=(uSun.xy-uv)/36.*.9; vec2 u=uv+d*h21(gl_FragCoord.xy); float w=1.; vec3 s=vec3(0.); for(int i=0;i<36;i++){ float z=texture(uDepth,u).r; if(z>.9999) s+=min(texture(uT,u).rgb,vec3(3.))*w; w*=.955; u+=d; } o=vec4(s/36.*uSun.z,1.); }`;
export const dofFS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT,uDepth; uniform vec2 uPx,uNF; uniform vec3 uDof; float lin(float z){z=z*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
float coc(vec2 u){ float d=lin(texture(uDepth,u).r); float f=d-uDof.x; f=sign(f)*max(abs(f)-uDof.y,0.); return clamp(abs(f)/d*uDof.z,0.,1.); }
void main(){ float c0=coc(uv); vec3 s=min(texture(uT,uv).rgb,vec3(8.)); float w=1.; float d0=lin(texture(uDepth,uv).r); for(int i=1;i<22;i++){ float r=sqrt(float(i)/22.)*9.; float a=float(i)*2.39996; vec2 u=uv+vec2(cos(a),sin(a))*r*uPx; float c=coc(u); float d=lin(texture(uDepth,u).r); if(d>d0+.5) c=min(c,c0*1.5); float k=smoothstep(r-1.5,r+.5,c*9.); vec3 q=min(texture(uT,u).rgb,vec3(8.)); s+=q*k; w+=k; } o=vec4(s/w,texture(uT,uv).a); }`;
export const compFS = HEAD + NOISE + `in vec2 uv; out vec4 o; uniform sampler2D uT,uAO,uBloom,uRays,uDepth,uGI,uWave; uniform mat4 uIVP; uniform vec4 uGIR; uniform vec3 uCam; uniform float uTime,uHush,uFade,uAb,uVig,uMist,uSat,uFlash,uSlow,uRew,uExp; uniform vec4 uCols[10]; uniform int uNC; uniform vec3 uShG,uHiG,uFadeC; uniform vec4 uShock[4]; uniform vec2 uAsp; uniform vec2 uRes; uniform vec2 uInk; uniform float uBoil,uTide,uNar; uniform sampler2D uPaint; uniform vec2 uPtS; float n21(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float hatch(vec2 hp,float fq,float wob,vec2 w,float pr){ vec2 t=abs(fract(vec2(hp.x+hp.y,hp.x-hp.y)*fq*.16+wob)-.5)*2.; const float aa=.16; float a=smoothstep(-aa,aa,t.x-1.+w.x*pr)*smoothstep(0.,.1,w.x),b=smoothstep(-aa,aa,t.y-1.+w.y*pr)*smoothstep(0.,.1,w.y); return max(a,b)*.7; }
vec3 aces(vec3 x){ x*=.62; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=uv;
 for(int i=0;i<4;i++) if(uShock[i].w>0.){ vec2 d=(uv-uShock[i].xy)*uAsp; float l=length(d); float k=exp(-pow((l-uShock[i].z)*16.,2.))*uShock[i].w; u-=d/(l+.001)*k*.03/uAsp; }
 if(uRew>0.){ float ln=floor(uv.y*180.); u.x+=(h21(vec2(ln,floor(uTime*24.)))-.5)*.012*uRew*step(.75,h21(vec2(ln*.1,floor(uTime*12.)))); }
 vec2 cd=u-.5; float ab=uAb+uSlow*.0035+uRew*.004; vec3 c; if(ab>.0002){ c=vec3(texture(uT,u-cd*ab).r,texture(uT,u).g,texture(uT,u+cd*ab).b); } else c=texture(uT,u).rgb;
 float z=texture(uDepth,u).r; c*=mix(1.,texture(uAO,u).r,z<.9999?.9:0.);
 vec4 wp=uIVP*vec4(vec3(u,z)*2.-1.,1.); wp/=wp.w; vec4 a=uIVP*vec4(u*2.-1.,-1.,1.); a/=a.w; vec3 rd=normalize(wp.xyz-uCam); vec2 pl=rd.z<-.01?uCam.xy-rd.xy*uCam.z/rd.z:wp.xy; vec2 gu=(pl-uGIR.xy)/uGIR.zw;
 if(uMist>0.&&all(greaterThan(gu,vec2(.01)))&&all(lessThan(gu,vec2(.99)))){ float air=smoothstep(1.6,-.6,wp.z); vec3 gm=texture(uGI,gu).rgb; gm=gm/(1.+dot(gm,vec3(.33))*.7); c+=gm*uMist*(.4+.6*air); float w=texture(uWave,gu).r; float gx=texture(uWave,gu+vec2(.004,0.)).r-w; c+=vec3(1.,.8,.5)*min(w*w*.35+abs(gx)*1.1,.8)*.5*air; }
 // ink line from depth creases, which varies in weight and is redrawn a few times a second, as a hand would
 float zl=1./max(1.-z,1e-5)/uNar; float bt=floor(uTime*5.)*uBoil; vec2 nq=uv*uRes/max(uRes.y,1.)*11.; float sc=max(uRes.y/900.,.8); vec2 jt=(vec2(n21(nq+bt*7.3),n21(nq+bt*3.1+40.))-.5)*2.6*sc/uRes; vec2 ij=u+jt; float zi=1./max(1.-texture(uDepth,ij).r,1e-5);
 vec2 ip=vec2(1.+1.7*smoothstep(30.,12.,zl*.5))*(.55+.9*n21(nq*.6+17.))*sc/uRes; float zn=max(max(1./max(1.-texture(uDepth,ij+vec2(ip.x,0.)).r,1e-5),1./max(1.-texture(uDepth,ij-vec2(ip.x,0.)).r,1e-5)),max(1./max(1.-texture(uDepth,ij+vec2(0.,ip.y)).r,1e-5),1./max(1.-texture(uDepth,ij-vec2(0.,ip.y)).r,1e-5)));
 float ink=smoothstep(.035,.09,(zn-zi)/zi)*smoothstep(34.,17.,zi*.5/uNar)*step(zi,9e4); c*=1.-ink*.88;
 c+=texture(uRays,u).rgb*.55; c+=texture(uBloom,u).rgb*.42;
 // The Hush: colour exists only near bells that have been rung
 float col=1.-uHush; for(int i=0;i<uNC;i++){ float d=length((pl-uCols[i].xy)*vec2(1.,1.1)); float e=(fbm(pl*.35+uCols[i].w)-.5)*7.; float k=smoothstep(uCols[i].z,uCols[i].z-7.,d+e*min(uCols[i].z*.12,1.)); col=max(col,k); float rg=smoothstep(1.4,0.,abs(d+e*.6-uCols[i].z)); c+=vec3(1.,.75,.35)*rg*.12*uHush*step(.5,uCols[i].z)*smoothstep(70.,20.,uCols[i].z); }
 if(uTide>-900.) col=max(col,smoothstep(uTide,uTide-7.,pl.x+(fbm(pl*.22+9.)-.5)*11.)); // everything behind the last bell keeps its colour
 vec2 pu=pl/uPtS; if(all(greaterThan(pu,vec2(0.)))&&all(lessThan(pu,vec2(1.)))) col=max(col,smoothstep(0.,1.,texture(uPaint,pu).r));
 vec3 lamp=vec3(0.); float wet=0.; if(all(greaterThan(gu,vec2(.01)))&&all(lessThan(gu,vec2(.99)))){ wet=texture(uWave,gu).b; lamp=texture(uGI,gu).rgb; } col=max(col,smoothstep(.06,.7,wet)); float pn=fbm(pl*.8+3.); col=clamp(col+(pn-.5)*1.15*(1.-abs(col*2.-1.)),0.,1.); col=smoothstep(.2,.72,col); float brim=uHush*smoothstep(.02,.3,col)*smoothstep(.95,.45,col);
 float l=dot(c,vec3(.25,.62,.13)); float keep=1.-texture(uT,u).a; float vivid=smoothstep(.7,1.8,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b))); col=max(col,max(smoothstep(.04,.5,keep),vivid*.7*smoothstep(1.6,3.2,l))); c=mix(vec3(l),c,uSat); c=mix(c,l*vec3(.62,.8,1.25),uSlow*.55); c=mix(c,l*vec3(1.2,1.,.72),uRew*.7);
 c*=uExp; c=aces(c); float g=dot(c,vec3(.33)); c*=mix(uShG,uHiG,smoothstep(0.,.8,g)); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.32); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.16);
 c*=1.-brim*vec3(.16,.2,.24); // pigment gathers at the wet edge
 if(col<.999){ float L=pow(clamp(dot(c,vec3(.3,.59,.11))*uInk.x,0.,1.),uInk.y); float ds=zl*.5; float near=smoothstep(46.,12.,ds); float lf=log2(300./clamp(ds*uNar,8.,90.)),f0=exp2(floor(lf)),fb=smoothstep(.3,.7,fract(lf)); vec2 hp=vec2(wp.x+wp.z*.6,wp.y+wp.z*.35); float wob=(n21(hp*.9)-.5)*.28+(n21(hp*7.+bt*1.7)-.5)*.13;
  float pr=.75+.5*n21(hp*2.3); vec2 wd=vec2(smoothstep(.5,.06,L)*.62,smoothstep(.2,.01,L)*.55); float ht=z>.9999?0.:mix(fb<1.?hatch(hp,f0,wob,wd,pr):0.,fb>0.?hatch(hp,f0*2.,wob,wd,pr):0.,fb);
  vec3 paper=vec3(.93,.885,.775)*(.965+.05*n21(uv*uRes*.35)); vec3 inkc=mix(vec3(.45,.46,.5),vec3(.1,.09,.13),near); float wash=smoothstep(.0,.75,L); vec3 sk=paper*mix(.6,1.,floor(wash*3.+.5)/3.); sk=mix(sk,paper,smoothstep(20.,85.,ds)*.6*step(z,.9999)); sk=mix(sk,inkc,ht*mix(.35,1.,near)*mix(1.,.4,smoothstep(-4.6,-6.5,wp.z))); float ground=step(abs(wp.z+2.),3.6)*step(z,.9999); sk*=mix(1.,.86,ground);
  float lp=max(lamp.r,max(lamp.g,lamp.b)); sk*=mix(vec3(1.),pow(lamp/(lp+.001),vec3(.6)),smoothstep(.25,1.6,lp)*.7); // lamps tint the paper
  sk=mix(sk,vec3(.09,.08,.12),ink*.95);
  c=mix(sk,c,col); }
 float v=dot(cd*vec2(1.,.9),cd*vec2(1.,.9)); c*=1.-v*uVig; c+=uFlash*mix(.18,1.,col); c=mix(c,uFadeC,uFade); c+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.008; o=vec4(c,dot(c,vec3(.3,.59,.11))); }`;
export const fxaaFS = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main(){ vec4 M=texture(uT,uv); float m=M.a,nw=texture(uT,uv+vec2(-1,-1)*uPx).a,ne=texture(uT,uv+vec2(1,-1)*uPx).a,sw=texture(uT,uv+vec2(-1,1)*uPx).a,se=texture(uT,uv+vec2(1,1)*uPx).a; float lo=min(m,min(min(nw,ne),min(sw,se))),hi=max(m,max(max(nw,ne),max(sw,se))); if(hi-lo<max(.04,hi*.1)){ o=vec4(M.rgb,1.); return; }
 vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float r=1./(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03125,.0078)); d=clamp(d*r,-8.,8.)*uPx; vec3 A=.5*(texture(uT,uv+d*(1./3.-.5)).rgb+texture(uT,uv+d*(2./3.-.5)).rgb); vec3 B=A*.5+.25*(texture(uT,uv-d*.5).rgb+texture(uT,uv+d*.5).rgb); float lb=dot(B,vec3(.3,.59,.11)); o=vec4(lb<lo||lb>hi?A:B,1.); }`;
