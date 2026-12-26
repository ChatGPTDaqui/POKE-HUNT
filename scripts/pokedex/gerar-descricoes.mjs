// Descrições da Pokédex: scripts/pokedex/descricoes-*.txt -> src/data/descricoesDaPokedex/{pt,en,es}.json
// Textos próprios do projeto (não são os oficiais dos jogos), um por linha:
// chave|categoria pt/en/es|pt|en|es. A categoria abre o texto ("Pokémon Rato. ...").
// Uso: npm run pokedex:descricoes   (reprova espécie do catálogo sem texto, sobrando ou repetida;
// com --conferir, só compara)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const saida = path.join(aqui, '../../src/data/descricoesDaPokedex')
const IDIOMAS = ['pt', 'en', 'es']
const LIMITE = 150
const ABERTURA = [(c) => `Pokémon ${c}.`, (c) => `${c} Pokémon.`, (c) => `Pokémon ${c}.`]
const conferir = process.argv.includes('--conferir')

const { especies } = JSON.parse(fs.readFileSync(path.join(aqui, '../usum/catalog.json'), 'utf8'))
const textos = new Map()
const erros = []
for (const arquivo of fs.readdirSync(aqui).filter((f) => /^descricoes-\d+\.txt$/.test(f)).sort()) {
  for (const linha of fs.readFileSync(path.join(aqui, arquivo), 'utf8').split(/\r?\n/)) {
    if (!linha.trim()) continue
    const [chave, categorias = '', ...corpos] = linha.split('|').map((p) => p.trim())
    const nomes = categorias.split('/')
    if (nomes.length !== IDIOMAS.length || nomes.some((n) => !n)) erros.push(`${chave}: falta categoria`)
    const partes = corpos.map((c, i) => c && `${ABERTURA[i]?.(nomes[i])} ${c}`)
    if (textos.has(chave)) erros.push(`${chave}: repetida`)
    if (partes.length !== IDIOMAS.length || partes.some((p) => !p)) erros.push(`${chave}: falta idioma`)
    for (const p of partes) if (p.length > LIMITE) erros.push(`${chave}: ${p.length} caracteres (limite ${LIMITE}): ${p}`)
    textos.set(chave, partes)
  }
}
const chaves = new Set(especies.map((e) => e.chave))
for (const c of chaves) if (!textos.has(c)) erros.push(`${c}: sem descrição`)
for (const c of textos.keys()) if (!chaves.has(c)) erros.push(`${c}: não está no catálogo`)
if (erros.length) {
  console.error(erros.join('\n'))
  process.exit(1)
}

fs.mkdirSync(saida, { recursive: true })
const emOrdem = [...especies].sort((a, b) => a.dex - b.dex).map((e) => e.chave)
IDIOMAS.forEach((idioma, i) => {
  const dados = Object.fromEntries(emOrdem.map((c) => [c, textos.get(c)[i]]))
  const arquivo = path.join(saida, `${idioma}.json`)
  const texto = JSON.stringify(dados, null, 1) + '\n'
  if (!conferir) fs.writeFileSync(arquivo, texto)
  else if (fs.readFileSync(arquivo, 'utf8').replaceAll('\r\n', '\n') !== texto) {
    console.error(`${idioma}.json desatualizado: rode npm run pokedex:descricoes`)
    process.exit(1)
  }
})
console.log(`${emOrdem.length} espécies em ${IDIOMAS.length} idiomas`)
