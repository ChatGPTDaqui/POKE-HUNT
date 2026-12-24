// Quantas coisas estao esperando uma acao do jogador em cada menu.
//
// CUSTO: `ActionDock` esta sempre montado, entao este poll roda a sessao inteira.
// Eram 7 consultas a cada 5 minutos (as listas completas de Social e Mercado)
// para mostrar dois numeros. Desde 24/12/2026 e UMA RPC, `minhas_pendencias`,
// que devolve so as contagens; as telas buscam as listas quando abrem.
//
// O contador some na hora porque toda acao de Social e de Mercado invalida
// tambem `CHAVE_PENDENCIAS`. Acao nova que mexa nesses numeros precisa fazer o
// mesmo, senao a bolinha fica acesa ate o proximo intervalo.
// O Social ainda chega por REALTIME; o poll de 5 minutos e rede de seguranca
// dele e o caminho principal do Mercado, que nao tem Realtime.
import { useEffect } from 'react'
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { assinarSocialAoVivo } from '@/data/remote/socialRealtime'
import { minhasPendencias, type ContagemDePendencias } from '@/data/remote/pendenciasRpc'
import { supabase } from '@/lib/supabase'
import { demoAtiva } from '@/lib/modoDemo'

export const INTERVALO_PENDENCIAS_MS = 300000
export const CHAVE_PENDENCIAS = ['pendencias']

/** Lista do Social (se aberta) + contador do sino. */
export function recarregarSocial(qc: QueryClient): void {
  void qc.invalidateQueries({ queryKey: ['social'] })
  void qc.invalidateQueries({ queryKey: CHAVE_PENDENCIAS })
}

/**
 * Junta uma rajada de avisos do Social numa recarga so. Ler um fio com 10
 * mensagens gerava 10 avisos, e cada um refazia as 3 consultas da tela.
 */
const ESPERA_DO_LOTE_MS = 400
let recargaMarcada: ReturnType<typeof setTimeout> | null = null
export function recarregarSocialEmLote(qc: QueryClient): void {
  if (recargaMarcada) clearTimeout(recargaMarcada)
  recargaMarcada = setTimeout(() => {
    recargaMarcada = null
    recarregarSocial(qc)
  }, ESPERA_DO_LOTE_MS)
}

// ---------------------------------------------------------------------------
// Assinatura UNICA de Realtime do Social, com contagem de referencia
// ---------------------------------------------------------------------------
// Estado de modulo, e nao `useRef`, porque `usePendenciasDoSocial` e chamado de
// DOIS componentes ao mesmo tempo (`ActionDock` e o sheet "Mais"). Uma assinatura
// por chamador estouraria: `assinarSocialAoVivo` usa `supabase.channel()` com
// nome fixo por usuario (`social-<uid>`), e pedir o mesmo nome antes de remover
// o canal anterior devolve o canal JA inscrito — `.on()` nele lanca "cannot add
// postgres_changes callbacks after subscribe()". Esse bug ja aconteceu no
// `SocialMenu` (ver o comentario que sobrou la) e a contagem de referencia e o
// que impede a terceira ocorrencia.
let assinantes = 0
let cancelarAssinatura: (() => void) | null = null

function useSocialAoVivo(): void {
  const qc = useQueryClient()
  useEffect(() => {
    if (demoAtiva()) return // visitante sem conta: nao ha o que assinar
    assinantes += 1
    if (assinantes === 1 && !cancelarAssinatura) {
      void supabase.auth.getSession().then(({ data }) => {
        const uid = data.session?.user.id
        // `assinantes === 0` cobre a desmontagem acontecendo DENTRO do gap
        // assincrono do `getSession` (StrictMode, remount rapido): sem isto a
        // assinatura subiria depois da limpeza e ficaria orfa.
        if (!uid || assinantes === 0 || cancelarAssinatura) return
        cancelarAssinatura = assinarSocialAoVivo(uid, () => {
          recarregarSocialEmLote(qc)
        })
      })
    }
    return () => {
      assinantes -= 1
      if (assinantes === 0) {
        cancelarAssinatura?.()
        cancelarAssinatura = null
      }
    }
  }, [qc])
}

/**
 * O que esta esperando o jogador no Social, SEPARADO POR NATUREZA (PH-287).
 *
 * Era um numero so, e o numero sozinho mentia por omissao. Carta com item
 * anexado conta DUAS vezes — uma como mensagem por ler, outra como anexo por
 * coletar (PH-22/PH-164, comportamento deliberado pra o presente nao sumir do
 * sino antes de ser recolhido). O jogador lia a mensagem, via o contador cair de
 * 2 pra 1, e o sino continuava aceso sem NADA na tela dizendo que ainda faltava
 * pegar o item. Foi provavelmente o que originou o relato da PH-213, fechada
 * como nao reproduzida: o estado sempre esteve certo, a comunicacao e que nao
 * existia.
 */
export interface PendenciasDoSocial {
  /** O que o sino mostra. Continua sendo a soma — no badge nao cabe mais que um numero. */
  total: number
  /** Mensagens e pedidos que o jogador ainda nao abriu. */
  porLer: number
  /** Itens e POKEs presos em carta, esperando serem recolhidos. */
  anexos: number
}

/** `total` e a soma: o sino so tem lugar pra um numero. */
export function resumoDoSocial(c: ContagemDePendencias | undefined): PendenciasDoSocial {
  if (!c) return { total: 0, porLer: 0, anexos: 0 }
  return { total: c.porLer + c.anexos, porLer: c.porLer, anexos: c.anexos }
}

function usePendencias(): ContagemDePendencias | undefined {
  return useQuery({
    queryKey: CHAVE_PENDENCIAS,
    queryFn: () => minhasPendencias(),
    enabled: !demoAtiva(),
    staleTime: INTERVALO_PENDENCIAS_MS / 2,
    refetchInterval: INTERVALO_PENDENCIAS_MS,
    // Explicito, apesar de ser o default: aba oculta nao tem contador pra
    // ninguem ver, e um jogo idle passa horas em segundo plano.
    refetchIntervalInBackground: false,
  }).data
}

/** Mensagem de conversa nao lida + aviso pendente + anexo ainda nao coletado. */
export function usePendenciasDoSocial(): PendenciasDoSocial {
  useSocialAoVivo()
  return resumoDoSocial(usePendencias())
}

/**
 * O que o sino do Social esta dizendo, em uma frase (PH-287).
 *
 * `null` quando nao ha nada — quem chama trata como "sem bolha", e a tela sem
 * pendencia continua exatamente como era.
 */
export function fraseDasPendencias(p: PendenciasDoSocial): string | null {
  if (p.total === 0) return null
  const partes: string[] = []
  if (p.porLer > 0) {
    partes.push(`${p.porLer} ${p.porLer === 1 ? 'mensagem por ler' : 'mensagens por ler'}`)
  }
  // "por coletar", e nao "anexo pendente": o jogador precisa saber que a acao e
  // PEGAR, e "anexo" e palavra de e-mail, nao de jogo.
  if (p.anexos > 0) {
    partes.push(`${p.anexos} ${p.anexos === 1 ? 'item por coletar' : 'itens por coletar'}`)
  }
  return partes.join(' e ')
}

/** Lances recebidos que ainda esperam aceitar/recusar. */
export function usePendenciasDoMercado(): number {
  return usePendencias()?.lances ?? 0
}
