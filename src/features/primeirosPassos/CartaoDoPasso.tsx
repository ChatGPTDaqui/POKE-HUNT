// O objetivo em destaque da Jornada do Novato, com barra ao vivo e recompensa, e
// a coleta que todas as telas da jornada usam.
//
// Substitui o texto fixo "Próximo objetivo: Campo Aberto · estágio 1", que não
// andava enquanto o jogador cumpria e não dizia o que ele ganhava. Depois que a
// jornada acaba, volta a mostrar o marco da Jornada do Treinador (`ProximoObjetivo`).
//
// "Ir" abre a tela em que o objetivo se cumpre; quando ele está cumprido, o botão
// Coletar pede a recompensa ao servidor.
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Gift, LockSimple } from '@phosphor-icons/react'
import {
  PRIMEIROS_PASSOS, capitulosFechadosPor, dicaDoPasso, precisaIr, situacaoDosCapitulos, situacaoDosPassos,
  type EstadoDosPassos, type PassoDef, type RecompensaDoPasso,
} from '@/data/primeirosPassos'
import { somaDasRecompensas } from '@/data/recompensasDeNivel'
import { getItem } from '@/data/items'
import { useCelebracaoStore } from '@/stores/celebracaoStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useMochilaStore } from '@/stores/mochilaStore'
import { usePassosStore } from '@/stores/passosStore'
import { useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'
import { useToastStore } from '@/stores/toastStore'
import { pedirAcao, liquidar } from '@/data/remote/autoridade'
import { ErroServidor, servidorAtivo } from '@/data/remote/servidor'
import { Meter } from '@/components/game/controls'
import { ProximoObjetivo } from '@/features/hunt/JornadaDoTreinador'
import { cn } from '@/lib/utils'
import { useAvisoDeCadeado } from './useDesbloqueio'

export function textoDaRecompensa(r: RecompensaDoPasso): string {
  const partes = r.ouro > 0 ? [`${r.ouro.toLocaleString('pt-BR')} ouro`] : []
  if (r.diamantes) partes.push(`${r.diamantes} diamante${r.diamantes > 1 ? 's' : ''}`)
  for (const i of r.itens) partes.push(`${i.quantidade} ${getItem(i.itemId)?.name ?? i.itemId}`)
  return partes.join(' + ')
}

/** O recorte do save que a jornada lê, com referência estável entre renders. */
function useEstadoDosPassos(): EstadoDosPassos {
  const pokedexKills = useGameStateStore(s => s.pokedexKills)
  const team = useGameStateStore(s => s.team)
  const bagPokes = useGameStateStore(s => s.bagPokes)
  const biomaProgress = useGameStateStore(s => s.biomaProgress)
  const missoesReivindicadas = useGameStateStore(s => s.missoesReivindicadas)
  const especialidades = useGameStateStore(s => s.especialidades)
  const trainer = useGameStateStore(s => s.trainer)
  return useMemo(
    () => ({ pokedexKills, team, bagPokes, biomaProgress, missoesReivindicadas, especialidades, trainer }),
    [pokedexKills, team, bagPokes, biomaProgress, missoesReivindicadas, especialidades, trainer],
  )
}

export function useSituacao() {
  const estado = useEstadoDosPassos()
  const reivindicados = usePassosStore(s => s.reivindicados)
  return useMemo(() => situacaoDosPassos(estado, reivindicados), [estado, reivindicados])
}

export function useCapitulos() {
  const estado = useEstadoDosPassos()
  const reivindicados = usePassosStore(s => s.reivindicados)
  return useMemo(() => situacaoDosCapitulos(estado, reivindicados), [estado, reivindicados])
}

/** Id da hunt em que o jogador está, ou `null` no hospital. */
export const useMapaAtual = () => useWorldStore(s => s.mapDef?.id ?? null)

/** Busca o que já foi coletado, uma vez, em qualquer tela que mostre a jornada. */
export function useCarregarPassos(): boolean {
  const carregado = usePassosStore(s => s.carregado)
  useEffect(() => {
    if (carregado) return
    if (servidorAtivo()) void usePassosStore.getState().carregar()
    else usePassosStore.setState({ carregado: true })
  }, [carregado])

  // A mochila vem sob demanda: sem ela, quem entra com POKEs guardados lia
  // "Capture um POKE 1/2" tendo cinco. So carrega se o objetivo depende dela.
  const estado = useEstadoDosPassos()
  const mochilaCarregada = useMochilaStore(s => s.carregada)
  const reivindicados = usePassosStore(s => s.reivindicados)
  const faltaAMochila = carregado && !mochilaCarregada
    && PRIMEIROS_PASSOS.some(p => p.contaAMochila && !reivindicados.has(p.id) && p.atual(estado) < p.alvo)
  useEffect(() => {
    if (faltaAMochila && servidorAtivo()) void useMochilaStore.getState().carregar()
  }, [faltaAMochila])
  return carregado
}

export function abrirDestino(p: PassoDef): void {
  const ui = useUiStore.getState()
  if (p.destino === 'auto') { ui.closeScreen(); ui.setAutoOpen(true) }
  else ui.openScreen(p.destino ?? 'hunts')
}

/** Pede um prêmio ao servidor. `true` = está coletado (por esta chamada ou por outra). */
async function pagar(p: PassoDef): Promise<'pago' | 'ja-coletado' | 'falhou'> {
  let ja = false
  const ok = await pedirAcao({ tipo: 'reivindicarPasso', passoId: p.id }, () => {
    const g = useGameStateStore.getState()
    if (p.recompensa.ouro > 0) g.addGold(p.recompensa.ouro)
    for (const i of p.recompensa.itens) g.addItem(i.itemId, i.quantidade)
  }, {
    tratarErroLocalmente: (erro) => {
      // Outra aba já coletou: só alinha o estado, sem toast vermelho.
      ja = erro instanceof ErroServidor && erro.message === 'Objetivo já coletado.'
      return ja
    },
  })
  return ok ? 'pago' : ja ? 'ja-coletado' : 'falhou'
}

/** Coleta um ou mais objetivos prontos, avisa a soma e comemora o capítulo que fechar. */
export async function coletarObjetivos(lista: readonly PassoDef[]): Promise<void> {
  // A RPC lê o save GRAVADO. Liquidar a caçada antes põe no banco os abates
  // que a tela já mostra; sem sessão aberta isso não faz nada.
  await liquidar().catch(() => {})
  const antes = usePassosStore.getState().reivindicados
  const pagos: PassoDef[] = []
  // Em sequência: as RPCs disputam o mesmo lock por jogador.
  for (const p of lista) {
    const r = await pagar(p)
    // Uma recusa para a fila: sem rede, a lista inteira viraria uma pilha de avisos.
    if (r === 'falhou') break
    usePassosStore.getState().marcar(p.id)
    if (r === 'pago') pagos.push(p)
  }
  if (pagos.length === 0) return
  useToastStore.getState().pushToast(`Recompensa: ${textoDaRecompensa(somaDasRecompensas(pagos))}`, 'success', 'world')
  // Um cartão só, do capítulo mais alto: o veterano fecha vários de uma vez.
  const fechado = capitulosFechadosPor(pagos.map(p => p.id), antes).at(-1)
  if (!fechado) return
  // Fora de ordem, o que vem a seguir e o primeiro capitulo ainda aberto, e a
  // jornada so esta completa quando nao sobra nenhum.
  const feitos = usePassosStore.getState().reivindicados
  const seguinte = PRIMEIROS_PASSOS.find(p => !feitos.has(p.id))?.capitulo
  useCelebracaoStore.getState().celebrar({ tipo: 'capitulo', capitulo: fechado, ...(seguinte ? { seguinte } : {}) })
}

export const coletar = (p: PassoDef): Promise<void> => coletarObjetivos([p])

/** "Capítulo 2 · 1 de 3": um texto só, para a tradução achar a frase inteira. */
export const rotuloDoCapitulo = (capitulo: number, posicao: number, total: number): string =>
  `Capítulo ${capitulo} · ${posicao} de ${total}`

/** Botão de coletar com a trava do clique duplo. */
export function BotaoColetar({ passos, className }: { passos: readonly PassoDef[]; className?: string }) {
  const [coletando, setColetando] = useState(false)
  return (
    <button type="button" disabled={coletando}
      onClick={async () => { setColetando(true); try { await coletarObjetivos(passos) } finally { setColetando(false) } }}
      className={cn('jogo-botao shrink-0 rounded-[.5em] bg-ok px-[.7em] py-[.45em] font-bold text-n950 disabled:opacity-60', className)}>
      {coletando ? '...' : 'Coletar'}
    </button>
  )
}

export function BotaoIr({ passo, className }: { passo: PassoDef; className?: string }) {
  return (
    <button type="button" onClick={() => abrirDestino(passo)} aria-label={`Ir para: ${passo.titulo}`}
      className={cn('jogo-botao passo-ir flex shrink-0 items-center gap-[.2em] rounded-[.5em] border border-menu-line bg-menu-brand/20 px-[.6em] py-[.45em] font-bold text-menu-ink', className)}>
      <span>Ir</span><ArrowRight weight="bold" aria-hidden />
    </button>
  )
}

export function CartaoDoPasso() {
  const carregado = useCarregarPassos()
  const { destaque } = useSituacao()
  const mapa = useMapaAtual()
  const aviso = useAvisoDeCadeado()
  const [avisoVisivel, setAvisoVisivel] = useState(false)
  useEffect(() => {
    if (!aviso.texto) return
    setAvisoVisivel(true)
    const id = setTimeout(() => setAvisoVisivel(false), 4000)
    return () => clearTimeout(id)
  }, [aviso.seq, aviso.texto])

  // Sem saber o que já foi pago, não oferece nada: mostrar "Coletar" de um
  // objetivo já coletado só renderia uma recusa do servidor.
  if (!carregado || !destaque) return <ProximoObjetivo />

  const { passo, progresso, pronto, posicao, total } = destaque
  return (
    <div
      className={cn(
        'pointer-events-auto flex w-full items-center gap-[.5em] rounded-[.5em] border bg-menu-card/92 px-[.55em] py-[.35em] text-[.78em]',
        pronto ? 'border-ok/60' : 'border-menu-line',
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="text-[.85em] font-bold text-menu-brand">{rotuloDoCapitulo(passo.capitulo, posicao, total)}</div>
        <div className="flex items-baseline gap-[.4em]">
          <span className="font-medium text-menu-ink">{passo.titulo}</span>
          <span className="ml-auto shrink-0 tabular-nums text-menu-ink">{progresso}/{passo.alvo}</span>
        </div>
        <Meter pct={progresso / passo.alvo * 100} height=".28em" color={pronto ? 'var(--color-ok)' : 'var(--color-primary)'} className="my-[.25em]" />
        <div className="flex items-center gap-[.3em] text-[.9em] text-menu-muted">
          <Gift weight="fill" className="shrink-0 text-warn" aria-hidden />
          <span>{textoDaRecompensa(passo.recompensa)}</span>
        </div>
        {avisoVisivel && aviso.texto && (
          <p role="status" className="mt-[.2em] flex items-center gap-[.3em] rounded-[.3em] bg-warn/15 px-[.3em] py-[.1em] text-[.9em] text-warn">
            <LockSimple weight="fill" className="shrink-0" aria-hidden /><span>{aviso.texto}</span>
          </p>
        )}
        {!pronto && !avisoVisivel && <p className="mt-[.15em] text-[.9em] text-menu-muted">{dicaDoPasso(passo, mapa)}</p>}
      </div>
      {pronto
        ? <BotaoColetar passos={[passo]} className="animate-pulse" />
        : precisaIr(passo, mapa) && <BotaoIr passo={passo} />}
    </div>
  )
}
