// Gera os icones do site (site/public) e do jogo (public) a partir de um
// desenho de 16x16 em pixel art, com a paleta do site (papel e tinta).
// Saida: favicon.svg, favicon.ico (16/32/48), apple-touch-icon.png (180),
// icon-192.png, icon-512.png, icon-maskable-512.png.
//
// Uso: node scripts/gerar-favicon.mjs
// O sharp vem do site/ (dependencia do Astro), para nao pesar o jogo.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = dirname(dirname(fileURLToPath(import.meta.url)))
const sharp = createRequire(join(raiz, 'site', 'package.json'))('sharp')

const COR = {
  K: '#1d1a16', // tinta
  R: '#d4512c', // brasa
  D: '#9c3316', // brasa escura (sombra)
  W: '#f5ecd5', // papel
  P: '#dcc996', // papel escuro (sombra)
  G: '#f0bd45', // ouro
  H: '#ffffff', // brilho
}
const FUNDO = '#f5ecd5'

// prettier-ignore
const DESENHO = [
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRHRRRRRRRK..',
  '.KRHHRRRRRRRRDK.',
  '.KRHRRRRRRRRRDK.',
  'KRRRRRKKKKRRRDDK',
  'KRRRRKWWWWKRRDDK',
  'KKKKKKWGGWKKKKKK',
  'KKKKKKWGGWKKKKKK',
  'KWWWWKWWWWKWWWPK',
  'KWWWWWKKKKWWWWPK',
  '.KWWWWWWWWWWWPK.',
  '.KWWWWWWWWWWPPK.',
  '..KWWWWWWWWPPK..',
  '...KKPPPPPPKK...',
  '.....KKKKKK.....',
]
const N = DESENHO.length
if (DESENHO.some((l) => l.length !== N)) throw new Error('desenho precisa ser quadrado')

function svg({ fundo = null, margem = 0 } = {}) {
  const lado = N + margem * 2
  const rects = []
  DESENHO.forEach((linha, y) => {
    // Junta pixels iguais vizinhos num retangulo so (SVG menor).
    let x = 0
    while (x < N) {
      const c = linha[x]
      let fim = x
      while (fim + 1 < N && linha[fim + 1] === c) fim++
      if (c !== '.') rects.push(`<rect x="${x + margem}" y="${y + margem}" width="${fim - x + 1}" height="1" fill="${COR[c]}"/>`)
      x = fim + 1
    }
  })
  const bg = fundo ? `<rect width="${lado}" height="${lado}" fill="${fundo}"/>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}" shape-rendering="crispEdges">${bg}${rects.join('')}</svg>\n`
}

// Rasteriza o SVG ja no tamanho final, sem suavizar: cada pixel do desenho
// vira um bloco exato quando o tamanho e multiplo de 16.
const png = (s, tamanho) =>
  sharp(Buffer.from(s), { density: 72 * (tamanho / (s.match(/viewBox="0 0 (\d+)/)[1] * 1)) })
    .resize(tamanho, tamanho, { kernel: 'nearest' })
    .png({ compressionLevel: 9, palette: true })
    .toBuffer()

function ico(imagens) {
  const cab = Buffer.alloc(6 + 16 * imagens.length)
  cab.writeUInt16LE(0, 0)
  cab.writeUInt16LE(1, 2)
  cab.writeUInt16LE(imagens.length, 4)
  let off = cab.length
  imagens.forEach(({ tamanho, dados }, i) => {
    const e = 6 + 16 * i
    cab.writeUInt8(tamanho >= 256 ? 0 : tamanho, e)
    cab.writeUInt8(tamanho >= 256 ? 0 : tamanho, e + 1)
    cab.writeUInt16LE(1, e + 4)
    cab.writeUInt16LE(32, e + 6)
    cab.writeUInt32LE(dados.length, e + 8)
    cab.writeUInt32LE(off, e + 12)
    off += dados.length
  })
  return Buffer.concat([cab, ...imagens.map((i) => i.dados)])
}

const transparente = svg()
// Margem de 3 px (de 22) deixa o desenho dentro da zona segura do iOS e do
// icone "maskable" do Android, que recortam as bordas.
const comFundo = svg({ fundo: FUNDO, margem: 3 })
const maskable = svg({ fundo: FUNDO, margem: 5 })

const arquivos = {
  'favicon.svg': Buffer.from(transparente),
  'favicon.ico': ico(await Promise.all([16, 32, 48].map(async (t) => ({ tamanho: t, dados: await png(transparente, t) })))),
  'apple-touch-icon.png': await png(comFundo, 180),
  'icon-192.png': await png(transparente, 192),
  'icon-512.png': await png(transparente, 512),
  'icon-maskable-512.png': await png(maskable, 512),
}

for (const pasta of ['site/public', 'public']) {
  for (const [nome, dados] of Object.entries(arquivos)) writeFileSync(join(raiz, pasta, nome), dados)
}
console.log(`icones gravados em site/public e public: ${Object.keys(arquivos).join(', ')}`)
