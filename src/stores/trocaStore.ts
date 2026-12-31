// A mesa de troca, uma so para o jogo inteiro (31/12/2026).
//
// Antes o estado morava na tela Troca. Com ela fechada, ninguem sabia do convite
// (5 de cada 12 mesas venciam sem resposta), nem que a mesa tinha acabado: o POKE
// voltava para a conta e a Mochila aberta continuava sem ele, o que ja foi
// confundido com golpe. Agora o aviso global e a tela leem daqui.
//
// O servidor continua dono de toda regra. Aqui se le, se chama e se compara o
// retrato novo com o anterior para dizer ao jogador o que mudou.
import { create } from 'zustand'
import * as trocaRpc from '@/data/remote/trocaRpc'
import type { LinhaDaMesa, SessaoDeTroca } from '@/data/remote/trocaRpc'
import { ErroServidor } from '@/data/remote/servidor'
import { TROCA_ESPERA_APOS_MUDANCA_MS, confirmacaoValida, trocaViva } from '@/data/troca'
import { useToastStore } from '@/stores/toastStore'
import { useMochilaStore } from '@/stores/mochilaStore'

interface EstadoDaMesa {
  carregando: boolean
  sessao: SessaoDeTroca | null
  mesa: LinhaDaMesa[]
  ocupado: boolean
  /** Ate quando (ms) o botao de confirmar fica travado: o outro acabou de mexer na oferta. */
  conferirAte: number
}

const VAZIO: EstadoDaMesa = { carregando: true, sessao: null, mesa: [], ocupado: false, conferirAte: 0 }

export const useTrocaStore = create<EstadoDaMesa>(() => VAZIO)

let meuId: string | null = null
let usuarios = 0
let parar: (() => void) | null = null
/** So a leitura mais nova escreve: duas em voo podem voltar fora de ordem. */
let rodada = 0
/** Mesas cujo fim ja foi anunciado. O fim chega pela acao E pelo tempo real. */
const anunciadas = new Set<string>()

function avisar(texto: string, tipo: 'success' | 'error'): void {
  useToastStore.getState().pushToast(texto, tipo, 'world')
}

/**
 * Relê a Mochila depois que o servidor mexeu nela. So recarrega na hora se ela ja
 * estava aberta nesta sessao; senao a proxima tela que a usar carrega.
 */
function relerMochila(): void {
  const { carregada, invalidar, carregar } = useMochilaStore.getState()
  invalidar()
  if (carregada) void carregar()
}

function minhaConfirmacao(s: SessaoDeTroca): number | null {
  return s.anfitriaoId === meuId ? s.versaoConfirmadaAnfitriao : s.versaoConfirmadaConvidado
}

const ofertaDele = (mesa: LinhaDaMesa[]) => mesa.filter((l) => l.donoId !== meuId).map((l) => `${l.id}:${l.quantidade}`).join()

function anunciarDesfecho(fim: SessaoDeTroca, antes: SessaoDeTroca, tinhaPokeMeu: boolean): void {
  if (anunciadas.has(fim.id)) return
  anunciadas.add(fim.id)
  const convite = antes.estado === 'convidada'
  if (fim.estado === 'concluida') {
    relerMochila()
    avisar('Troca concluída.', 'success')
    return
  }
  // Cancelada ou vencida: o que era meu voltou para a mochila no servidor.
  if (tinhaPokeMeu) relerMochila()
  if (fim.estado === 'expirada') {
    avisar(convite ? 'O convite de troca expirou.' : 'A troca expirou — o que estava na mesa voltou pra você.', 'error')
  } else if (fim.estado === 'cancelada' && fim.encerradaPor !== meuId) {
    avisar(convite
      ? (antes.convidadoId === meuId ? 'O convite de troca foi cancelado.' : 'Seu convite de troca foi recusado.')
      : 'A outra pessoa cancelou a troca.', 'error')
  }
}

function aplicar(nova: SessaoDeTroca, mesa: LinhaDaMesa[]): void {
  const { sessao: antes, mesa: mesaAntes, conferirAte } = useTrocaStore.getState()
  let ate = conferirAte
  if (antes?.id === nova.id) {
    if (antes.estado === 'convidada' && nova.estado === 'aberta' && nova.anfitriaoId === meuId) {
      avisar('Convite aceito. A mesa de troca está aberta.', 'success')
    }
    if (ofertaDele(mesaAntes) !== ofertaDele(mesa)) {
      ate = Date.now() + TROCA_ESPERA_APOS_MUDANCA_MS
      if (confirmacaoValida(antes.versao, minhaConfirmacao(antes)) && !confirmacaoValida(nova.versao, minhaConfirmacao(nova))) {
        avisar('A oferta mudou e a sua confirmação caiu. Confira a mesa antes de confirmar de novo.', 'error')
      }
    }
  }
  useTrocaStore.setState({ sessao: nova, mesa, conferirAte: ate })
}

