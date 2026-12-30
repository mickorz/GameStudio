import * as T from 'three'
// Packed decal sheet in object metres. R enamel, G stencilled ink, B cavity.
// Padding around cells protects distant edges when minified.
export function hardware() {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 1024
  const g = sheet.getContext('2d'),
    ink = '#0f0',
    recess = '#00f',
    paint = '#f00'
  const rect = (x, y, w, h, c) => {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  const word = (text, x, y, size, c = ink) => {
    g.fillStyle = c
    g.font = '900 ' + size + 'px Arial'
    g.fillText(text, x, y)
  }
  const stroke = (p, c, w) => {
    g.strokeStyle = c
    g.lineWidth = w
    g.beginPath()
    p.forEach(([x, y]) => g.lineTo(x, y))
    g.stroke()
  }
  rect(0, 0, 1024, 1024, 'black')
  for (let id = 0; id < 4; id++) {
    g.save()
    g.translate((id % 2) * 512, Math.floor(id / 2) * 512)
    const outline = [
      [12, 12],
      [466, 12],
      [500, 46],
      [500, 500],
      [48, 500],
      [12, 464],
      [12, 12],
    ]
    stroke(outline, recess, 8)
    stroke(
      outline.map(([x, y]) => [x + 2, y + 4]),
      '#003000',
      2,
    )
    for (let x of [30, 482])
      for (let y of [65, 252, 447]) {
        rect(x - 5, y - 6, 11, 12, recess)
        rect(x - 3, y - 5, 7, 4, '#004600')
      }
    if (id === 0) {
      // Environment control module with inset vanes and quick-release handles.
      rect(68, 75, 376, 208, recess)
      rect(68, 73, 376, 3, '#004500')
      for (let k = 0; k < 12; k++) {
        rect(79, 82 + k * 16, 352, 9, '#000041')
        rect(79, 83 + k * 16, 352, 2, '#004200')
      }
      for (let x of [173, 332]) rect(x, 77, 9, 203, '#000040')
      word('AIR  /  46', 68, 339, 34)
      word('EXHAUST     INTAKE', 69, 364, 14)
      for (let k = 0; k < 6; k++) rect(315 + k * 21, 315, 14, 32, paint)
      for (let x of [77, 371]) {
        rect(x, 420, 63, 18, recess)
        rect(x + 6, 426, 51, 9, '#002600')
      }
    } else if (id === 1) {
      rect(49, 25, 86, 462, '#d40000')
      rect(142, 25, 5, 462, paint)
      stroke(
        [
          [440, 67],
          [206, 67],
          [186, 87],
          [186, 398],
          [208, 420],
          [439, 420],
          [439, 67],
        ],
        recess,
        6,
      )
      word('N°', 210, 143, 32)
      word('07', 202, 251, 121)
      word('ACCESS  /  SERVICE', 213, 277, 18)
      for (let k = 0; k < 36; k++) rect(210 + 5 * k, 301, k % 3 ? 2 : 4, 22, ink)
      for (let x of [202, 366]) rect(x, 374, 54, 16, recess)
    } else if (id === 2) {
      rect(26, 27, 460, 34, paint)
      rect(26, 61, 460, 5, recess)
      for (let k = 0; k < 14; k++)
        stroke(
          [
            [31 + 32 * k, 56],
            [49 + 32 * k, 32],
          ],
          recess,
          12,
        )
      for (let k = 0; k < 6; k++) {
        rect(60 + k * 68, 100, 34, 350, '#000089')
        rect(63 + k * 68, 106, 4, 338, '#003500')
      }
      rect(301, 336, 144, 77, recess)
      word('LIFT', 316, 377, 30)
      word('MAX  /  3200 KG', 317, 397, 14)
    } else {
      for (let k = 0; k < 3; k++) {
        let y = 92 + k * 122
        rect(45, y - 38, 421, 90, '#0000c6')
        for (let i = 0; i < 33; i++) rect(53 + i * 12, y - 30, 4, 76, '#000027')
        rect(39, y + 53, 433, 4, '#006500')
      }
      rect(46, 422, 175, 9, paint)
      word('PWR   •   2046', 306, 443, 21)
    }
    g.restore()
  }
  let s = 404
  const rand = () => ((s = Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 7500; i++) rect(rand() * 1024, rand() * 1024, rand() * 4, rand() * 6, '#0000008b')
  let tex = new T.CanvasTexture(sheet)
  tex.flipY = false
  tex.anisotropy = 4
  return tex
}
