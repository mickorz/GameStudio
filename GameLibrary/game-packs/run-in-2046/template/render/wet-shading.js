// Water is a thin coat over the same deck plates. All patterns are in metres.
// Radiance is added before the display curve so clipped LEDs keep a coloured halo.
export const wetShader = `
 uniform vec4 deckPlane,tube[10],wake[2];
 uniform vec3 radiance[10];
 uniform float mirrorReady,paneMix;
 uniform mat4 paneVP;
 uniform sampler2D paneMap;
 vec2 ripple(vec2 delta,float t,float radius){
  float r=length(delta),a=r-radius*t;
  float amp=exp(-100.*a*a)*smoothstep(0.,.056,t)*(1.-smoothstep(.07,.43,t));
  return (delta/max(r,.025))*amp*sin(78.*a);
 }
 vec2 waterSlope(vec2 xz,float dist){
  float close=1.-smoothstep(5.,14.,dist);
  vec2 a=xz*vec2(.44,1.14);
  vec2 cap=texture2D(grain,a*.46+clock*vec2(.016,.021)).ba-.5;
  vec2 drift=texture2D(grain,a*.192+clock*vec2(-.011,.012)).ba-.5;
  vec2 r=cap*.17+drift*.12;
  if(economy<.5&&close>.001){
   // Offset each impact within its cell. Fade the last wave before crossing its boundary.
   vec2 at=xz*.61;
   float seed=hash(floor(at));
   float t=fract(clock*.58+seed)*1.724;
   vec2 q=(fract(at)-.5-.245*vec2(seed-.5,fract(seed*41.)-.5))/.61;
   r+=ripple(q,t,.89)*.14*close;
   for(int i=0;i<2;i++)r+=ripple(xz-wake[i].xy,clock-wake[i].z,1.41)*.56*close;
  }
  return r;
 }
 vec3 deckBounce(vec3 dir,vec2 slope,float rough,float wet,float dist){
  vec3 env=skyColor(dir)*.48;
  if(mirrorReady<.5||under>.5)return env;
  vec4 p=mirrorVP*vec4(P,1.);
  vec2 at=p.xy/max(p.w,.001)*.5+.5;
  vec2 bound=min(at,1.-at);
  float dif=abs(dot(deckPlane,vec4(P,1.)));
  float usable=smoothstep(.001,.036,min(bound.x,bound.y))*(1.-smoothstep(.075,.94,dif));
  // Mip filtering keeps narrow rails and high-frequency lights coherent during a sprint.
  vec2 dx=(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xz;
  at+=dx*vec2(.016,.071)*(.56+.78*rough);
  float lod=clamp(.29+(rough-.123)*4.83+1.18*smoothstep(6.,17.,dist),.03,3.8);
  vec2 blur=vec2(0.,.014+.018*rough)*rough;
  vec3 planar=textureLod(reflectionMap,at,lod).rgb*.55;
  planar+=.225*(textureLod(reflectionMap,at+blur,lod+.44).rgb+textureLod(reflectionMap,at-blur,lod+.44).rgb);
  planar*=mix(vec3(.82,.92,1.),vec3(1.13,1.09,1.06),wet);
  // Preserve the painted lane dashes when a bright pickup or signal is reflected behind them.
  float highlight=smoothstep(.74,1.1,max(max(planar.x,planar.z),planar.y));
  return mix(env,planar*(1.-.118*highlight),usable);
 }
 vec3 silverGlass(vec3 baseGlass,vec3 ray,float fres,float dist){
  vec4 p=paneVP*vec4(P,1.);
  vec2 st=.5+.5*p.xy/max(.01,p.w);
  float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
  float mask=paneMix*smoothstep(.0,.012,edge)*(1.-smoothstep(13.,22.,dist));
  vec3 mirror=skyColor(ray)*vec3(.24,.32,.38);
  if(mask>0.&&under<.5){
   vec3 city=texture2D(paneMap,st).rgb;
   mirror=mix(mirror,city*vec3(.734,.87,1.015),mask);
  }
  float strip=smoothstep(.63,.64,U.y)-smoothstep(.65,.66,U.y);
  float micro=step(.36,fract(U.x*37.))*strip;
  float edgePolish=smoothstep(.47,.499,abs(U.x-.5));
  return mix(baseGlass,mirror,.747+.167*fres)+vec3(.26,.69,.74)*(.29*micro+.19*edgePolish);
 }
 // Closest point of the luminous line to the reflected sightline. A tight
 // core and a broader, roughness-dependent lobe keep the lamp readable on wet steel.
 vec3 edgeLight(vec3 n,vec3 R,float wet,float rough,vec3 albedo,float metal,float d){
  vec3 result=vec3(0.);
  for(int i=0;i<10;i++){
   vec4 source=tube[i];
   vec3 L=source.xyz-P;
   float dd=dot(L,L);
   if(source.w>0.&&dd<115.){
    vec3 flux=radiance[i];
    float radius=source.w;
    float cone=max(0.,dot(R.xz,L.xz)/max(.01,dot(R.xz,R.xz)));
    L.y+=clamp(cone*R.y-L.y,-radius,radius);
    float l2=dot(L,L);
    float q=sat(dot(L,R)*inversesqrt(l2+.0001));
    float r2=(1.-q*q)*l2;
    float aperture=.016+l2*sq(.036+.128*rough);
    float line=aperture/(aperture+r2);
    float sheen=.42*aperture+.14+l2*.027;
    float veil=sheen/(sheen+r2);
    float cosine=sat(dot(n,L)*inversesqrt(l2+.001));
    float spill=sq(sat(1.-.041*dd))/(1.+.53*dd);
    float power=sq(sat(1.-dd/115.))/(1.+l2*.043);
    float spec=power*smoothstep(.52,.86,q)*smoothstep(-.1,.06,cosine);
    float polished=.069+.69*wet+.171*metal;
    result+=flux*(spill*(.11+1.69*albedo)*(.38+.62*cosine)+spec*polished*(1.7*sq(line)+.42*sq(veil)));
   }
  }
  return result*(1.-smoothstep(12.,20.,d));
 }
`
