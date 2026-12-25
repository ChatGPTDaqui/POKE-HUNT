// PH-287 — o sino do Social separa "mensagem por ler" de "item por coletar".
//
// O QUE ESTA ISSUE CONSERTA, e nao e estado
// -----------------------------------------------------------------------------
// Carta com item anexado conta DUAS vezes no sino: uma como mensagem nao lida,
// outra como anexo por coletar. Isso e deliberado (PH-22, PH-164) — sem isso o
// presente sumiria do sino antes de o jogador recolher o item.
//
// O efeito colateral e que o contador anda assim:
//
//     anexo   0 -> 2 -> 1 -> 0
//                  ^    ^    ^
//                  |    |    coletar_anexo_correio
//                  |    marcar_conversa_lida (ler a mensagem)
//                  chega a carta com item
//
// O jogador le a mensagem, o numero cai de 2 pra 1, e o sino CONTINUA ACESO sem
// nada explicando. A bancada `scripts/harness/badge-do-social.mjs` ja tinha
// provado que o estado zera nas tres fontes (foi o que fechou a PH-213 como nao
// reproduzida); o que faltava era a tela dizer O QUE falta, e nao so quantos.
//
// Desde 24/12/2026 quem conta e o banco (`minhas_pendencias`); as regras de cada
// coluna sao conferidas em supabase/testes/onda5.sql. Aqui fica a separacao
// sobrevivendo ate a tela, e a rajada de avisos virando uma recarga so.
import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resumoDoSocial, fraseDasPendencias, recarregarSocialEmLote } from './usePendencias'

import fonteDaDoca from '@/components/hud/ActionDock.tsx?raw'
import fonteDoMais from '@/components/celular/MaisEmPe.tsx?raw'
import fonteDoSocial from '@/features/social/SocialMenu.tsx?raw'

describe('resumoDoSocial separa as duas naturezas (PH-287)', () => {
  it('sem dado nenhum e zero em tudo — nao um `undefined` que vira "NaN" na tela', () => {
    expect(resumoDoSocial(undefined)).toEqual({ total: 0, porLer: 0, anexos: 0 })
  })

  it('o total soma as duas colunas, e os lances do Mercado ficam fora', () => {
    expect(resumoDoSocial({ porLer: 1, anexos: 1, lances: 4 })).toEqual({ total: 2, porLer: 1, anexos: 1 })
  })

  it('ler a mensagem deixa o item — e a tela sabe disso', () => {
    const r = resumoDoSocial({ porLer: 0, anexos: 1, lances: 0 })
    expect(r.total).toBe(1)
    expect(fraseDasPendencias(r)).toBe('1 item por coletar')
  })
})

describe('rajada de avisos do Social', () => {
  afterEach(() => { vi.useRealTimers() })

  it('dez avisos seguidos viram uma recarga da lista e uma do sino', () => {
    vi.useFakeTimers()
    const qc = new QueryClient()
    const invalidar = vi.spyOn(qc, 'invalidateQueries')
    for (let i = 0; i < 10; i++) recarregarSocialEmLote(qc)
    expect(invalidar).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(invalidar.mock.calls.map(([f]) => f?.queryKey)).toEqual([['social'], ['pendencias']])
  })
})

describe('a frase que a tela mostra (PH-287)', () => {
  it('so mensagens', () => {
    expect(fraseDasPendencias({ total: 3, porLer: 3, anexos: 0 })).toBe('3 mensagens por ler')
  })

  it('so itens', () => {
    expect(fraseDasPendencias({ total: 2, porLer: 0, anexos: 2 })).toBe('2 itens por coletar')
  })

  it('as duas, e a conjuncao no meio', () => {
    expect(fraseDasPendencias({ total: 2, porLer: 1, anexos: 1 }))
      .toBe('1 mensagem por ler e 1 item por coletar')
  })

  it('singular e plural, um por um', () => {
    // Frase de UI com "1 mensagens" le como bug de programa.
    expect(fraseDasPendencias({ total: 1, porLer: 1, anexos: 0 })).toBe('1 mensagem por ler')
    expect(fraseDasPendencias({ total: 1, porLer: 0, anexos: 1 })).toBe('1 item por coletar')
  })

  it('nada pendente nao gera frase — a tela sem pendencia fica como era', () => {
    expect(fraseDasPendencias({ total: 0, porLer: 0, anexos: 0 })).toBeNull()
  })
})

// A separacao acima nao vale nada se ela morrer no caminho ate a tela — que foi
// exatamente o que acontecia: a RPC ja devolvia as duas contagens, e o cliente as
// somava antes de renderizar.
//
// Renderizar `SheetMais` de verdade exigiria subir QueryClient, sessao do
// Supabase e o Realtime do Social; o que estes dois casos garantem e mais
// modesto e ainda assim o que importa: a frase e a etiqueta CONTINUAM ligadas na
// arvore. Se alguem voltar a passar so o numero, ficam vermelhos.
describe('a separacao sobrevive ate a tela (PH-287)', () => {
  it('a doca passa a frase pro item de Social, e nao so o total', () => {
    expect(fonteDaDoca).toContain('fraseDasPendencias')
    expect(fonteDaDoca).toMatch(/descricaoDoBadge=\{d\.screen === 'social'/)
    // No celular em pé o Social mora na aba Mais.
    expect(fonteDoMais).toMatch(/id === 'social' && doSocial/)
    // O selo continua mostrando o TOTAL: separar a leitura nao muda o numero que
    // a PH-22 e a PH-164 decidiram acender.
    expect(fonteDaDoca).toContain('pendenciasSocial.total')
  })

  it('a conversa com item por coletar diz isso em PALAVRA, sem `title=`', () => {
    // O fim do recorte e procurado A PARTIR do inicio, e nao do zero: `naoLidas`
    // aparece ANTES na borda do card, e um `indexOf` solto devolvia um recorte
    // invertido — vazio, e o caso passaria sem olhar nada.
    const inicio = fonteDoSocial.indexOf('c.anexosPendentes > 0')
    expect(inicio).toBeGreaterThan(0)
    const linha = fonteDoSocial.slice(inicio, fonteDoSocial.indexOf('c.naoLidas > 0', inicio))
    expect(linha.length).toBeGreaterThan(50)
    expect(linha).toContain('por coletar')
    // O `title=` nativo nao abre no dedo, e a lista do Social e onde o jogador
    // vai procurar o que ficou faltando.
    expect(linha).not.toContain('title=')
  })
})
