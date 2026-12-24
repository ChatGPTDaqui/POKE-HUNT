// Converte as tiras de efeito novas e as skins do treinador (PNG) em WebP SEM PERDA
// e confere os pixels. O PNG da skin fica: e dele que os testes de arte leem.
//   node scripts/tiras-para-webp.mjs
// O exportador e os scripts de recorte (.py) geram PNG; este e o ultimo passo
// antes de cadastrar a tira. Precisa do ffmpeg no PATH.
import { execFileSync } from 'node:child_process'
import { readdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const { lerImagem } = createRequire(import.meta.url)('./lib/imagem.js')
const ASSETS = resolve(import.meta.dirname, '../assets')

/** Pixel transparente nao tem cor: so o alfa dele importa. */
function iguais(a, b) {
  if (a.width !== b.width || a.height !== b.height) return false
  for (let i = 0; i < a.rgba.length; i += 4) {
    if (a.rgba[i + 3] !== b.rgba[i + 3]) return false
    if (a.rgba[i + 3] === 0) continue
    for (let c = 0; c < 3; c++) if (a.rgba[i + c] !== b.rgba[i + c]) return false
  }
  return true
}

function converter(png) {
  const webp = png.replace(/\.png$/, '.webp')
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-pix_fmt', 'bgra', '-c:v', 'libwebp',
    '-lossless', '1', '-compression_level', '6', '-quality', '100', webp])
  if (!iguais(lerImagem(png), lerImagem(webp))) {
    rmSync(webp)
    throw new Error(`${png}: a conversão mudou pixels; PNG mantido`)
  }
  console.log(webp)
}

const pngs = (pasta) => readdirSync(pasta).filter((n) => n.endsWith('.png')).map((n) => join(pasta, n))

for (const pasta of ['tiras', 'tiras-aoe', 'golpes']) {
  for (const png of pngs(join(ASSETS, 'move-vfx', pasta))) {
    converter(png)
    rmSync(png)
  }
}
const campo = join(ASSETS, 'treinadores/campo')
for (const skin of readdirSync(campo)) pngs(join(campo, skin)).forEach(converter)
