// Os arquivos versionados sao exatamente o que o importador gera das fontes.
// Uso: node --test scripts/arte/verificar-recortes-treinadores.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { recortar } = require('./importar-treinadores-sem-perda.cjs')
const config = require('./treinadores-de-campo.json')
const geometry = require('../../src/data/quadrosDoTreinador.json')
const root = path.resolve(__dirname, '../..')
const ler = (arquivo) => PNG.sync.read(fs.readFileSync(path.join(root, arquivo)))

for (const [skin, entry] of Object.entries(config)) test(`${skin}: folhas versionadas iguais às geradas da fonte`, () => {
  const result = recortar(ler(entry.source))
  assert.deepEqual(result.geometry, geometry[skin])
  for (const [anim, folha] of [['Walk', result.walk], ['Idle', result.idle]]) {
    const versionada = ler(`assets/treinadores/campo/${skin}/${anim}-Anim.png`)
    assert.ok(versionada.data.equals(folha.data), `${anim} versionado desatualizado`)
  }
})
