#include <metal_stdlib>
using namespace metal;
typedef float2 V;
typedef float3 C;
typedef texture2d<float> Tex;
constant float PI=3.14159265;
constant C lime=C(184.,255.,60.)/255., paper=C(236.,235.,228.)/255., ink=C(5.)/255.;
constant C graphite=C(.115,.127,.119), moss=C(.202,.275,.093);
constexpr sampler sm(coord::normalized, address::clamp_to_edge,filter::linear);
float hash(V p){
 float3 p3=fract(p.xyx*float3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float sq(float a){return a*a;}
float g(float x){return exp(-x*x);}
float ease(float a,float b,float x){return smoothstep(0.,1.,saturate((x-a)/(b-a)));}
float out(float a,float b,float t){return 1.-pow(1.-saturate((t-a)/(b-a)),4.);}
float ramp(float a,float b,float t){return saturate((t-a)/(b-a));}
V rot(V v,float a){return V(v.x*cos(a)-v.y*sin(a),v.x*sin(a)+v.y*cos(a));}
float box(V q,V h,float r){
 V d=abs(q)-h+r;
 return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
}
float line(V p,V a,V b){
 V d=b-a;return length(p-a-d*saturate(dot(p-a,d)/dot(d,d)));
}
float mask(float v,float aa=.78){return ease(aa,-aa,v);}
float glyph(Tex type,int n,V p,V wh){
 V uv=p/wh+.5;
 if(any(abs(uv-.5)>.505))return 0.;
 return type.sample(sm,(V(n%2*2048,n/2*256)+16.+uv*V(2016,224))/4096.).r;
}
float text(Tex type,int n,V p,float x,float y,float w,float h){
 return glyph(type,n,p-V(x,y),V(w,h));
}
float noise(V p){
 V i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+V(1,0)),f.x),mix(hash(i+V(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(V p){
 float a=.5,v=0.;
 for(int i=0;i<5;i++){v+=a*noise(p);p=rot(p,.61)*2.11+5.;a*=.5;}
 return v;
}
float sdf2(Tex d,V p){
 V k=clamp(p,V(-1.19,-.69),V(1.19,.69));
 return d.sample(sm,.5+k/V(2.4,1.4)).r+length(p-k);
}
float typeAt(Tex tx,int i,V p,float h){
 if(h<.2)return 0.;
 return glyph(tx,i,p,V(h*asp[i],h));
}
float spring(float a,float b,float x){
 float u=ramp(a,b,x);return 1.-cos(9.4*u)*pow(1.-u,5.);
}
float zip(float a,float b,float x){
 float r=ramp(a,b,x);return r*r*r/(r*r*r+pow(1.-r,3.));
}
float arrow(V q){
 return min(line(q,V(-.64,.64),V(.59,-.59)),min(line(q,V(-.51,-.59),V(.59,-.59)),line(q,V(.59,-.59),V(.59,.51))))-.114;
}
float waveicon(V q,float t){
 float i=round(q.x/.335);
 float a=.12+.48*g(i*.71)+.14*sin(4.*i+t);
 return abs(i)>2.?1.:line(q,V(.335*i,-a),V(.335*i,a))-.122;
}
C cursor(C c,V p,float a,float sc){
 V q=rot(p,-.16+a)/max(.001,sc);
 float v=max(max(-q.x+.13*q.y,.74*q.x-q.y),min(.98*q.x+q.y-82.,.255*q.x+q.y-60.));
 c*=1.-.24*exp(-max(0.,v-9.)*.106);
 c=mix(c,C(1),mask(v-6.,.76));
 return mix(c,ink,mask(v));
}
C backdrop(V p,float b){
 V k=p/V(800.,450.);
 float haze=g(length(k-V(.57*sin(.84*b),.85))*.89);
 float sheen=g((k.y+.34*k.x-.48+.15*sin(.7*b))*2.);
 return ink+lime*(.042*haze+.021*sheen);
}
C opener(Tex tx,Tex home,Tex lab,V p,float b){
 float pull=out(-.2,.98,b), punch=zip(1.21,2.52,b);
 // Drag the hand-drawn underline across the title, then unfurl it to fill the screen.
 float draw=out(-.13,1.12,b);
 float grow=zip(1.10,2.18,b);
 float left=-560.-550.*grow, right=mix(left,544.+550.*grow,draw);
 float px=clamp(p.x,left,right);
 float f=ramp(left,right,px);
 float y=(1.-grow)*(164.-34.*f+11.*sin(f*7.9)+6.*cos(f*17.));
 y+=sin(grow*PI)*102.*sin(f*6.28-b*4.);
 float h=13.+7.*sin(PI*f)+660.*grow;
 float d=length(p-V(px,y))-h;
 float stripe=mask(d)*(1.-ease(1.63,2.38,b));
 C c=mix(backdrop(p,b),lime,stripe);
 float z=(1.+.42*(1.-pull)+.12*b+4.*punch);
 for(int i=0;i<2;i++){
  float s=i==0?-1.:1.;
  float x=s*(227.+174.*(1.-spring(-.02,.92,b))+404.*punch);
  V q=p/z-V(x,0);
  c=mix(c,mix(paper,ink,stripe),typeAt(tx,i,q,176.));
 }
 if(b<1.6){
  float lead=right;
  float tip=(1.-grow)*(130.+11.*sin(7.9)+6.*cos(17.))+sin(grow*PI)*102.*sin(6.28-b*4.);
  c=cursor(c,p-V(lead,tip),-.35+.4*draw,1.39*(1.-ease(1.16,1.6,b)));
 }
 float a=out(1.81,2.53,b);
 V q=p/(.18+.82*a+.08*(b-2.));
 c=mix(c,mix(lime,ink,stripe),typeAt(tx,27,q,114.)*a);
 // Two website filmstrips run in opposite directions and spill into the next page.
 for(int i=0;i<2;i++){
  float s=i==0?-1.:1.;
  V v=rot(p,-.096+.045*sin(b*1.5));
  v.y-=s*(308.+350.*(1.-out(1.94,2.95,b))+490.*ease(3.21,4.2,b));
  v.x+=s*(485.*b-952.*(1.-a));
  float idx=floor((v.x+223.)/446.);
  V uv=V(v.x-idx*446.,v.y)/V(425.,239.)+.5;
  float d=box(V(v.x-idx*446.,v.y),V(212.5,119.5),12.);
  C img=(int(idx)+i)%2==0?home.sample(sm,uv).rgb:lab.sample(sm,uv).rgb;
  c=mix(c,img,mask(d));
 }
 return c;
}
C hero(Tex tx,Tex home,C prev,V p,float b){
 float enter=out(3.72,5.08,b);
 float curl=ease(4.99,6.17,b);
 float h=1.6*pow(1.-enter,2.);
 V ctr=V(1130.*(1.-enter)+410.*curl,-135.*sin(enter*PI)+47.*curl);
 float rotA=(1.-enter)*.47-.067+.029*(b-4.);
 float scale=.826+.043*(b-4.)+.58*curl;
 V q=rot(p-ctr,-rotA)/scale;
 q.x+=h*q.y*.53;
 float d=box(q,V(800,450),30.);
 C c=prev*(1.-.26*exp(-max(0.,d)*.021));
 c=mix(c,moss,mask(d-5.));
 V uv=q/V(1600,900)+.5;
 C site=home.sample(sm,uv).rgb;
 if(uv.x<.32&&uv.x>.04&&abs(uv.y-.44)<.009)site=home.sample(sm,V(.361,uv.y)).rgb;
 c=mix(c,site,mask(d));
 float label=spring(4.,5.18,b)*(1.-ease(5.16,5.87,b));
 if(label>0.){
  V l=rot(p-V(-437,-344),.15)/label;
  c=mix(c,lime,mask(box(l,V(224.,58.),58.)));
  c=mix(c,ink,typeAt(tx,4,l+V(22,0),49.));
  c=mix(c,ink,mask(arrow((l-V(161.,0.))/31.)*31.));
 }
 // The underline follows the pointer, stretches, and springs into a waveform.
 V first=rot(V(-708.,-54.)*scale,rotA)+ctr;
 V last=rot(V(-343.,-54.)*scale,rotA)+ctr;
 float stretch=ease(6.,7.53,b);
 first=mix(first,V(-1070.,0),stretch); last=mix(last,V(1010.,0.),stretch);
 float x=clamp(p.x,first.x,last.x);
 float s=ramp(first.x,last.x,x);
 float y=mix(first.y,last.y,s)+(3.*sin(6.6*s)+1.4*cos(16.*s))*(1.-stretch);
 float wag=sin(PI*s)*114.*sin(stretch*7.+s*7.)*sin(stretch*PI);
 y+=wag;
 float fade=ease(6.,6.71,b);
 float thick=3.+29.*stretch+505.*zip(6.65,7.66,b);
 float dist=length(p-V(x,y))-thick;
 c=mix(c,mix(C(.46,.681,.138),mix(lime,ink,ease(6.87,7.44,b)),fade),mask(dist));
 V mouse=mix(V(880,266),last+V(-12,1),out(4.81,6.,b));
 mouse.y-=94.*sin(PI*ramp(4.81,6.,b));
 c=cursor(c,mouse.x>840.?V(-300):p-mouse,-.35+stretch,.93+.4*curl-.26*g((b-6.)*7.));
 return c;
}
C records(Tex ui,Tex tx,V p,float b){
 float a=out(7.46,8.7,b);
 float fly=zip(11.04,12.22,b);
 V v=rot(p,.083*sin(3.11*(b-7.5))*(1.-a));
 float idx=round(v.x/35.);
 float t=idx*.47+b*3.52;
 float wave=(.31+.69*sq(cos(.29*idx+b*1.14)))*(.47+.53*sq(sin(t)));
 float h=mix(0.,24.+277.*wave,a)*(1.-fly)+720.*fly;
 float gap=box(v-V(35.*idx,0),V(12.+7.*fly,h),min(12.,h));
 C c=mix(backdrop(p,b),lime,mask(gap)*ease(7.46,7.93,b)*(.81-.73*fly));
 float f=out(8.05,9.25,b);
 float move=ease(9.53,10.98,b);
 // Mobile UI cards pass behind the type following opposite arcs.
 for(int i=0;i<2;i++){
  float s=i==0?-1.:1.;
  V pos=V(s*(539.*cos(move*PI)+410.*(1.-f)),s*(610.*(1.-f)+214.*sin(move*PI)+54.*sin(1.94*b)));
  float theta=.16*s*cos(move*PI)+.14*sin(move*PI*2.)+.07*sin(b*1.86);
  pos.x-=s*538.*fly;
  V q=rot(p-pos,theta);
  float scale=(.65+.35*f+.1*s*sin(move*PI))*(1.-.82*fly);
  q/=scale;
  float d=box(q,V(156.,156.*19./9.),33.);
  V uv=q/V(312.,312.*19./9.)+.5;
  C panel=ui.sample(sm,V((float(i)+clamp(uv.x,.001,.999))/2.,uv.y)).rgb;
  c*=1.-.27*exp(-max(0.,d)*.037);
  c=mix(c,paper,mask(d-6.));
  c=mix(c,panel,mask(d));
 }
 // Three phrases tumble in independently like paper stickers.
 for(int i=0;i<3;i++){
  float ent=spring(8.1+.2*i,9.46+.2*i,b);
  float h=i==2?51.:119.;
  float w=i==2?225.:(i==1?284.:351.);
  float y=i==2?272.:(i==1?55.:-168.);
  V q=rot(p-V(36.*sin(b*1.7+i*2.),y+530.*(1.-ent)),(i==1?-.056:.062)+.6*(1.-ent)+fly*(i%2==0?1.:-1.));
  q/=(.25+.75*ent)*max(.001,1.-fly);
  int which=i==0?6:(i==1?7:(b<9.5?12:(b<10.35?21:13)));
  if(i==2){w=188.+20.*g((b-9.9)*3.);q/=1.-.16*g((b-9.5)*11.)-.16*g((b-10.35)*11.);}
  C bg=i==0?paper:(i==1?ink:lime);
  float d=box(q,V(w,i==2?58.:100.),i==2?58.:30.);
  c=mix(c,i==1?lime:ink,mask(d-5.)*ent);
  c=mix(c,bg,mask(d)*ent);
  c=mix(c,i==1?paper:ink,ent*typeAt(tx,which,q,h));
 }
 return c;
}
C stickerwall(Tex tx,Tex av,V p,float b){
 float snap=spring(11.91,13.09,b), f=out(12.1,13.6,b),ox=zip(14.37,15.97,b);
 float lift=zip(16.86,17.92,b),zoom=zip(18.64,20.18,b);
 C c=backdrop(p,b);
 V v=rot(p,-.18*(1.-f)+.024*sin(b*2.)*(1.-ox));
 v.y+=sin(v.x*.0057+(b-13.)*2.04+3.68)*60.*(1.-ox);
 for(int j=-4;j<=4;j++){
  float s=j%2==0?1.:-1.;
  float phase=abs(float(j));
  float open=out(12.05+phase*.095,13.49+phase*.11,b);
  float away=zip(14.38+.054*phase,15.96+.06*phase,b);
  float spacing=144.+(1.-f)*69.;
  V q=v;
  q.y-=float(j)*(spacing+away*170.)+sign(float(j))*510.*away;
  if(abs(q.y)>92.)continue;
  q.x+=s*((b-13.31)*267.+(1.-open)*792.)+sin(j*3.1)*435.;
  if(j==0){q.x+=s*away*445.;open*=ease(15.9,15.14,b);}
  float a=round(q.x/554.);
  V z=q-V(a*554.,0.);
  int id=(int(a)-j+40)%4;
  C tone=id==0?lime:(id==1?paper:(id==2?graphite:ink));
  C fg=id<2?ink:(id==2?paper:lime);
  if(open<.002)continue;
  float k=1.-open;
  float d=box(z+V(72.,0.),V(201.-125.*k,66.),66.);
  float r=length(z-V(206.,0.))-66.;
  if(id==3)c=mix(c,lime,mask(min(d,r)-2.5)*open);
  c=mix(c,tone,mask(min(d,r))*open);
  V a1=rot(z-V(206.,0.),.52*s*b+float(j)+s*3.*k);
  if(id%2==0)c=mix(c,fg,mask(arrow(a1/49.)*49.)*open);
  else c=mix(c,fg,mask(waveicon(a1/54.,b*3.9)*54.)*open);
  int label=id==3?11:8+id;
  c=mix(c,fg,typeAt(tx,label,z+V(72,0),(id==3?72.:60.)*open)*open);
 }
 float size=max(.002,snap);
 float path=zip(12.62,13.9,b);
 V center=V(1080.*sin(path*1.57),-281.*sin(path*PI));
 if(path<1.){
  V q=rot(p-center,b*1.69)/size;
  c=mix(c,paper,mask(length(q)-154.));
  c=mix(c,ink,mask(length(q)-146.));
  c=mix(c,lime,mask(waveicon(q/121.,b*6.)*121.));
 }
 float appear=spring(15.04,16.06,b);
 float tap=0.;
 for(int i=0;i<3;i++)tap+=g((b-16.-.35*i)*11.);
 V q=rot(p,-.11*(1.-appear))/(.44+.56*appear-.095*tap);
 float w=mix(511.,312.,lift),h=mix(97.,107.,lift);
 float d=box(q,V(w,h),h);
 if(b>14.83){
  c=mix(c,ink,mask(d-6.)*appear);
  c=mix(c,mix(paper,lime,saturate(tap+lift)),mask(d)*appear);
  c=mix(c,ink,typeAt(tx,17,q,71.)*appear*ease(.32,0.,lift));
  c=mix(c,ink,typeAt(tx,5,q+V(53,0),83.)*ease(.55,.98,lift));
  c=mix(c,ink,mask(arrow((q-V(216,0))/60.)*60.)*ease(.55,.98,lift));
 }
 for(int i=0;i<3;i++){
  float t=b-16.-.35*i;
  if(t>0.){
   float m=out(0.,.94,t);
   V z=rot(p-V(float(i-1)*142.,-218.+76.*(1.-m)),float(i-1)*.19+.45*(1.-m))/max(.002,m);
   C bg=i==0?graphite:(i==1?paper:lime);
   c=mix(c,bg,mask(length(z)-65.)*ease(17.42,16.98,b));
   c=mix(c,i==0?paper:ink,typeAt(tx,29+i,z,68.)*ease(17.42,16.98,b));
  }
 }
 V at=mix(V(836,481),V(-205,26),out(15.05,16.04,b));
 at+=V(415,-16)*ease(16.91,18.43,b);
 V target=V(214.,0.);
 // The northeast arrow escapes from the Creative switch and drags the next page with it.
 if(b>18.48){
  V w=rot(p-target+target*zoom,zoom*2.37)/(1.+22.*zoom);
  c=mix(c,mix(ink,lime,ease(.08,.38,zoom)),mask(arrow(w/60.)*60.));
 }
 return cursor(c,p-at,.23*lift,1.34-.28*tap-.32*g((b-18.58)*13.)-1.34*ease(18.66,19.36,b));
}
// The Creative link lifts off the page as a rounded, extruded arrow.
C linkRotate(C p,float t){
 p.xy=rot(p.xy,.20*sin(t*2.7)-.16);
 p.xz=rot(p.xz,-.82*cos(t*2.06));
 p.yz=rot(p.yz,.44*sin(2.84*t));
 return p;
}
float linkDist(C p){
 float outline=arrow(p.xy)+.114;
 V a=V(outline-.098,abs(p.z)-.036);
 return length(max(a,0.))+min(max(a.x,a.y),0.)-.109;
}
C linkArrow(C c,V p,float r,float t){
 V uv=p/r;
 if(length(uv)>1.2)return c;
 C ro=linkRotate(C(uv,-1.7),t),rd=linkRotate(C(0,0,1),t);
 C pos;
 float l=.45;
 bool hit=false;
 for(int i=0;i<49;i++){
  pos=ro+l*rd;float d=linkDist(pos);
  if(d<.0013){hit=true;break;}
  if(l>2.9)break;
  l+=d*.82;
 }
 if(!hit)return c;
 C e=C(.004,0.,0.);
 C n=normalize(C(linkDist(pos+e)-linkDist(pos-e),linkDist(pos+e.yxy)-linkDist(pos-e.yxy),linkDist(pos+e.yyx)-linkDist(pos-e.yyx)));
 C v=reflect(rd,n);
 v.xz=rot(v.xz,t*.45);
 float horizon=v.y+.23*sin(5.*v.x+2.6*v.z+t);
 float fres=pow(max(0.,1.+dot(n,rd)),3.);
 float face=dot(n,linkRotate(normalize(C(-.6,-.81,-.43)),t));
 C paint=mix(C(.109,.21,.012),lime,saturate(.66+.48*face));
 C col=paint+.19*lime*g(horizon*2.);
 col+=C(.96,1.,.86)*(.46*g((horizon+.55)*6.)+.87*g((horizon+.47)*21.));
 col+=paper*(.55*g((horizon-.37)*6.)+.45*g((horizon-.49)*31.));
 col+=lime*.58*g((v.x-.76)*9.)*ease(-.4,.4,v.z);
 col+=fres*C(.59,.62,.32);
 col+=C(.95,.97,1.)*pow(saturate(face),24.);
 return col;
}
C labPage(Tex lab,V p,float b){
 float enter=out(19.67,21.03,b);
 float lift=zip(22.83,24.38,b);
 float z=.95+.26*(1.-enter)+.018*(b-20.)+lift*.48;
 V v=rot(p,.089*(1.-enter)-lift*.15)/z;
 V uv=v/V(1600,900)+.5;
 float i=clamp(floor((uv.y-.321)*5.13),0.,2.);
 float reveal=out(19.59+i*.31,21.28+i*.31,b);
 float x=(.997-reveal)*(i==1.?1.:-1.);
 V coord=V(uv.x+x,uv.y);
 C page=lab.sample(sm,coord).rgb;
 float k=sin(p.x*.008+p.y*.006+b*1.52+fbm(p*.003+b*.24)*5.);
 C light=lime*((.03+.13*sq(.5+.5*k))*ease(-650.,580.,p.x));
 C c=C(.025,.025,.028)+light;
 if(all(abs(coord-.5)<.5))c+=max(page-.02,0.)*reveal;
 return c;
}
C comparePages(Tex home,Tex lab,Tex tx,V p,float b){
 float u=b-24.;
 float travel=zip(1.21,2.7,u);
 float away=zip(3.47,4.52,u);
 float activeX=mix(-382.,382.,travel);
 C c=backdrop(p,b);
 // One shared baseline and a moving highlight link the two real home pages.
 c+=lime*.105*g(length((p-V(activeX,193.))*V(.0022,.006)));
 float base=out(.11,1.3,u)*(1.-away);
 float bar=box(p-V(0,314.),V(723.*base,1.),1.);
 c=mix(c,graphite,mask(bar)*base);
 float light=box(p-V(activeX,314.),V(329.*base,3.),3.);
 c=mix(c,lime,mask(light)*base);
 for(int i=0;i<2;i++){
  float side=float(i)*2.-1.;
  float enter=out(.19*i,1.39+.19*i,u);
  float focus=i==0?1.-travel:travel;
  V pos=V(side*(382.+475.*(1.-enter)),20.+(1.-enter)*354.+away*656.);
  float yaw=side*(.56*(1.-enter)+.11*(1.-focus));
  V q=rot(p-pos,side*(.29*(1.-enter)+.071*away));
  q/=max(.05,.409+.035*focus-.136*(1.-enter));
  q/=max(.45,1.-yaw*q.x/1890.);
  float d=box(q,V(800,450),32.);
  V uv=q/V(1600,900)+.5;
  C panel=i==0?home.sample(sm,uv).rgb:lab.sample(sm,uv).rgb;
  c+=lime*focus*.09*exp(-abs(d)*.017);
  c=mix(c,mix(C(.275),lime,focus),mask(d-5.,1.9));
  c=mix(c,panel*(.89+.11*focus),mask(d,1.9));
  V label=p-V(pos.x,-266.+(1.-enter)*185.-away*421.);
  c=mix(c,mix(paper,lime,focus),typeAt(tx,4+i,label,59.+focus*5.)*enter);
 }
 return c;
}
// The arched frame repeats the silhouette of the Business portrait.
float arch(V q,float width){
 return max(length(V(q.x,min(q.y,0.)))-width,q.y-1.53*width);
}
C endCard(Tex tx,Tex av,Tex sdf,V p,float b){
 C c=backdrop(p,b);
 float lift=out(27.79,29.24,b);
 float exit=zip(30.63,32.31,b);
 float slide=zip(30.7,32.47,b);
 V center=V(377.+863.*exit,-58.+628.*(1.-lift));
 V q=p-center;
 float radius=254.+11.*sin(1.44*(b-28.));
 // Contour lines open from the same arch, then follow it out of frame.
 for(int i=5;i>=1;i--){
  float f=float(i);
  float trail=out(27.81+.071*f,29.22+.071*f,b);
  float shift=exit*123.*f+(1.-trail)*228.;
  V v=q+V(shift,f*3.);
  float d=arch(v,radius+f*(16.+9.*sin((b-28.)*2.+f*.19)));
  c=mix(c,lime,(.72-.11*f)*mask(abs(d)-1.4)*trail*ease(32.4,31.42,b));
 }
 float edge=arch(q,radius);
 c+=lime*.12*exp(-abs(edge)*.023);
 c=mix(c,lime,mask(edge));
 V uv=(q+V(0.,radius+63.))/699.*V(1.,.6274)+V(.5,0);
 if(all(abs(uv-.5)<.5)){
  float4 portrait=av.sample(sm,uv);
  float gray=dot(portrait.rgb,C(.265,.64,.095));
  C tone=mix(C(gray)*C(.979,1.,.955),portrait.rgb,.24);
  c=mix(c,tone,portrait.a*mask(max(q.y-1.53*radius,abs(q.x)-radius)));
 }
 float a=out(28.02,29.16,b),z=out(28.24,29.47,b);
 float x=-373.-913.*slide;
 c=mix(c,paper,typeAt(tx,14,p-V(x-44.,-129.+158.*(1.-a)),155.)*a);
 c=mix(c,lime,typeAt(tx,15,p-V(x-41.,62.+168.*(1.-z)),182.)*z);
 float tag=spring(28.54,29.82,b);
 if(tag>.001){
  V label=(p-V(x-91.,252.))/tag;
  c=mix(c,graphite,mask(box(label,V(242.,56.),56.)));
  c=mix(c,paper,typeAt(tx,18,label,46.));
 }
 float m=spring(31.87,33.6,b);
 if(m>0.){
  float r=172.*m;
  V mark=rot(p+V(0,69.),-.52*(1.-m))/r;
  if(all(abs(mark)<V(1.16,.65)))c=mix(c,lime,mask(sdf2(sdf,mark)*r));
 }
 float e=spring(32.35,33.95,b);
 if(e>.001)c=mix(c,paper,typeAt(tx,16,p-V(0,117.+54.*(1.-e)),62.*e));
 float trace=out(32.83,34.34,b);
 if(trace>0.){
  float lineX=clamp(p.x,-332.,-332.+664.*trace);
  float y=171.+4.*sin(lineX*.012)+1.8*cos(.029*lineX);
  c=mix(c,lime,mask(length(p-V(lineX,y))-5.));
 }
 return c;
}
kernel void film(texture2d<float,access::write> dst [[texture(0)]],Tex home [[texture(1)]],Tex study [[texture(2)]],Tex choice [[texture(3)]],Tex lab [[texture(4)]],Tex ui [[texture(5)]],Tex type [[texture(6)]],Tex avatar [[texture(7)]],Tex sdf [[texture(8)]],constant float4 &param [[buffer(0)]],uint2 xy [[thread_position_in_grid]]){
 V pixel=V(xy)+.5;

 C sum=0.;
 int n=int(param.w);
 for(int i=0;i<n;i++){
  float jitter=(float(i)+.5)/float(n)-.5;
  float sub=jitter+(hash(pixel+float(i)*.45)-.5)/param.w;
  float b=(param.x*60.+.69*sub)/28.;
  V p=(pixel+V(jitter,n==1?0.:fract(float(i)*.618+.32)-.5)-param.yz*.5)*(900./param.z);
  C c;
  if(b<7.46){
   c=b<5.4?opener(type,home,lab,p,b):backdrop(p,b);
   if(b>3.7)c=hero(type,home,c,p,b);
  }
  else if(b<11.91)c=records(ui,type,p,b);
  else if(b<12.33){
   float split=mask(length(p)-1020.*ease(11.91,12.35,b));
   c=mix(records(ui,type,p,b),stickerwall(type,avatar,p,b),split);
  }
  else if(b<19.92){
   c=stickerwall(type,avatar,p,b);
   float d=dot(p,normalize(V(-1.,1.)))-mix(-996.,996.,ease(19.27,19.92,b));
   c=mix(c,C(.024),mask(d));
  }
  else if(b<28.48){
   if(b<23.79)c=labPage(lab,p,b);
   else if(b>24.4)c=comparePages(home,lab,type,p,b);
   else {
    float r=dot(p,normalize(V(.56,1.)));
    c=mix(labPage(lab,p,b),comparePages(home,lab,type,p,b),mask(r-mix(-980.,980.,ease(23.79,24.4,b))));
   }
   float enter=spring(20.37,22.07,b);
   float fly=zip(22.83,24.16,b);
   float leave=ease(24.,25.31,b);
   V pos=mix(V(938.,366.),V(574.,20.+47.*sin(b*2.08)),enter);
   pos=mix(pos,V(0),fly);
   pos+=V(2460.,-2240.)*leave;
   float rad=209.*enter+1475.*fly;
   if(rad>1.)c=linkArrow(c,p-pos,rad,b-20.37);
   float d=p.x+.21*p.y-mix(-980.,980.,ease(27.75,28.47,b));
   if(b>27.75)c=mix(c,endCard(type,avatar,sdf,p,b),mask(d));
  }
  else c=endCard(type,avatar,sdf,p,b);
  sum+=saturate(c);
 }
 C color=sum/param.w+.015*(hash(pixel+fract(param.x*73.1)*124.)-.5);
 dst.write(float4(color,1.),xy);
}
