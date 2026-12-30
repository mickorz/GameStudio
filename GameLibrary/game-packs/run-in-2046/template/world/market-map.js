import * as T from 'three'
// The top row contains vertical neon; the two rows below hold shopfronts, drink racks and compressor covers.
let map
export function marketMap() {
  if (map) return map
  const c = document.createElement('canvas')
  c.width = c.height = 2048
  const g = c.getContext('2d')
  const fill = (x, y, w, h, col) => {
    g.fillStyle = col
    g.fillRect(x, y, w, h)
  }
  const line = (x, y, w, h, col, s = 5) => {
    g.strokeStyle = col
    g.lineWidth = s
    g.strokeRect(x, y, w, h)
  }
  const font = (txt, x, y, h, w, col = '#fff4d6', family = '"Yu Gothic","Microsoft YaHei",sans-serif') => {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '900 ' + h + 'px ' + family
    g.fillStyle = col
    g.fillText(txt, x, y, w)
  }
  const tar = '#111928',
    chalk = '#f5ecd5',
    scarlet = '#bf3023'
  const signs = [
    ['青空重工', '#692220', '#ffd2a1'],
    ['雲港酒店', '#eeb357', '#262334'],
    ['ラーメン', '#98231d', chalk],
    ['電気商店', '#0b4f65', '#78f2e1'],
    ['風の湯', '#d4e1d0', '#184572'],
    ['星屑食堂', '#2e3647', '#ffcd75'],
    ['乗換駅', '#fb6934', '#251536'],
    ['喫茶灯', '#023955', '#d6f8ff'],
  ]
  for (let i = 0; i < 8; i++) {
    g.save()
    g.translate(i * 256, 0)
    let [name, col, ink] = signs[i]
    fill(0, 0, 256, 1024, col)
    line(11, 10, 234, 1004, ink, 4)
    line(22, 19, 212, 985, tar, 3)
    g.shadowColor = ink
    g.shadowBlur = i % 3 === 0 ? 7 : 0
    for (let k = 0; k < 3; k++) fill(69 + k * 43, 74, 30, 47, ink)
    ;[...name].forEach((t, j) => font(t, 128, 155 + ((j + 0.5) * 726) / name.length, 168, 202, ink))
    font('N.' + String(46 + i), 128, 947, 44, 194, ink, 'Arial')
    g.restore()
  }
  const labels = [
    ['喫 茶', '夜 明 け', '#14202d', chalk],
    ['居酒屋', 'あかり', '#ffda94', tar],
    ['雲 港 交 通', '雲海線', '#e9ecdf', '#154883'],
    ['クリーニング', '白 波', '#31576a', chalk],
  ]
  for (let i = 0; i < 4; i++) {
    let [n, l, c, k] = labels[i]
    g.save()
    g.translate(512 * i, 1024)
    fill(0, 0, 512, 512, c)
    line(10, 10, 492, 492, k, 7)
    line(26, 26, 460, 460, k, 2)
    font(n, 256, 122, 65, 410, k)
    font(l, 256, 273, 164, 422, k, 'KaiTi,"Yu Mincho",serif')
    font(['LATE   COFFEE', 'YAKITORI', 'SKY   LINE', 'OPEN   24 H'][i], 256, 419, 32, 431, k, 'Arial')
    g.restore()
  }
  g.save()
  g.translate(0, 1536)
  fill(0, 0, 512, 512, '#83a7a9')
  for (let i = 207; i > 6; i -= 6) {
    g.beginPath()
    g.arc(238, 255, i, 0, Math.PI * 2)
    g.fillStyle = i < 34 ? '#5e767d' : tar
    g.fill()
  }
  for (let k = 0; k < 40; k++) {
    g.save()
    g.translate(238, 255)
    g.rotate(0.15708 * k)
    if (k % 8 === 0) {
      g.fillStyle = '#425761'
      g.beginPath()
      g.ellipse(105, 0, 95, 46, 0.35, 0, Math.PI * 2)
      g.fill()
    }
    fill(5, 0, 205, 2, '#a4c1ba88')
    g.restore()
  }
  for (let i = 30; i < 215; i += 9) {
    g.strokeStyle = '#95acb5aa'
    g.lineWidth = 2
    g.beginPath()
    g.arc(238, 255, i, 0, Math.PI * 2)
    g.stroke()
  }
  for (let i = 0; i < 18; i++) fill(462, 196 + i * 7, 32, 3, tar)
  line(7, 9, 498, 494, tar, 6)
  g.restore()
  g.save()
  g.translate(512, 1536)
  fill(0, 0, 512, 512, scarlet)
  fill(20, 17, 472, 302, tar)
  for (let j = 0; j < 3; j++) {
    let y = 25 + j * 96
    fill(31, y, 450, 73, '#9be1e3')
    for (let i = 0; i < 10; i++) {
      let x = 39 + i * 44
      fill(x + 6, y + 8, 20, 61, chalk)
      fill(x + 3, y + 19, 26, 48, ['#e04335', '#a5b63a', '#f79f19', '#2c649f', '#ffeadc'][(i + 3 * j) % 5])
      fill(x + 6, y + 23, 20, 6, chalk)
      fill(x + 4, y + 74, 24, 7, '#f59e53')
    }
  }
  fill(341, 332, 141, 86, tar)
  fill(352, 348, 56, 25, '#7ad4c9')
  fill(35, 431, 315, 57, tar)
  font('SODA 46', 171, 375, 53, 264, chalk, 'Arial')
  g.restore()
  g.save()
  g.translate(1024, 1536)
  fill(0, 0, 512, 512, '#e6d9a6')
  fill(22, 23, 468, 146, scarlet)
  font('営業中', 256, 93, 108, 403)
  font('酒', 255, 340, 211, 400, tar)
  g.restore()
  g.save()
  g.translate(1536, 1536)
  fill(0, 0, 512, 512, '#213845')
  font('空', 256, 225, 267, 377)
  font('AIR  /  2046', 256, 420, 47, 466)
  line(14, 14, 484, 484, chalk)
  g.restore()
  let seed = 47
  const r = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 33000; i++) fill(r() * 2048, r() * 2048, 1 + 3 * r(), 1 + 5 * r(), '#10060530')
  map = new T.CanvasTexture(c)
  map.flipY = false
  map.anisotropy = 4
  return map
}
