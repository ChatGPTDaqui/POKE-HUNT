// Regra do dono (08/12/2026): todo conteúdo do jogo segue o idioma do jogador.
// Patch notes e o aviso do banner são texto em português com tradução pelos
// dicionários (chave = o próprio texto). Nota ou aviso novo sem entrada em
// inglês e espanhol reprova aqui, em vez de aparecer em português para quem
// joga em outro idioma.
import { describe, expect, it } from 'vitest'
import EN from './dicionarios/en'
import ES from './dicionarios/es'
import EN_ANTIGAS from './dicionarios/enNotasAntigas'
import ES_ANTIGAS from './dicionarios/esNotasAntigas'
import { criarTradutor } from './tradutor'
import { PATCH_NOTES_RECENTES } from '@/data/patchNotes'
import { PATCH_NOTES_ANTIGAS } from '@/data/patchNotesAntigas'
import { AVISO_ATUAL, AVISO_DE_NATAL, PASSOS_DO_NATAL } from '@/data/avisos'
import { ITENS_DE_EVENTO } from '@/data/eventoDeNatal'
import { ITENS_DA_HERBALISTA } from '@/data/mentaDaNatureza'
import { infoDoItem } from '@/data/itemInfo'
import { ITENS_SEGURAVEIS, NOME_DO_DEGRAU } from '@/data/itensSeguraveis'
import { SKINS_PLANEJADAS } from '@/data/skinsDoTreinador'
import { lugaresDoSeguravel } from '@/data/dropDeSeguraveis'

const textos = [
  ...PATCH_NOTES_RECENTES.flatMap((n) => [n.title, ...n.highlights]),
  AVISO_ATUAL.selo, AVISO_ATUAL.titulo, AVISO_ATUAL.texto,
  AVISO_DE_NATAL.selo, AVISO_DE_NATAL.titulo, AVISO_DE_NATAL.texto,
  ...PASSOS_DO_NATAL.flatMap((p) => [p.titulo, p.texto]),
  ...Object.values({ ...ITENS_DE_EVENTO, ...ITENS_DA_HERBALISTA }).flatMap((i) => [i.name, i.description, ...infoDoItem(i).efeitos]),
  // O requisito escrito embaixo da skin trancada, e os nomes que nao sao proprios.
  ...SKINS_PLANEJADAS.flatMap((s) => (s.desbloqueio.t === 'conquista' ? [s.desbloqueio.dica] : [])),
  ...['Professor Carvalho', 'Recruta Rocket', 'Recruta Rocket (ela)'].flatMap((n) => [n, `🔒 ${n}`]),
  ...Object.values(ITENS_SEGURAVEIS).flatMap((i) => [i.description, ...lugaresDoSeguravel(i), NOME_DO_DEGRAU[i.degrau]]),
]

describe('conteúdo do jogo tem tradução', () => {
  for (const [idioma, dic] of [['en', EN], ['es', ES]] as const) {
    it(`patch notes e aviso do banner em ${idioma}`, () => {
      const t = criarTradutor(dic)
      expect(textos.filter((x) => t.traduzir(x) == null)).toEqual([])
    })
  }

  for (const [idioma, dic] of [['en', { ...EN, ...EN_ANTIGAS }], ['es', { ...ES, ...ES_ANTIGAS }]] as const) {
    it(`patch notes antigas em ${idioma}, com o dicionario da tela delas`, () => {
      const t = criarTradutor(dic)
      const antigas = PATCH_NOTES_ANTIGAS.flatMap((n) => [n.title, ...n.highlights])
      expect(antigas.filter((x) => t.traduzir(x) == null)).toEqual([])
    })
  }
})
