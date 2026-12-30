// Porticoes and the copper-roofed hotel face the river (+X in the city).
export const heritage = `
 if(k==20.||k==27.){
   vec2 ashlar=vec2(vUv.x/2.8,y/.86);
   ashlar.x+=.5*mod(floor(ashlar.y),2.);
   vec2 gap=abs(fract(ashlar)-.5);
   float joint=smoothstep(.46,.499,max(gap.x,gap.y));
   float grain=noise21(floor(ashlar));
   float pt=pos.z*.432;
   float wash=.16+.65*pow(max(0.,cos(pt)),4.)*exp(-abs(y-10.)*.09);
   wash+=.34*exp(-abs(y-28.)*.21)+.24*exp(-abs(y-43.)*.18);
   vec3 rock=k==20.?vec3(.72,.613,.492):vec3(.469,.315,.216);
   outCol=rock*(.75+.17*grain+.24*incidence-.17*joint)+hot*wash*.36;
   outCol*=.73+.29*facing;
   if(n.y<-.3)outCol*=.44;
 }else if(k==21.)outCol=vec3(1.46,1.07,.64);
 else if(k==22.)outCol=vec3(.049,.052,.076)+.037*refl;
 else if(k==23.){
   vec2 u=vec2(vUv.x*.715,y/2.31);
   float seam=smoothstep(.449,.498,max(abs(fract(u.x)-.5),abs(fract(u.y)-.5)));
   outCol=vec3(.048,.335,.294)*(.54+.44*facing+.15*noise21(floor(u))-.28*seam)+vec3(.017,.067,.048)+refl*.117;
 }else if(k==24.){
   float row=floor(y/4.16),window=noise21(vec2(floor(pos.x*.37+pos.z*.49),row));
   float shade=fract(y/4.16);
   float bar=step(.861,shade);
   vec3 room=mix(vec3(.083,.079,.089),vec3(1.,.664,.292),smoothstep(.36,.61,window));
   float mullion=1.-smoothstep(.012,.046+blur*.18,abs(fract(y*.46)-.5));
   outCol=.10*refl+room*(.47+.28*shade)*(1.-bar*.57)*(1.-mullion*.76);
 }else if(k==25.){
   float u=atan(pos.x-760.,pos.z-1240.)*31.831;
   vec2 panel=vec2(u,y*.54);
   float spot=length(fract(panel)-.5);
   vec2 g=abs(fract(panel)-.5);
   float joint=smoothstep(.435,.493,max(g.x,g.y));
   outCol=vec3(.5,.549,.607)*(.59+.27*facing+.12*noise21(floor(panel))-.22*joint)+.204*refl;
   if(spot<.096&&n.y<.1)outCol=mix(vec3(.065,.081,.12),vec3(1.,.613,.22),step(.81,noise21(floor(panel))));
   outCol+=vec3(.276,.217,.375)*smoothstep(11.,32.,y);
 }else if(k==26.)outCol=vec3(.13,.058,.043)+vec3(.21,.107,.022)*incidence;
`
export function waitan(id, { rect: B, section: S, circle: C, quad: Q, rod: R }) {
  const tau = 2 * Math.PI
  if (id === 11) {
    // Flattened elliptical lens, continuous panoramic window and recessed soffit.
    let ring = (w) => C(w, 0, 0, 96).map(([x, z]) => [x, z * 0.85])
    const bands = [
      [0, 44],
      [7, 44],
      [10, 48],
      [14, 54],
      [18, 60],
      [22, 65],
      [26, 69],
      [29, 70.8],
      [30, 71],
      [30.5, 70.6],
      [32.45, 70],
      [33, 70.9],
      [34, 70.3],
      [35, 67],
      [36.5, 61],
      [38, 49],
      [39, 30],
      [40, 4],
    ]
    for (let j = 1; j < bands.length; j++) {
      let [a, w] = bands[j - 1],
        [b, r] = bands[j]
      S(
        [0, 18, 11, 19, 25, 25, 25, 25, 25, 7, 9, 6, 19, 25, 25, 25, 25, 25][j],
        a,
        b,
        ring(w),
        ring(r),
        w * tau,
        j === 17,
      )
    }
    for (let i = 0; i < 96; i++) {
      let a = (tau * i) / 96,
        p = (r, h) => [r * Math.cos(a), h, r * 0.85 * Math.sin(a)]
      R(19, p(70.7, 30.48), p(70.7, 32.53), 0.088, 4)
      if (i % 4 === 0) R(13, p(44, 1), p(50, 13), 0.6)
    }
    for (let y of [5, 7, 9]) S(7, y, y + 0.16, ring(49), ring(49), 300, false)
    for (let i = -2; i <= 2; i++) {
      let a = Math.PI * 0.5 + i * 0.41
      R(13, [53 * Math.cos(a), 0, 45 * Math.sin(a)], [56 * Math.cos(a), 16, 47.6 * Math.sin(a)], 1.1, 8)
    }
    return
  }
  let clock = id === 8,
    bank = id === 9
  const W = clock ? 26 : bank ? 51 : 22,
    D = clock ? 20 : bank ? 26 : 27.5,
    H = clock ? 44 : bank ? 32 : 43
  const stone = clock || bank ? 20 : 27
  function slab(y, h, r = 0.52, k = stone) {
    S(k, y, y + h, B(W + r, D + r))
  }
  function pillar(x, z, lo, hi, r) {
    S(20, lo, hi, C(r, x, z, 12), C(r * 0.87, x, z, 12))
    for (let [y, w, h] of [
      [lo, 1.43, 0.66],
      [lo + 0.68, 1.18, 0.3],
      [hi - 0.86, 1.26, 0.49],
      [hi - 0.39, 1.47, 0.43],
    ])
      S(20, y, y + h, C(w * r, x, z, 12))
    S(5, hi - 1.04, hi - 0.88, C(r * 1.09, x, z, 12))
  }
  function arch(x, z, y, r, s) {
    S(22, 0.62, y, B(r, 0.15, x, z))
    for (let j = 0; j < 14; j++) {
      const p = (l, t = 0) => [
        x + Math.cos((l * Math.PI) / 14) * r,
        y + Math.sin((l * Math.PI) / 14) * r,
        z + s * t,
      ]
      Q([x, y, z], p(j), p(j + 1), [x, y, z], 22)
      R(20, p(j, 0.18), p(j + 1, 0.18), 0.31, 6)
    }
    S(5, 0.6, y + r, B(0.104, 0.17, x, z + s * 0.24))
    S(5, y - 0.14, y + 0.13, B(r, 0.22, x, z + s * 0.2))
  }
  // Tall recessed window bays. Pilasters and architraves cast distinct outlines.
  const N = clock ? 7 : bank ? 17 : 9,
    bay = (2 * W - 3) / N
  S(stone, 0, H, B(W, D))
  for (let sign of [-1, 1]) {
    const z = sign * (D + 0.11)
    for (let j = 0; j < N; j++) {
      let x = (j - (N - 1) * 0.5) * bay,
        w = bay * (clock ? 0.21 : bank ? 0.205 : 0.28)
      S(24, clock ? 11 : 0.8, H - 2, B(w, 0.13, x, z))
      S(26, 11, H - 2, B(0.088, 0.24, x, z + sign * 0.07))
      if (!clock)
        for (let y = 12.3; y < H - 2; y += 4.16) {
          S(stone, y, y + 1.06, B(w + 0.31, 0.32, x, z))
          S(20, y + 0.91, y + 1.22, B(w + 0.49, 0.43, x, z))
        }
      if (clock || (!bank && j % 2 === 0)) {
        S(stone, 11, H - 2, B(0.56, 0.5, x + bay * 0.45, z))
        S(5, 11.5, 12.08, B(0.61, 0.54, x + bay * 0.45, z))
      }
    }
    for (let i = -4; i <= 4; i++) {
      let a = (i * (D - 0.9)) / 4.7
      S(24, 3, H - 2, B(0.12, 1.17, sign * (W + 0.09), a))
      S(26, 4, H - 2, B(0.18, 0.1, sign * (W + 0.14), a))
      for (let y = 10; y < H - 2; y += 4.19) S(stone, y, y + 0.94, B(0.37, 1.36, sign * W, a))
    }
    if (clock) {
      S(22, 0, 11, B(14, 1.1, 0, z))
      for (let i = -2; i <= 2; i++) pillar(i * 6, z + sign * 1.55, 0, 11.3, 1.04)
      for (let y = 0.7; y < 11; y += 0.97) for (let s of [-1, 1]) S(20, y, y + 0.21, B(5.91, 0.4, s * 20, z))
    } else {
      for (let j = -1; j <= 1; j++) arch(j * 7, z + sign * 0.35, 6, 2.58, sign)
      if (bank) {
        for (let j = -1.5; j <= 1.5; j++) pillar(j * 6.8, z + sign * 1.61, 10, 27.8, 1.19)
        for (let j of [-1, 1]) {
          S(20, 10, 28, B(1.39, 1.34, j * 14, z))
          for (let v of [33, 43]) S(20, 10, 28, B(0.76, 0.69, j * v, z))
        }
        S(20, 27.8, 30, B(15.42, 2.97, 0, z))
        S(5, 28.01, 28.21, B(15.72, 3.05, 0, z))
      }
    }
  }
  for (const [y, h, r] of [
    [0, 0.82, 0.86],
    [9.54, 0.5, 0.65],
    [10.22, 0.32, 1.03],
    [H - 3, 0.37, 0.86],
    [H - 1.3, 1, 1.14],
    [H, 0.53, 1.46],
  ])
    slab(y, h, r)
  for (let y of [10.7, H - 1.94, H + 0.46]) slab(y, 0.2, 1.27, 7)
  for (let i = 0; i < 2 * W - 1; i += 1.18)
    for (let s of [-1, 1]) S(20, H - 2.84, H - 1.42, B(0.28, 0.51, i - W + 0.6, s * (D + 0.47)))
  if (clock) {
    for (let s of [-1, 1]) S(20, 44, 50, B(4, 5, s * 21, 14))
    S(20, 44, 52, B(16, 14))
    S(20, 52, 75, B(7.5, 7.5, 0, 6))
    for (let y of [49, 51, 60, 61, 74.5, 75.5])
      S(20, y, y + 0.49, B(y < 52 ? 16.51 : 8.22, y < 52 ? 14.54 : 8.22, 0, y < 52 ? 0 : 6))
    for (let k = 0; k < 4; k++) {
      const a = (k * tau) / 4
      const point = (x, y, d = 7.64) => [
        x * Math.cos(a) + d * Math.sin(a),
        y,
        6 + d * Math.cos(a) - x * Math.sin(a),
      ]
      for (let j = -1; j <= 1; j++) {
        Q(point(j * 3 - 1, 52), point(j * 3 + 1, 52), point(j * 3 + 1, 59), point(j * 3 - 1, 59), 22)
      }
      function dot(t, r, d) {
        return point(r * Math.sin(t), 68 + r * Math.cos(t), d)
      }
      for (let j = 0; j < 60; j++) {
        let t = (j * tau) / 60,
          u = ((j + 1) * tau) / 60
        Q(point(0, 68), dot(t, 5.3, 7.64), dot(u, 5.3, 7.64), point(0, 68), 21)
        R(22, dot(t, 5.29, 7.71), dot(u, 5.29, 7.71), 0.26, 5)
        R(22, dot(t, j % 5 ? 4.72 : 3.71, 7.78), dot(t, 5.02, 7.78), j % 5 ? 0.057 : 0.19, 4)
      }
      for (let [a, r] of [
        [1.87, 3.37],
        [5.38, 4.39],
      ])
        R(22, point(0, 68, 7.92), dot(a, r, 7.92), 0.22, 6)
    }
    for (let j = -2; j <= 2; j++)
      for (let s of [-1, 1]) {
        S(20, 74.8, 79, B(0.23, 0.44, j * 2.38, 6 + s * 5))
        S(20, 74.8, 79, B(0.44, 0.23, s * 5, 6 + j * 2.38))
      }
    S(22, 76, 79, B(5, 5, 0, 6))
    S(20, 79, 80, B(5.55, 5.55, 0, 6))
    S(23, 80, 83, C(4.9, 0, 6, 8), C(3.2, 0, 6, 8))
    S(23, 83, 84.5, C(3.2, 0, 6), C(0.52, 0, 6))
    for (let j = 0; j < 8; j++)
      R(
        19,
        [4 * Math.cos((j * tau) / 8), 79, 6 + 4 * Math.sin((j * tau) / 8)],
        [3 * Math.cos((j * tau) / 8), 83, 6 + 3 * Math.sin((j * tau) / 8)],
        0.12,
      )
    R(19, [0, 84, 6], [0, 90, 6], 0.26)
    S(8, 89.5, 90, C(0.32, 0, 6))
  } else if (bank) {
    S(20, 32, 37, B(26, 19))
    for (let s of [-1, 1]) for (let j = -6; j <= 6; j++) S(24, 33, 36, B(1.01, 0.22, j * 3.79, s * 19))
    S(20, 37, 38, B(26.66, 19.66))
    S(24, 38, 45, C(13))
    S(20, 45, 46.37, C(14.3))
    for (let k = 0; k < 20; k++) {
      let a = (tau * k) / 20
      pillar(Math.cos(a) * 13, Math.sin(a) * 13, 38, 45, 0.56)
      for (let j = 1; j <= 10; j++) {
        const p = (i) => [
          Math.cos(a) * 13.78 * Math.cos(i * 0.132),
          46.37 + 9.56 * Math.sin(i * 0.132),
          Math.sin(a) * 13.78 * Math.cos(i * 0.132),
        ]
        R(20, p(j - 1), p(j), 0.188, 4)
      }
    }
    for (let j = 1; j <= 10; j++) {
      const y = (i) => 46.37 + 9.56 * Math.sin(i * 0.132),
        r = (i) => C(13.65 * Math.cos(i * 0.132), 0, 0, 40)
      S(16, y(j - 1), y(j), r(j - 1), r(j), null, false)
    }
    S(19, 55.5, 56.16, C(3.67))
    S(22, 56.16, 58, C(1.64))
    S(5, 58, 60, C(1.69), C(0.19))
  } else {
    S(27, 43, 50, B(17.7, 21))
    S(20, 50, 51, B(18, 21.38))
    S(23, 51, 69, B(12.4, 12.4, 0, 7), B(2.15, 2.15, 0, 7))
    for (let i = -6; i <= 6; i++)
      for (let s of [-1, 1]) {
        R(23, [i * 2.08, 51, s * 12.54 + 7], [i * 0.366, 69, s * 2.2 + 7], 0.116, 4)
        R(23, [s * 12.54, 51, i * 2.08 + 7], [s * 2.2, 69, i * 0.366 + 7], 0.116, 4)
      }
    for (let j = -4; j <= 4; j++) S(24, 44, 49.5, B(0.98, 0.22, j * 3.72, 21))
    for (let j = -3; j <= 3; j++)
      for (let s of [-1, 1]) {
        S(20, 42, 45.5, B(0.51, 0.8, j * 5.37, s * 24))
        S(5, 45.5, 45.94, B(0.65, 1, j * 5.37, s * 24))
      }
    S(5, 51, 51.45, B(12.53, 12.53, 0, 7))
    S(5, 69, 70, B(2.29, 2.29, 0, 7))
    S(23, 70, 73, C(1.08, 0, 7, 8))
    S(5, 73, 74, C(1.24, 0, 7, 8), C(0.3, 0, 7, 8))
    R(19, [0, 74, 7], [0, 77, 7], 0.19)
  }
}
