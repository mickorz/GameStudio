import * as T from 'three'
// A scanned-looking, seamless plaster mask in surface metres. Every mark is seeded.
// R aggregate break-up, G chalk, B hairline fractures, A deep chips and flakes.
let texture
export function stucco() {
  if (texture) return texture
  const N = 1024,
    idx = (x, y) => (x & 1023) + ((y & 1023) << 10)
  let seed = 22063
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const packed = new Uint8ClampedArray(N * N * 4),
    h = new Float32Array(N * N),
    f = (u) => u * u * (3 - 2 * u)
  for (let step = 128; step >= 1; step /= 2) {
    const amp = step === 1 ? 0.17 : step < 8 ? 0.09 : step < 32 ? 0.085 : 0.13
    const count = N / step,
      samples = Float32Array.from({ length: count * count }, rnd)
    for (let y = 0; y < N; y++) {
      const b = Math.floor(y / step),
        dv = f(y / step - b),
        a = b * count,
        c = ((b + 1) % count) * count
      for (let x = 0; x < N; x++) {
        const xx = x / step,
          i = xx | 0,
          j = (i + 1) % count,
          u = f(xx - i)
        h[x + y * N] +=
          amp *
          ((samples[a + i] * (1 - u) + samples[a + j] * u) * (1 - dv) +
            (samples[c + i] * (1 - u) + samples[c + j] * u) * dv -
            0.5)
      }
    }
  }
  for (let i = 0; i < h.length; i++) {
    packed[i * 4] = 126 + h[i] * 603
    packed[i * 4 + 1] = 117 + h[i] * 248 + rnd() * 36
  }
  const stamp = (x, y, r, k, col) => {
    for (let a = Math.floor(x - r); a <= x + r + 1; a++)
      for (let b = Math.floor(y - r); b <= y + r + 1; b++) {
        let d = Math.sqrt((a - x) ** 2 + (b - y) ** 2),
          l = idx(a, b) * 4 + k
        if (d < r + 1) packed[l] = Math.max(packed[l], col * Math.min(1, r + 1 - d))
      }
  }
  function crack(x, y, a, n, width, branch) {
    let dir = a
    for (let i = 0; i < n; i++) {
      if (i % 7 === 0) dir = a + (rnd() - 0.5) * 1.48
      x += Math.cos(dir) + (rnd() - 0.5) * 0.78
      y += Math.sin(dir) + (rnd() - 0.5) * 0.84
      if (rnd() > 0.065) stamp(x, y, width * (1 - i / n) * rnd(), 2, 150 + 105 * rnd())
      if (branch && rnd() < 0.023) crack(x, y, dir + Math.sign(rnd() - 0.5) * 1.04, n * 0.245, 0.4, false)
      if (rnd() < 0.021) stamp(x + 2, y - 1, 2.2 * rnd(), 3, 166 + rnd() * 80)
    }
  }
  for (let j = 0; j < 22; j++)
    crack(rnd() * N, rnd() * N, rnd() * 6.28, 30 + rnd() ** 2 * 202, 0.7 + rnd() * 0.8, true)
  for (let j = 0; j < 157; j++) {
    let x = rnd() * N,
      y = rnd() * N,
      r = 0.27 + Math.pow(rnd(), 6) * 5.3
    for (let i = 0; i < 16; i++)
      stamp(x + (rnd() - 0.5) * r * 5, y + (rnd() - 0.5) * r * 3, rnd() * r * 0.82, 3, 151 + 104 * rnd())
  }
  texture = new T.DataTexture(new Uint8Array(packed.buffer), N, N)
  texture.generateMipmaps = true
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}
export const plasterLight = `
 // Object coordinates on the shop wall and on the fascia of each overhang.
 float cavity(vec2 xy,vec2 halfSize,float reach){
  vec2 dif=abs(xy)-halfSize;
  return 1.-smoothstep(.0,reach,length(max(dif,vec2(0.))));
 }
 vec3 mineral(vec3 basePaint,vec3 P,vec3 n,vec2 U,vec2 coords,float wall,float fade,float border,vec4 m,out vec3 glow,out float shade){
  float side=1.-smoothstep(.5,.78,abs(n.y));
  vec2 tuv=coords*.247;
  vec4 grain=texture2D(stuccoTex,tuv);
  vec4 fine=texture2D(stuccoTex,tuv*2.43+.37);
  float wear=grain.r*.71+fine.r*.29;
  vec2 xy=vec2(.5-U.y,1.-U.x);
  vec2 face=vec2(xy.x*11.6,xy.y*49.-38.5);
  float h=mod(face.y,4.6);
  float crest=1.-smoothstep(.012,.087,border);
  float chipped=1.-smoothstep(.0,.04,max(0.,border-.084*max(.0,grain.r-.37)));
  float rust=0.;float wash=0.;
  glow=vec3(.0);shade=1.;
  float localX=xy.x*11.74;
  if(wall>=52.&&wall<=54.&&side>.5){
   // Dark cavities and cast layers extend a few centimetres beyond mounted hardware.
   float window=0.;
   for(int i=0;i<3;i++){
    float x=i==0?-3.5:i==1?.16:3.35;
    window=max(window,cavity(vec2(face.x-x,h-1.987),vec2(1.231,1.275),.132));
   }
   float unitBand=1.-step(6.9,abs(face.y-2.18));
   float box=cavity(vec2(face.x-3.67,h-2.18),vec2(.73,.462),.37)*unitBand;
   float switchBox=cavity(face-vec2(4.74,1.414),vec2(.26,.318),.18);
   box=max(box,switchBox);
   float lineDist=min(abs(face.x-4.966),abs(face.x-4.55)+.17*step(3.7,abs(face.y-2.15)));
   float lead=1.-smoothstep(.038,.19,lineDist);
   float cavityAO=max(window*.43,max(box*.65,lead*.395));
   shade*=1.-cavityAO;
   shade*=.44+.56*smoothstep(.012,.57,min(h,abs(3.922-h)));
   shade*=.74+.26*(1.-smoothstep(2.52,3.883,h));
   float edge=2.806+.183*face.x+floor(face.y/4.6)*.11-h;
   shade*=mix(.55,1.,smoothstep(-.012,.012,edge));
   if(wall==52.&&abs(face.x-1.37)<2.16&&abs(face.y-2.86)<.48)
     shade*=.52+.48*smoothstep(.36,.48,abs(face.y-2.86));
   float boxShadow=cavity(vec2(face.x-3.885,h-1.962),vec2(.74,.478),.023)*unitBand;
   shade*=1.-.352*boxShadow;
   float pipes=1.-smoothstep(.044,.079,min(abs(face.x-5.081),abs(face.x-4.628)+.21*step(3.7,abs(face.y-2.15))));
   shade*=1.-.58*pipes;
   float wire=abs(h-(3.95-.57*(1.-sq((face.x-.17)*.269)))+.094);
   shade*=1.-.43*(1.-smoothstep(.014,.034,wire))*step(abs(face.x),3.67)*unitBand;
   rust=lead*smoothstep(.44,.81,grain.g)*.51;
   localX=face.x;
   if(abs(face.y-3.21)<1.96){
    for(int i=0;i<3;i++){
     if((wall==52.&&i>1)||(wall==54.&&i>0))break;
     float x=wall==52.?-2.82+float(i)*.82:wall==53.?-.82+float(i)*1.25:2.41;
     vec2 offset=(face-vec2(x,3.15))*vec2(1.18,1.09);
     wash+=exp(-dot(offset,offset)*(wall==54.?1.12:1.68));
    }
    glow+=vec3(.415,.099,.023)*wash;
    float fromStrip=3.65-face.y;
    float taper=.15+.37*max(.0,fromStrip);
    vec2 strips=max(vec2(0.),abs(face.x-vec2(-1.42,2.08))-.73)/taper;
    vec2 spill=exp(-strips*strips)*(1.-smoothstep(-.03,.19,-fromStrip))*exp(-.66*abs(fromStrip));
    glow+=spill.x*(wall==54.?vec3(.393,.174,.054):vec3(.114,.325,.402))+spill.y*vec3(.391,.218,.094);
    vec2 blade=face-vec2(-3.02,2.19);
    glow+=vec3(.223,.032,.013)*exp(-dot(blade,blade)*1.6);
   }
   if(abs(face.y-6.7)<1.5){
    vec2 cone=vec2(abs(face.x-.17)-1.21,face.y-6.59)*vec2(2.31,1.8);
    glow+=vec3(.252,.204,.114)*exp(-dot(cone,cone));
   }
  }else if(wall==55.&&side>.5){
   // The secondary return wall has its own UV span and air conditioning mounts.
   vec2 column=vec2(xy.x*2.15-4.68,xy.y*44.-32.);
   float line=abs(column.x+3.845);
   float band=mod(column.y,4.6);
   float box=cavity(vec2(column.x+4.54,band-2.59),vec2(.78,.498),.27);
   shade*=1.-.7*box*(1.-step(6.9,abs(column.y-2.59)));
   shade*=1.-.52*(1.-smoothstep(.044,.19,line));
   shade*=.56+.44*smoothstep(.01,.43,min(band,abs(3.92-band)));
   rust=(1.-smoothstep(.035,.25,line))*smoothstep(.42,.71,wear)*.52;
   if(abs(column.y-3.25)<2.){
    vec2 blade=column-vec2(-4.1,2.97);
    glow+=vec3(.15,.024,.009)*exp(-dot(blade,blade)*.75);
   }
  }else if(wall==51.&&side>.5){
   float pin=floor(localX/.475+.5);
   float stain=hash(vec2(pin,floor(P.y*.55+.57)+floor(P.z*.038)));
   float railDist=abs(localX/.475-pin+.119*(grain.g-.53)+.19*(wear-.56)*(1.-xy.y));
   float leak=pow(sat(1.-railDist*(3.6+3.11*stain)),2.);
   float drop=smoothstep(.07+.676*stain,1.,xy.y+.31*(wear-.462));
   rust=leak*drop*(.68-.4*stain);
   shade*=.55+.45*smoothstep(.0,.069,xy.y);
   shade*=1.-.31*(1.-smoothstep(.015,.061,abs(xy.y-.943)));
   chipped=max(chipped,step(.776,xy.y)*step(.665,wear)*.72);
   // Thin drips below the steel posts. Paint fractures along the long lower edge.
   shade*=1.-.24*leak*drop;
  }else{
   float panel=min(abs(fract(coords.x*.405+.08)-.5),abs(fract(coords.y*.241)-.5));
   shade*=1.-.33*(1.-smoothstep(.0,.0031,panel))*fade;
  }
  float grime=texture2D(stuccoTex,coords*vec2(.76,.037)).r;
  shade*=1.-.161*smoothstep(.541,.759,grime)*(.36+.64*crest);
  float pigment=smoothstep(.224,.96,grain.a+.54*fine.a);
  float flake=max(chipped*smoothstep(.28,.632,wear+.15*grain.a),pigment);
  float ink=max(grain.b*1.9,fine.b*.66);
  float lightLine=texture2D(stuccoTex,tuv+vec2(.0016,.0021)).b;
  vec3 paint=basePaint*(.899+.188*grain.g+.058*(fine.g-.5));
  paint=mix(paint,vec3(.344,.15,.086),rust*fade);
  paint=mix(paint,vec3(.14,.19,.21),sat(flake*1.35)*fade);
  paint+=vec3(.209,.177,.118)*smoothstep(.678,.89,grain.a)*fade;
  paint*=1.-.81*sat(ink)*fade;
  paint+=vec3(.114,.131,.134)*lightLine*fade;
  shade*=1.-crest*(.227+.381*wear)*fade;
  return paint;
 }
`
