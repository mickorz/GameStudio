import * as T from 'three'
import skyFile from '../../assets/dusk.webp'
import roadFile from '../../assets/asphalt_02.webp'
import stoneFile from '../../assets/concrete_wall_007.webp'
const loader = new T.TextureLoader()
function tex(url) {
  let m = loader.load(url)
  m.wrapS = m.wrapT = T.RepeatWrapping
  m.anisotropy = 2
  return m
}
const sky = tex(skyFile),
  road = tex(roadFile),
  stone = tex(stoneFile)
export const clock = { value: 0 }
export const common = `
uniform sampler2D sky;
uniform float now;
float noise21(vec2 x){
 vec3 p=fract(vec3(x.xyx)*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
vec3 plum=vec3(.197,.099,.217);
vec3 flare=vec3(1.,.37,.208);
vec3 sunset(vec3 v){
 float h=max(v.y,-.055),angle=atan(v.x,-v.z);
 vec2 uv=vec2(.667+angle*.159155, .5+asin(clamp(h*.91,-.1,.999))*.31831);
 vec3 c=texture2D(sky,uv).rgb;
 float cloud=smoothstep(-.01,.17,(c.r-c.b)+.165+.07*h);
 float dust=smoothstep(.12,.88,c.r*.77+c.g*.23);
 vec3 zen=mix(vec3(.107,.065,.21),vec3(.41,.066,.22),dust);
 vec3 horizon=mix(vec3(.58,.086,.226),vec3(1.,.251,.233),dust);
 float s=pow(max(0.,dot(v,normalize(vec3(-.33,.112,-.947)))),9.);
 vec3 tint=mix(horizon,zen,smoothstep(-.05,.51,h));
 vec3 col=tint*(.52+.44*dust)+vec3(.188,.035,.035)*cloud;
 col+=s*vec3(.36,.157,.043)*(1.-smoothstep(.08,.63,h));
 col+=vec3(.38,.33,.116)*smoothstep(.48,1.,cloud*dust)*(.12+.87*s);
 col+=vec3(.08,.038,.065)*(1.-cloud);
 col=mix(col,vec3(1.2,.916,.59),smoothstep(.937,.998,c.r)*s);
 return mix(vec3(.33,.162,.28),col,smoothstep(-.063,.062,h));
}
vec3 toLinear(vec3 col){return pow(max(vec3(0.),col),vec3(2.2));}
vec3 haze(vec3 col,vec3 view,float dist){
 float density=dist*(.00142-.00034*clamp(view.y,-.5,1.));
 vec3 air=mix(vec3(.205,.143,.28),vec3(.908,.22,.294),smoothstep(-.145,.28,view.y));
 return mix(col,air,1.-exp(-density*(.26+density)));
}
`
export const uniforms = { sky: { value: sky }, stone: { value: stone }, road: { value: road }, now: clock }
export function atmosphere(scene) {
  let dome = new T.Mesh(
    new T.SphereGeometry(2080, 38, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        common +
        `varying vec3 dir;void main(){
     vec3 ray=normalize(dir),c=sunset(ray);
     float spark=noise21(floor(ray.xz*850.));
     gl_FragColor=vec4(toLinear(c+step(.9994,spark)*smoothstep(.45,.7,ray.y)*.28),1.);
   }`,
    }),
  )
  dome.renderOrder = 5
  scene.add(dome)
  scene.fog = new T.FogExp2(0x512440, 0.00225)
  return dome
}
const vary = `varying vec3 world,local;flat varying vec3 face,extent,tag;`
const vertexShader =
  vary +
  `
void main(){
 extent=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
 local=position*extent;world=local+instanceMatrix[3].xyz;face=normal;tag=instanceColor;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const ground = `
