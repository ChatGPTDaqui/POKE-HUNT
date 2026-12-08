// Regra do dono (08/12/2026): todo conteúdo do jogo segue o idioma do jogador.
// Patch notes e o aviso do banner são texto em português com tradução pelos
// dicionários (chave = o próprio texto). Nota ou aviso novo sem entrada em
// inglês e espanhol reprova aqui, em vez de aparecer em português para quem
// joga em outro idioma.
import { describe, expect, it } from 'vitest'
import EN from './dicionarios/en'
import ES from './dicionarios/es'
import { criarTradutor } from './tradutor'
import { PATCH_NOTES } from '@/data/patchNotes'
import { AVISO_ATUAL } from '@/data/avisos'

const textos = [
  ...PATCH_NOTES.flatMap((n) => [n.title, ...n.highlights]),
  AVISO_ATUAL.selo, AVISO_ATUAL.titulo, AVISO_ATUAL.texto,
]

describe('conteúdo do jogo tem tradução', () => {
  for (const [idioma, dic] of [['en', EN], ['es', ES]] as const) {
    it(`patch notes e aviso do banner em ${idioma}`, () => {
      const t = criarTradutor(dic)
      expect(textos.filter((x) => t.traduzir(x) == null)).toEqual([])
    })
  }
})
