// Importa a folha da Melissa, a herbalista do Hospital (23/12/2026).
//
// Mesma arte dos treinadores (4 poses x 8 direcoes sobre verde), mas o Gemini
// deixou um terco da largura vazio: a grade ocupa so 684 dos 1024 px. Aqui a
// sobra sai antes do recorte. Ela so fica em pe, entao a folha guarda a pose
// parada nas 8 direcoes, para acompanhar o treinador com o olhar.
// Uso: node scripts/arte/importar-herbalista.cjs
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { recortar } = require('./importar-treinadores-sem-perda.cjs')

const LARGURA_DA_GRADE = 684
const raiz = path.resolve(__dirname, '../..')
const fonte = PNG.sync.read(fs.readFileSync(path.join(raiz, 'assets/treinadores/originais/melissa.png')))
const grade = new PNG({ width: LARGURA_DA_GRADE, height: fonte.height })
PNG.bitblt(fonte, grade, 0, 0, LARGURA_DA_GRADE, fonte.height, 0, 0)
const { idle, geometry: g } = recortar(grade)
const folha = new PNG({ width: g.frameWidth, height: idle.height })
PNG.bitblt(idle, folha, 0, 0, g.frameWidth, idle.height, 0, 0)
// Fresta fechada entre braco e corpo: o verde vivo que o recorte nao alcanca
// vira contorno. Vale so abaixo do chapeu, que tem fita e folha verdes; a roupa
// e de um verde apagado e fica como esta.
let frestas = 0
for (let i = 0; i < folha.data.length; i += 4) {
  const [r, v, b, a] = folha.data.subarray(i, i + 4)
  const linha = Math.floor(i / 4 / folha.width) % g.frameHeight
  if (a && linha > g.frameHeight * 0.45 && v > 110 && Math.max(r, b) < v * 0.65) { folha.data.set([58, 44, 30], i); frestas++ }
}
fs.writeFileSync(path.join(raiz, 'assets/hospital/herbalista.png'), PNG.sync.write(folha))
console.log(JSON.stringify(g), 'frestas', frestas)