vec3 ground(){
 vec2 u=world.xz;vec2 street=abs(mod(u+40.,80.)-40.);
 float dist=min(street.x,street.y),across=max(street.x,street.y);
 vec3 gravel=texture2D(road,u*.071).rgb;
 vec3 asphalt=vec3(.065,.073,.105)*(.47+gravel);
 float edge=abs(dist-10.);
 vec2 tile=abs(fract(u*.31)-.5);
 if(dist>10.3){
  asphalt=texture2D(stone,u*.11).rgb*vec3(.194,.184,.23)*(.74+.24*step(.011,min(tile.x,tile.y)));
  if(dist>13.&&tag.x< -2.5)asphalt*=vec3(.39,.625,.32);
 }else if(across>10.){
  if(abs(dist-.22)<.11)asphalt=vec3(.52,.287,.103);
  if(abs(dist-9.4)<.08||(fract(across/6.)>.55&&abs(dist-5.4)<.08))asphalt+=.253;
  if(across<13.75&&dist<9.65&&fract(dist*.93)<.475)asphalt+=.27;
  if(abs(across-14.7)<.15)asphalt+=.32;
 }
 vec2 lig=abs(mod(u+10.,20.)-10.);
 float off=(street.x<street.y?lig.y:lig.x);
 float puddle=texture2D(stone,u*vec2(.035,.23)).r;
 float pool=exp(-.024*(edge*edge+off*off));
 vec3 lamp=mix(vec3(.97,.388,.094),vec3(.068,.475,.748),step(.54,noise21(floor((u+10.)/20.))));
 asphalt+=lamp*(.11+.41*puddle)*pool;
 asphalt+=vec3(.171,.048,.146)*puddle*puddle;
 float crossway=abs(dist-7.12);
 return asphalt+vec3(.53,.095,.032)*exp(-crossway*crossway*1.51)*puddle*.29;
}
vec3 water(vec3 ray){
 vec2 u=world.xz;
 float ripple=texture2D(road,u*vec2(.026,.183)+now*vec2(.002,.02)).r;
 float streak=noise21(vec2(floor((u.x+u.y*.22+ripple*7.)*.19),1.));
 vec3 lights=mix(vec3(.17,.51,.98),vec3(.99,.128,.184),step(.4,streak));
 return vec3(.043,.06,.125)+lights*pow(streak,5.)*ripple*.84+sunset(reflect(ray,face))*(.1+.34*ripple);
}
vec3 deck(){
 vec2 u=world.xz,gap=extent.xz*.5-abs(local.xz);
 vec3 c=texture2D(stone,u*.126).rgb;
 float rim=min(gap.x,gap.y);
 vec2 cuts=abs(fract(u*.317)-.5);
 vec3 deck=c*vec3(.292,.253,.332)*(.65+.3*tag.y)*(.68+.32*smoothstep(.0,.014,min(cuts.x,cuts.y)));
 if(rim<.34)deck*=1.81;
 if(abs(rim-.51)<.025)deck*=.31;
 if(abs(rim-.72)<.046)deck=vec3(.84,.353,.124)*(.29+c);
 if(rim<.086)deck=vec3(.94,.458,.14);
 return deck+vec3(.24,.053,.04)*exp(-rim*1.52);
}
`
const facade = `
vec3 wall(vec3 eye,float d){
 bool zSide=abs(face.z)>.5;
 float w=zSide?extent.x:extent.z;
 float rise=world.y-local.y-extent.y*.5;
 vec2 coord=vec2((zSide?local.x:local.z)+.5*w,world.y);
 float cap=extent.y*.5-local.y,rim=min(coord.x,w-coord.x);
 float style=floor(tag.x+.2),seed=tag.y,special=mod(tag.z,16.),borough=floor(tag.z/16.);
 float salt=floor(seed*3333.);
 float bands=mod(salt,7.);
 bool office=style<2.||style==5.;
 float module=office?1.45+seed*.72:(style==3.?3.6:2.58+seed*.82);
 float unit=w/max(1.,floor(w/module+.5));
 vec2 tile=coord/vec2(unit,3.6);
 vec2 uv=fract(tile),idx=floor(tile)+salt;
 float px=clamp(max(fwidth(tile.x),fwidth(tile.y))*.5,.004,.24);
 float pane=noise21(idx),row=noise21(vec2(floor(idx.x/(office?5.:2.)),idx.y));
 vec2 edge=min(uv,1.-uv);
 float i=step(.49,seed);
 vec3 surface=texture2D(stone,coord*.131).rgb;
 vec3 base=mix(vec3(.065,.094,.135),vec3(.23,.184,.226),seed);
 if(style==3.)base=vec3(.262,.121,.117);
 if(style==2.||style==4.)base=vec3(.32,.263,.284);
 if(style==6.)base=vec3(.204,.231,.285);
 if(style==7.)base=vec3(.247,.213,.232);
 vec3 shell=base*(.59+.63*surface)*(.87+.16*row);
 if(style==3.&&d<134.){
   vec2 brick=coord/vec2(.34,.132);
   brick.x+=mod(floor(brick.y),2.)*.5;
   shell*=.67+.41*noise21(floor(brick))+.18*(1.-step(.074,min(fract(brick.x),fract(brick.y))));
 }
 float frame=office?.021+.022*i:style==3.?.212:style==7.?.059:.151;
 float low=office?.11:style==7.?.31:.238;
 float high=office?.949:style==7.?.782:.864;
 if(style==1.&&mod(floor(tile.x),5.)==0.)frame=.115;
 float border=min(edge.x-frame,min(uv.y-low,high-uv.y));
 float mask=smoothstep(-px,px,border);
 if(style==6.&&mod(floor(tile.x),4.)==0.)mask=0.;
 if(rim<.18||cap<.27)mask=0.;
 if(style==4.&&mod(idx.y,8.)==0.)mask*=.12;
 if(uv.y<low&&uv.y>low-.06)shell*=1.45;
 if(uv.y<low-.06&&uv.y>low-.105)shell*=.39;
 if(edge.y<.023||edge.x<.012)shell*=.46;
 vec3 ref=reflect(eye,face);
 ref.y+=(pane-.5)*.013;
 float facing=1.-abs(dot(face,eye));
 float horiz=zSide?ref.x:ref.z;
 float bow=(uv.x-.5)*(.018+.015*pane)+.004*sin(world.y*.062+salt);
 ref.y+=bow;ref.xz+=vec2(.008,-.007)*(uv.y-.5);
 vec2 mirror=vec2(coord.x+horiz*78.+uv.x*.42,world.y+ref.y*78.);
 float col=floor(mirror.x/29.);
 float h=28.+noise21(vec2(col,seed))*173.;
 vec2 cell=floor(mirror/vec2(2.,3.6));
 vec3 sheen=vec3(.023,.048,.089)+vec3(.37,.239,.146)*step(.76,noise21(cell))*(.52+.31*row);
 vec3 gleam=sunset(ref);
 sheen=mix(sheen,gleam,smoothstep(h-1.,h+1.,mirror.y));
 float sunlit=pow(max(0.,dot(normalize(ref),normalize(vec3(-.33,.112,-.947)))),95.);
 sheen+=vec3(1.17,.46,.14)*sunlit*smoothstep(h-2.,h+2.,mirror.y);
 if(office&&d<210.){
   float blind=step(.67,row)*step(.03+.76*pane,uv.y);
   sheen=mix(sheen,vec3(.28,.263,.277)*(.74+.22*step(.37,fract(uv.y*30.))),blind*.48);
 }
 vec3 unlit=mix(vec3(.019,.032,.078),vec3(.098,.131,.188),pane);
 vec3 glass=unlit+sheen*(office?.49:.281)*(.56+facing*.62)*(.88+.18*pane);
 float on=smoothstep(.56,.636,row*.66+pane*.34+seed*.127);
 float tint=noise21(vec2(floor(idx.x/6.),floor(idx.y*.42)));
 vec3 warm=mix(vec3(1.,.505,.182),vec3(1.,.839,.558),tint);
 vec3 cool=mix(vec3(.309,.65,.908),vec3(.803,.907,1.),tint);
 vec3 light=mix(warm,cool,step(.46+.24*i,tint+seed*.127));
 if(style==3.||style==2.)light=mix(warm,light,.31);
 float parallax=(zSide?eye.x:eye.z)*.156/max(.35,abs(dot(eye,face)));
 vec2 inside=vec2(uv.x+parallax,uv.y+eye.y*.35);
 float shaft=step(.875,fract(inside.x*.81+.006*pane));
 float blind=step(.914,pane)*step(uv.y,.87);
 float interior=(.55+.32*uv.y+.125*pane)*(1.-shaft*.7);
 if(uv.y>.81&&office)interior*=.52;
 if(d<260.){
   float furniture=noise21(vec2(floor(inside.x*4.+idx.x*4.),idx.y));
   if(uv.y<.22+furniture*.246&&furniture>.27)interior*=.45;
   if(abs(inside.y-.741)<.029&&fract(inside.x*1.17)>.28)interior+=.62;
   if(!office&&abs(uv.x-.5)<.018)interior*=.24;
   if(style==3.&&abs(uv.y-.52)<.021)interior*=.2;
   if(row>.64&&abs(uv.x-.5)>.27)interior*=.53+.27*sin(uv.x*56.);
   interior*=mix(1.,.57+.13*sin(uv.y*109.),blind);
 }
 float dim=(office?.41:.39)+.48*noise21(vec2(idx.y,salt));
 if(mod(floor(idx.y),13.)==0.&&office)dim*=.21;
 if(mod(floor(tile.y),9.)<1.&&style==5.)dim*=.16;
 glass+=light*on*dim*interior;
 // Recesses, edge seals, brass caps and the patina under each sill.
 float atten=1.-smoothstep(58.,261.,d);
 if(atten>.001){
  float reveal=(1.-smoothstep(.053,.105,edge.x))*smoothstep(.1,.32,edge.y);
  float drip=noise21(vec2(floor(coord.x*7.),floor(world.y/10.)));
  float damp=pow(max(0.,1.-uv.y),6.)*(.21+.35*drip);
  shell*=1.-atten*(.34*reveal+damp);
  glass*=1.-atten*.27*(1.-smoothstep(.008,.061,edge.y));
  if(!office){
   float stagger=mod(floor(coord.y/.19),2.)*.5;
   vec2 stone=fract(vec2(coord.x/.55+stagger,coord.y/.19));
   float mortar=1.-smoothstep(.009,.073,min(stone.x,stone.y));
   shell=mix(shell,shell*vec3(1.23,.987,.92)+.031*mortar,atten*.65);
  }else{
   float glint=1.-smoothstep(.004,.028,abs(uv.x-.034));
   shell+=atten*glint*vec3(.19,.18,.164);
  }
 }
 vec3 paint=mix(shell,glass,mask);
 paint=mix(paint,base*.49+light*on*.252,smoothstep(465.,1080.,d));
 if(bands<1.5&&office&&mod(floor(tile.x),4.)==0.&&edge.x<.12)paint=shell*1.33;
 if((special==2.||special==5.||special==8.||special==10.)&&d<800.){
   vec2 diag=abs(fract((coord.x+coord.y*vec2(.53,-.53))/13.)-.5);
   float crossbar=min(diag.x,diag.y);
   paint=mix(paint,vec3(.31,.305,.356),1.-smoothstep(.024,.048+px*.38,crossbar));
 }
 float kind=mod(floor(seed*473.)+borough,8.);
 vec3 neon=kind<1.?vec3(.2,.91,1.07):kind<2.?vec3(.474,.54,1.2):kind<3.?vec3(1.08,.18,.32):kind<4.?vec3(1.,.41,.092):kind<5.?vec3(.946,.168,.515):kind<6.?vec3(.229,.691,1.1):kind<7.?vec3(.969,.707,.28):vec3(.79,.38,1.);
 float pixel=clamp(px*3.6,.012,.44);
 float lane=abs(rim-.49);
 float stripe=100.;
 if(bands<1.||special>0.)stripe=abs(cap-.47);
 if(bands==1.||bands==4.||special==2.)stripe=min(lane,abs(cap-.28));
 if(bands==2.&&office)stripe=abs(mod(world.y+1.,25.2)-1.);
 if(bands==5.)stripe=abs(cap-3.71);
 if(bands==3.&&style!=3.)stripe=min(lane,abs(rim-w*.264));
 if(world.y<10.)stripe=min(stripe,abs(world.y-4.23));
 float pulse=.9+.1*cos(now*1.18+seed*12.+.012*world.y);
 float tube=1.-smoothstep(.055,.145+pixel,stripe);
 paint+=neon*(tube*.69+.29*exp(-stripe*1.7)+.067*exp(-stripe*.29))*pulse;
 if(cap<.154)paint+=vec3(.115,.083,.084);
 paint+=light*on*.061*exp(-max(-border,0.)*5.);
 float occlude=exp(-max(world.y-rise,0.)*.18);
 paint*=.71+.29*smoothstep(0.,142.,world.y);
 paint*=1.-occlude*.23;
 if(office&&d<200.)paint+=vec3(.058,.071,.084)*(1.-smoothstep(.016,.036+px,edge.x))*(.3+.7*max(0.,dot(face,vec3(-.74,0.,.62))));
 return paint;
}
`
export function envelope() {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader:
      common +
      vary +
      `
 uniform sampler2D stone,road;
 ` +
      ground +
      facade +
      `
 void main(){
   vec3 delta=world-cameraPosition;
   float d=length(delta);vec3 ray=delta/d;
   vec3 c=tag.x< -3.5?water(ray):tag.x<0.?ground():face.y>.5?deck():wall(ray,d);
   gl_FragColor=vec4(toLinear(haze(c,ray,d)),1.);
 }`,
  })
}
