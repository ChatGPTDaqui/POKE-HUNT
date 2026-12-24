// Todo texto da Jornada do Novato tem tradução em inglês e espanhol. O texto em
// JSX não passa por `conteudoTraduzido.test.ts`; o que a jornada monta em função
// (dica, requisito, prêmio, rótulo) é conferido aqui, do jeito que chega na tela.
import { describe, expect, it } from 'vitest'
import { DESBLOQUEIO_POR_TELA, NOME_DA_TELA, textoDoRequisito } from '@/data/desbloqueios'
import { FIM_DO_IMPULSO, impulsoDoNovato } from '@/data/impulsoDoNovato'
import { CAPITULOS, PRIMEIROS_PASSOS } from '@/data/primeirosPassos'
import { rotaDoTreinador } from '@/data/rotaDoTreinador'
import { TUTORIAIS } from '@/data/tutoriais'
import EN from '@/features/traducao/dicionarios/en'
import ES from '@/features/traducao/dicionarios/es'
import { criarTradutor } from '@/features/traducao/tradutor'
import { rotuloDoCapitulo, textoDaRecompensa } from './CartaoDoPasso'
import { ateQualNivel, explicacaoDoImpulso } from './SeloDoImpulso'

const rota = rotaDoTreinador({
  passosCumpridos: 0, nivelDoTreinador: 1, progresso: {}, lanceVencido: false, maiorEspecialidade: 0,
  conquistas: { carregadas: true, total: 0, ouro: 0 }, maiorPesquisa: 0,
})

const textos = [
  'Jornada do Novato', 'A Jornada do Novato', 'Professor Carvalho', 'Libera:', 'Ir', 'Coletar', 'Coletar tudo', 'JORNADA COMPLETA!',
  'Você completou a Jornada do Novato. O mundo inteiro é seu agora!', 'Capítulo completo',
  'Objetivo já coletado.', 'Objetivo ainda não cumprido (3 de 5).',
  ...CAPITULOS.flatMap(c => [c.titulo, c.fala, `Capítulo ${c.numero}`, `A seguir: Capítulo ${c.numero}`, `Capítulo ${c.numero} completo!`, rotuloDoCapitulo(c.numero, 1, 4)]),
  ...PRIMEIROS_PASSOS.flatMap(p => [p.titulo, p.dica, p.dicaEmCampo, p.dicaNaRota46, `Ir para: ${p.titulo}`,
    `Objetivo: ${p.titulo}, 1 de ${p.alvo}. ${p.dica}`, `Objetivo pronto: ${p.titulo}. Prêmio: ${textoDaRecompensa(p.recompensa)}.`]),
  ...Object.values(NOME_DA_TELA),
  ...Object.values(DESBLOQUEIO_POR_TELA).flatMap(p => [textoDoRequisito(p), textoDoRequisito(p, true), textoDoRequisito(p, false, true)]),
  ...Array.from({ length: FIM_DO_IMPULSO }, (_, i) => explicacaoDoImpulso(i + 1)),
  `EXP ×${impulsoDoNovato(1)}`, `Impulso de Novato · EXP ×${impulsoDoNovato(1)}`,
  ...rota[0].marcos.flatMap(m => [m.titulo, m.libera]),
  ...TUTORIAIS.slice(0, 1).flatMap(t => [t.titulo, t.resumo, t.curto, ...t.passos.flatMap(p => [p.titulo, p.corpo])]),
].filter((x): x is string => !!x)

describe('a Jornada do Novato fala o idioma do jogador', () => {
  for (const [idioma, dic, ouro] of [['en', EN, 'gold'], ['es', ES, 'oro']] as const) {
    it(`todo texto tem tradução em ${idioma}`, () => {
      const t = criarTradutor(dic)
      expect([...new Set(textos)].filter(x => t.traduzir(x) == null)).toEqual([])
      // O nome do objetivo citado dentro de outra frase também sai traduzido.
      expect(PRIMEIROS_PASSOS.filter(p => t.traduzir(`Ir para: ${p.titulo}`)!.includes(p.titulo) && t.traduzir(p.titulo) !== p.titulo).map(p => p.id)).toEqual([])
      const premio = t.traduzir(`Recompensa: ${textoDaRecompensa(PRIMEIROS_PASSOS[0].recompensa)}`)!
      expect(premio).toContain(` ${ouro} + `)
    })
  }

  it('o impulso diz até onde vale o multiplicador de agora', () => {
    expect([1, 10, 11, 20, 25, 30].map(ateQualNivel)).toEqual([10, 10, 20, 20, 25, 30])
    expect(explicacaoDoImpulso(1)).toContain('EXP ×8 até o Lv 10')
  })
})