const temPokeMeu = () => useTrocaStore.getState().mesa.some((l) => l.tipo === 'poke' && l.donoId === meuId)

function avisarErro(e: unknown): void {
  avisar(e instanceof ErroServidor ? e.message : 'Não foi possível falar com a mesa de troca.', 'error')
}

/** `calado` nas releituras de fundo: sem rede, elas falhariam com um aviso a cada vez. */
export async function recarregarTroca(calado = false): Promise<void> {
  const minha = ++rodada
  try {
    const viva = await trocaRpc.minhaTrocaViva()
    if (minha !== rodada) return
    if (viva) {
      const mesa = viva.estado === 'aberta' ? await trocaRpc.lerMesa(viva.id) : []
      if (minha === rodada) aplicar(viva, mesa)
      return
    }
    // A mesa que eu acompanhava acabou: o desfecho esta na linha dela.
    const { sessao: antes } = useTrocaStore.getState()
    if (antes) {
      const tinha = temPokeMeu()
      const fim = await trocaRpc.lerTroca(antes.id)
      if (minha !== rodada) return
      if (fim) anunciarDesfecho(fim, antes, tinha)
    }
    useTrocaStore.setState({ sessao: null, mesa: [], conferirAte: 0 })
  } catch (e) {
    if (!calado) avisarErro(e)
  } finally {
    useTrocaStore.setState({ carregando: false })
  }
}

/** Toda acao passa por aqui: uma de cada vez, e a mesa relida do servidor no fim. */
export async function agirNaTroca(acao: () => Promise<SessaoDeTroca>): Promise<boolean> {
  if (useTrocaStore.getState().ocupado) return false
  useTrocaStore.setState({ ocupado: true })
  const { sessao: antes } = useTrocaStore.getState()
  const tinha = temPokeMeu()
  try {
    const nova = await acao()
    const minha = ++rodada
    if (trocaViva(nova.estado)) {
      const mesa = nova.estado === 'aberta' ? await trocaRpc.lerMesa(nova.id) : []
      if (minha === rodada) aplicar(nova, mesa)
    } else {
      anunciarDesfecho(nova, antes ?? nova, tinha)
      useTrocaStore.setState({ sessao: null, mesa: [], conferirAte: 0 })
    }
    return true
  } catch (e) {
    avisarErro(e)
    // Metade das recusas ("A oferta mudou") existe porque o servidor tem um
    // estado que a tela ainda nao tem.
    await recarregarTroca()
    return false
  } finally {
    useTrocaStore.setState({ ocupado: false })
  }
}

/** Liga o acompanhamento. Contado por referencia: o aviso global e a tela usam juntos. */
export function acompanharTroca(userId: string): () => void {
  if (meuId !== userId) { parar?.(); parar = null; usuarios = 0; meuId = userId }
  usuarios += 1
  if (!parar) {
    useTrocaStore.setState(VAZIO)
    void recarregarTroca()
    const desligarCanal = trocaRpc.assinarMinhaTroca(userId, () => { void recarregarTroca() })
    // O celular corta o canal com o jogo em segundo plano: ao voltar, relê.
    const aoVoltar = () => { if (document.visibilityState === 'visible') void recarregarTroca(true) }
    document.addEventListener('visibilitychange', aoVoltar)
    // Venceu na tela: pergunta ao servidor, que encerra e devolve tudo.
    const relogio = setInterval(() => {
      const { sessao, ocupado } = useTrocaStore.getState()
      if (sessao && !ocupado && Date.now() > new Date(sessao.expiraEm).getTime() + 1000) void recarregarTroca(true)
    }, 5000)
    parar = () => {
      desligarCanal()
      document.removeEventListener('visibilitychange', aoVoltar)
      clearInterval(relogio)
      rodada += 1
      anunciadas.clear()
      useTrocaStore.setState(VAZIO)
    }
  }
  let ativo = true
  return () => {
    if (!ativo || meuId !== userId) return
    ativo = false
    usuarios -= 1
    if (usuarios === 0) { parar?.(); parar = null }
  }
}
