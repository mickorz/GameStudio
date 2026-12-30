import fs from 'node:fs'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
const sha = (x) => createHash('sha256').update(x).digest('hex')
let base = fs
  .readFileSync('shell.html', 'utf8')
  .replace('/*STYLE*/', () => fs.readFileSync('interface.css', 'utf8'))
fs.mkdirSync('dist', { recursive: true })
let code = (
  await build({
    entryPoints: ['main.js'],
    bundle: true,
    write: false,
    minify: false,
    legalComments: 'inline',
    target: 'es2021',
    charset: 'utf8',
  })
).outputFiles[0].text
let id = sha(code + base).slice(0, 12)
let file = base.replace(
  '/*GAME*/',
  () =>
    '/* ' +
    fs.readFileSync('THREE-LICENSE.txt', 'utf8') +
    ' */\nconst BUILD="' +
    id +
    '";' +
    code.replaceAll('</script', '<\\/script'),
)
fs.writeFileSync('dist/index.html', file)
