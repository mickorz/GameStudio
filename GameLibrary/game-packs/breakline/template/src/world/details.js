// Materials 13..19: limestone, ribbed inner spandrels, diamond lattice,
// opaque enamel, reflective geodesic glass, stacked stone and brushed aluminium.
export const finishPass = `
  vec3 keySun=normalize(vec3(-.44,.61,.57));
  float grazing=pow(1.-clamp(abs(dot(e,n)),0.,1.),3.);
  float incidence=clamp(dot(n,keySun),0.,1.);
  float facing=clamp(.54+.38*n.y+.21*n.x-.06*n.z,.19,.98);
  vec3 bronze=vec3(.63,.49,.345);
  vec3 hot=vec3(1.1,.72,.32);
  vec3 alu=vec3(.43,.474,.54)*(.49+.45*facing)+.21*refl;
  float trim=smoothstep(.92,.989,abs(dot(reflect(e,n),normalize(vec3(-.4,.18,-1.)))));
  alu+=vec3(.43,.235,.11)*trim;
  if(k==0.||k==1.||k==2.||k==10.||k==11.){
   // Visible bands of occupied rooms and darker mechanical floors, with
   // narrow aluminium spandrels at each floor slab and recessed head seals.
   float heightCoord=y/fl;
   float line=abs(fract(heightCoord+.5)-.5);
   float slab=1.-smoothstep(.039,.068+blur*.53,line);
   float sill=1.-smoothstep(.003,.02+blur*.17,abs(line-.073));
   float office=noise21(vec2(floor(vUv.x*.041),floor(y*.063)));
   float occupancy=smoothstep(.08,.37,office);
   outCol*=.72+.16*occupancy+.10*incidence;
   outCol+=refl*(.075+.145*grazing);
   outCol=mix(outCol,alu*(k==1.?1.02:.54),slab*.57);
   outCol+=sill*(.07+.09*incidence);
   if(k==1.){
    outCol+=vec3(.108,.061,.016)*sill;
    outCol*=.75+.25*step(.05,fract(vUv.x*.21));
   }
   if(k==0.){
    float f=fract((y+12.)/68.2);
    outCol*=.64+.36*smoothstep(.018,.087,f);
    if(y>577.){
     float vents=step(.57,fract(vUv.x*.289));
     outCol=mix(outCol,vec3(.086,.154,.23)+.24*refl+vents*vec3(.067,.108,.16),.55);
    }
   }
   if(k==10.){
    float edge=1.-smoothstep(.06,.106+blur*.5,line);
    outCol=mix(outCol,vec3(.22,.29,.33)+refl*.16,edge*.65);
   }
  }else if(k==13.){
   float seam=smoothstep(.44,.496,abs(fract(y*.42)-.5));
   outCol=(vec3(.67,.558,.47)*(.65+.22*incidence)+vec3(.16,.124,.09)*noise21(floor(vUv/vec2(1.5,2.4))))*(.93-.24*seam);
   outCol+=hot*.17*pow(max(0.,1.-mod(y,12.)/12.),2.);
  }else if(k==14.){
   float cut=smoothstep(.24,.47,abs(fract(y*1.03)-.5));
   outCol=vec3(.087,.097,.144)+cut*alu*.46+refl*.096;
  }else if(k==15.){
   // Latitude-dependent ruby facets and the pale crossed bonds of the Pearl.
   float radius=y<174.?25.:(y<316.?22.5:8.);
   float a=atan(pos.x+852.,pos.z+1150.);
   float lat=asin(clamp((y-(y<174.?92.:y<316.?268.:350.))/radius,-.999,.999));
   vec2 pq=vec2(a*2.54648+lat*3.95,a*2.54648-lat*3.95);
   vec2 seq=abs(fract(pq)-.5);
   float cut=1.-smoothstep(.017,.052+blur*.21,min(seq.x,seq.y));
   float plate=noise21(floor(pq+.5));
   vec3 rose=mix(vec3(.22,.022,.082),vec3(.702,.113,.235),plate);
   outCol=rose*(.79+.26*facing)+.47*refl+vec3(.19,.025,.118);
   outCol=mix(outCol,vec3(.784,.646,.532)*(.85+.22*incidence),cut);
   outCol+=vec3(.92,.39,.21)*trim*.7;
  }else if(k==16.){
   outCol=vec3(.61,.56,.546)*(.7+.38*facing)+.29*refl;
   float seam=step(.944,fract(y*.73));
   outCol*=1.-.2*seam;
  }else if(k==17.){
   float a=atan(pos.x+840.+(pos.x< -840.?43.:-43.),pos.z+824.);
   float rad=pos.x< -840.?25.:19.;
   float lat=asin(clamp((y-37.)/rad,-.999,.999));
   vec2 dome=vec2(a*10.1859,lat*10.18);
   dome.x+=step(.5,fract(dome.y*.5))*.5;
   vec2 uv0=abs(fract(dome)-.5);
   float edge=smoothstep(.434,.484,max(uv0.x,uv0.y));
   float variation=noise21(floor(dome));
   outCol=vec3(.072,.156,.199)*(.63+.91*variation)+refl*.57+vec3(.058,.153,.139)*smoothstep(.42,.88,n.y);
   outCol+=smoothstep(.86,.98,variation)*vec3(.091,.073,.056);
   outCol=mix(outCol,alu,edge*.68);
   outCol+=vec3(.51,.37,.296)*trim;
   outCol+=vec3(.15,.24,.25)*smoothstep(.5,.96,facing);
  }else if(k==18.){
   float seams=smoothstep(.427,.492,abs(fract(vUv.x*.4)-.5));
   outCol=vec3(.15,.099,.131)+refl*.33+vec3(.132,.126,.089)*incidence;
   outCol*=1.-seams*.38;
  }else if(k==19.)outCol=alu+.055+vec3(.2,.15,.1)*grazing;
  if(k==12.){
   float f=fract(y/4.64);
   float grain2=noise21(floor(vUv*vec2(.48,1.42)));
   outCol*=vec3(.89,.754,.697)*(.77+.15*grain2+.157*incidence+.102*facing);
   outCol+=vec3(.188,.021,.003)*smoothstep(.54,1.,f);
   if(n.y<-.16)outCol*=.47;
  }
`
export function riverBuildings(index, { section: S, rect: B, circle: C, rod: R, quad: Q }) {
  const tau = 2 * Math.PI
  if (index === 6) {
    // Colonnade: two rows of recessed glazing under full-height stone archivolts.
    S(18, 0, 6, B(67, 28))
    S(19, 6, 7, B(67.5, 28.5))
    S(11, 7, 37, B(58, 18, 0, -9))
    for (let sign of [-1, 1]) {
      const z = sign * 18 - 9
      for (let i = -4; i <= 4; i++) {
        let x = i * 4.8
        S(13, 5, 35, B(0.54, 1.41, x - 2.4, z))
        S(13, 5, 35, B(0.54, 1.41, x + 2.4, z))
        S(18, 5, 6.5, B(1.04, 1.61, x - 2.4, z))
        S(5, 31.5, 32.2, B(0.84, 1.54, x - 2.4, z))
        for (let v of [-0.61, 0.61])
          R(19, [x + v, 7, z + sign * 0.56], [x + v, 32, z + sign * 0.56], 0.058, 4)
        for (let y of [13, 19.8, 25.7]) S(13, y, y + 1.11, B(2.1, 0.79, x, z + sign * 0.21))
        for (let j = 0; j < 10; j++) {
          const point = (k) => [
            x + 1.99 * Math.cos((k * Math.PI) / 10),
            31.7 + 3.31 * Math.sin((k * Math.PI) / 10),
            z + sign * 0.87,
          ]
          R(13, point(j), point(j + 1), 0.405, 6)
        }
        S(7, 7.16, 7.36, B(1.68, 0.25, x, z + sign * 1.36))
      }
    }
    for (let y of [6, 25.6, 35.4, 37.1, 39.1]) S(y === 37.1 ? 7 : 13, y, y + 0.67, B(57.8, 19.52, 0, -9))
    S(13, 35, 39, B(57, 18.55, 0, -9))
    for (let i = -16; i <= 16; i++) {
      S(19, 39, 40.1, B(0.19, 17.5, 3.42 * i, -9))
      R(13, [i * 3.38, 33, 10.1], [i * 3.38, 38, 10.1], 0.174)
    }
    for (let j = -1; j <= 1; j++) S(14, 39, 41, B(7.42, 6.6, j * 20, -9))
    for (let s of [-1, 1]) {
      const x = s * 43,
        r = s < 0 ? 25 : 19
      const latitude = (i) => C(r * Math.max(0.006, Math.sin((i * Math.PI) / 24)), x, 16, 48)
      S(18, 5, 27, C(r * 0.863, x, 16))
      S(19, 7, 9, C(r * 0.94, x, 16))
      for (let i of [10, 14, 18, 22]) S(i === 14 ? 7 : 16, i, i + 0.85, C(r * 0.941, x, 16))
      for (let i = 0; i < 24; i++) {
        let a = latitude(i),
          b = latitude(i + 1),
          h = 37 - r * Math.cos((i * Math.PI) / 24),
          t = 37 - r * Math.cos(((i + 1) * Math.PI) / 24)
        S(17, h, t, a, b, r * tau, false)
        for (let j = 0; j < 48; j += 3) R(19, [a[j][0], h, a[j][1]], [b[j][0], t, b[j][1]], 0.085, 4)
        if (i % 3 === 0) S(i === 12 ? 5 : 19, h, h + 0.14, a, a, null, false)
      }
    }
  } else if (index === 7) {
    // Long interlocking beams laid across the short stacked support blocks.
    S(18, 0, 4, B(66, 66))
    S(19, 4, 5, B(66.6, 66.6))
    for (let s of [-1, 1])
      for (let k of [-1, 1]) {
        S(13, 5, 30, B(9.3, 9.3, s * 27, k * 27))
        for (let j of [-1, 1]) {
          S(12, 5, 31, B(2.78, 9.41, s * 27 + j * 6.3, k * 27))
          S(12, 5, 31, B(9.5, 2.59, s * 27, k * 27 + j * 6.3))
        }
        S(12, 28, 31, B(10, 10, s * 27, k * 27))
      }
    for (let i = 0; i < 7; i++) {
      const h = 30 + i * 4.62,
        d = 39 + i * 4.05
      S(18, h, h + 0.54, B(d - 2, d - 2))
      S(9, h + 0.53, h + 4.62, B(d - 6, d - 6))
      for (let a of [-1, 1]) {
        for (let j = -4; j <= 4; j++) {
          let x = ((j + (i % 2 ? 0.33 : 0)) * (d - 6)) / 4.5
          S(12, h + 0.18, h + 4.5, B(1.36, 5.65, x, a * (d - 3)))
          S(12, h + 0.18, h + 4.5, B(5.65, 1.36, a * (d - 3), x))
          for (let k of [-1, 1]) {
            S(18, h + 0.45, h + 2.59, B(0.21, 4.8, x + 2.14 * k, a * (d - 3.8)))
            S(18, h + 0.45, h + 2.59, B(4.8, 0.21, a * (d - 3.8), x + 2.14 * k))
          }
        }
        S(12, h + 2.46, h + 4.6, B(d + 1.2, 2, 0, a * d))
        S(12, h + 2.46, h + 4.6, B(2, d + 1.2, a * d, 0))
        S(5, h + 4.45, h + 4.6, B(d + 1.4, 2.08, 0, a * d))
        S(5, h + 4.45, h + 4.6, B(2.08, d + 1.4, a * d, 0))
      }
    }
    // Glazed observation deck, metal rim and dark slatted soffits.
    for (let k = -12; k <= 12; k++)
      for (let sign of [-1, 1]) {
        S(19, 59.3, 62.4, B(0.16, 0.44, k * 5, sign * 59.2))
        S(19, 59.3, 62.4, B(0.44, 0.16, sign * 59.2, k * 5))
        S(12, 28.21, 30.2, B(38, 0.29, 0, k * 3.1))
      }
    S(18, 61.94, 62.33, B(65.8, 65.8))
    S(12, 62.31, 63, B(65, 65))
    S(18, 63, 65, B(46, 46))
  }
}
