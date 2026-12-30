import { build } from 'esbuild'
import { readFile, writeFile, mkdir, cp } from 'node:fs/promises'
const text = async (path) => (await readFile(path, 'utf8')).replace(/^\uFEFF/, '')
const encode = async (path) => (await readFile(path)).toString('base64')
await mkdir('dist', { recursive: true })
const logo = await encode('assets/飞越陆家嘴.svg')
const {
  outputFiles: [code],
} = await build({
  entryPoints: ['src/game.js'],
  bundle: true,
  write: false,
  charset: 'utf8',
  loader: { '.webp': 'dataurl' },
})
const css = await text('src/graphic.css')
const page = (await text('src/frame.html'))
  .replace('/*style*/', () => css)
  .replace('/*logo*/', logo)
  .replace('/*bundle*/', () => code.text.replace(/<\/script/gi, '<\\/script'))
await writeFile('dist/index.html', page)
