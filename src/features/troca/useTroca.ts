// PH-314 (PH-120, fatia 4) — a mesa de troca para quem desenha.
//
// O estado e as chamadas moram em `stores/trocaStore`. Aqui ele vira "meu lado" e
// "o lado dele", que e a unica conta que a tela faz.
//
// A UNICA regra daqui e de APRESENTACAO: `confirmacaoValida` compara a versao
// confirmada com a atual pra decidir se o check aparece. O servidor faz a mesma
// comparacao pra decidir se executa.
import { useEffect } from 'react'
import * as trocaRpc from '@/data/remote/trocaRpc'
import type { LinhaDaMesa, SessaoDeTroca } from '@/data/remote/trocaRpc'
import { confirmacaoValida } from '@/data/troca'
import { useAuthStore } from '@/stores/authStore'
import { acompanharTroca, agirNaTroca, useTrocaStore } from '@/stores/trocaStore'

export type PapelNaMesa = 'anfitriao' | 'convidado'

export interface EstadoDaTroca {
  carregando: boolean
  sessao: SessaoDeTroca | null
  mesa: LinhaDaMesa[]
  /** Qual lado eu sou. `null` quando nao ha mesa. */
  papel: PapelNaMesa | null
  /** O id do outro jogador, pra mostrar o nome dele. */
  outroId: string | null
  minhaOferta: LinhaDaMesa[]
  ofertaDoOutro: LinhaDaMesa[]
  euConfirmei: boolean
  eleConfirmou: boolean
  ocupado: boolean
  /** Ate quando (ms) confirmar fica travado porque o outro acabou de mexer na oferta. */
  conferirAte: number
  aceitar: () => Promise<boolean>
  encerrar: () => Promise<boolean>
  porPoke: (pokeUid: string) => Promise<boolean>
  tirarPoke: (pokeUid: string) => Promise<boolean>
  porItem: (itemId: string, quantidade: number) => Promise<boolean>
  tirarItem: (itemId: string, quantidade: number) => Promise<boolean>
  confirmar: () => Promise<boolean>
  desconfirmar: () => Promise<boolean>
}

export function useTroca(): EstadoDaTroca {
  const meuId = useAuthStore((s) => s.user?.id ?? null)
  const { carregando, sessao, mesa, ocupado, conferirAte } = useTrocaStore((s) => s)
  useEffect(() => (meuId ? acompanharTroca(meuId) : undefined), [meuId])

  const agir = agirNaTroca
  const papel: PapelNaMesa | null = sessao && meuId
    ? (sessao.anfitriaoId === meuId ? 'anfitriao' : 'convidado')
    : null
  const outroId = sessao && meuId ? (sessao.anfitriaoId === meuId ? sessao.convidadoId : sessao.anfitriaoId) : null

  const minhaOferta = mesa.filter((l) => l.donoId === meuId)
  const ofertaDoOutro = mesa.filter((l) => l.donoId !== meuId)

  const minhaVersaoConfirmada = sessao && papel === 'anfitriao'
    ? sessao.versaoConfirmadaAnfitriao
    : sessao?.versaoConfirmadaConvidado ?? null
  const versaoDele = sessao && papel === 'anfitriao'
    ? sessao.versaoConfirmadaConvidado
    : sessao?.versaoConfirmadaAnfitriao ?? null

  return {
    carregando,
    sessao,
    mesa,
    papel,
    outroId,
    minhaOferta,
    ofertaDoOutro,
    euConfirmei: !!sessao && confirmacaoValida(sessao.versao, minhaVersaoConfirmada),
    eleConfirmou: !!sessao && confirmacaoValida(sessao.versao, versaoDele),
    ocupado,
    conferirAte,
    aceitar: () => agir(() => trocaRpc.aceitarTroca(sessao!.id)),
    encerrar: () => agir(() => trocaRpc.encerrarTroca(sessao!.id)),
    porPoke: (pokeUid) => agir(() => trocaRpc.porPokeNaMesa(sessao!.id, pokeUid)),
    tirarPoke: (pokeUid) => agir(() => trocaRpc.tirarPokeDaMesa(sessao!.id, pokeUid)),
    porItem: (itemId, quantidade) => agir(() => trocaRpc.porItemNaMesa(sessao!.id, itemId, quantidade)),
    tirarItem: (itemId, quantidade) => agir(() => trocaRpc.tirarItemDaMesa(sessao!.id, itemId, quantidade)),
    // A versao vai do estado que a TELA desenhou, e nao de uma releitura na
    // hora do clique — reler seria concordar com a mudanca sem olhar, que e
    // exatamente o golpe.
    confirmar: () => agir(() => trocaRpc.confirmarTroca(sessao!.id, sessao!.versao)),
    desconfirmar: () => agir(() => trocaRpc.desconfirmarTroca(sessao!.id)),
  }
}
