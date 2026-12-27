// Trilho de reservas — a fila atras do POKE em campo (PH-75).
//
// SO as reservas. O POKE em campo ja tem a linha inteira do `StatusRail` (HP,
// XP, status, evolucao); repetir a foto dele aqui seria gastar a coluna com
// informacao que ja esta dois centimetros acima. Por isso a numeracao comeca em
// 2: o slot 1 e o campo.
//
// Isso tambem e o que faz "arrastar pra organizar" e "colocar em campo"
// conviverem. No modelo do servidor o ativo e SEMPRE o slot 0 (`definir_ativo`
// rotaciona o escolhido pro topo e empurra o resto pra baixo), entao ordem e
// campo nao sao independentes. Como o trilho mostra so a fila DE TRAS, arrastar
// reordena a fila e "colocar em campo" tira da fila — nenhuma acao desfaz a
// outra.
//
// Onde ele mora: dentro do container do topo que ja existe (o do `StatusRail` e
// do `SalaChip`), como bloco alinhado a esquerda. `HudLayer.tsx` registra que um
// `ActivePokeCard` ancorado a esquerda foi removido porque em 390px os cards
// laterais somavam ~450px numa tela de 374px uteis e cobriam a barra de HP.
// Entrando no mesmo container, o trilho EMPURRA em vez de sobrepor, que e a
// regra que aquele arquivo estabelece.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowFatUp, IdentificationCard, UserMinus } from '@phosphor-icons/react'
import { SPECIES, type PokeInstance } from '@/data/pokes'
import { faceIconUrl } from '@/data/sprites'
import { escolherFace, faceEmocaoUrl } from '@/data/faceEmotions'
import { molduraDaRaridade, fundoDaCor } from '@/data/rarity'
import { controller } from '@/engine/controller'
import { useGameStateStore } from '@/stores/gameStateStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { useDeviceMode, useUiStore } from '@/stores/uiStore'
import { PokeTooltipContent } from '@/components/shared/PokeTooltipContent'
import { cn } from '@/lib/utils'
import { ABATES_PARA_CHOCAR, type Ovo } from '@/data/ovos'
import { RARITIES } from '@/data/rarity'
import { OvoArte } from '@/features/ovos/OvoArte'
import '@/features/ovos/ovos.css'

/** Retratos representativos; o botão preserva no mínimo 44×44 px. */
const TAMANHO_AMPLO = 1.8
const TAMANHO_COMPACTO = 1.6

/**
 * Quantos pixels o ponteiro precisa andar pra virar arrasto.
 *
 * Sem folga, qualquer clique com tremida de dedo comeca um arrasto e o menu
 * nunca abre no toque. Seis e o menor valor que sobreviveu ao teste de tocar e
 * soltar sem mover de proposito.
 */
const FOLGA_DE_ARRASTO = 6

const LUGAR_DO_MENU = {
  acima: 'bottom-full left-0 mb-[6px] max-w-[calc(100vw-16px)]',
  'ao-lado': 'top-0 left-full ml-[4px] max-w-[calc(100vw-108px)]',
  abaixo: 'top-full left-0 mt-[.25em] max-w-full',
}

interface Arrasto {
  /** Indice NA EQUIPE (nao no trilho): reserva 0 do trilho e equipe 1. */
  indice: number
  inicio: number
  deslocamento: number
  passou: boolean
}

/** `emPe`: fila deitada acima dos golpes, no celular em pé; o menu abre para cima. */
export function ReservasRail({ emPe = false }: { emPe?: boolean } = {}) {
  const team = useGameStateStore((s) => s.team)
  const activeIndex = useGameStateStore((s) => s.activeIndex)
  // Ovos na equipe (21/10/2026, pedido do dono): ocupam vaga, entao aparecem
  // no trilho junto das reservas, com o progresso de chocar no lugar do HP.
  const todosOsOvos = useGameStateStore((s) => s.ovos)
  const { compacto: celular, coarse } = useDeviceMode()
  // Coluna na lateral: hoje só no celular deitado.
  const compacto = celular && !emPe
  const showProfile = usePokeProfileStore((s) => s.showProfile)

  const [arrasto, setArrasto] = useState<Arrasto | null>(null)
  const [menuAberto, setMenuAberto] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const passoDoCard = useRef(0)
  const trilhoRef = useRef<HTMLDivElement>(null)

  // O POKE em campo vive no StatusRail e NAO se repete aqui.
  //
  // Sai por `activeIndex`, e nao por `slice(1)` (PH-382). O invariante e que os
  // dois dao no mesmo — `team[0]` E o ativo —, mas quando ele quebrou o trilho
  // desenhou o POKE de campo como reserva: mesma instancia nos dois lugares,
  // logo nivel e HP subindo em dobro na tela e o POKE do slot 0 invisivel. O
  // conserto do invariante esta no motor e na carga; isto e a garantia de que
  // uma quebra futura nao volta a duplicar POKE na tela.
  const reservas = team
    .map((poke, indice) => ({ poke, indice }))
    .filter(({ indice }) => indice !== activeIndex)

  const tamanho = celular ? TAMANHO_COMPACTO : TAMANHO_AMPLO

  // Quantas posicoes o card andou, a partir do deslocamento em pixels.
  const deslocamentoEmPosicoes = useCallback((px: number) => {
    const passo = passoDoCard.current
    if (!passo) return 0
    return Math.round(px / passo)
  }, [])

  // Fecha o menu ao tocar/clicar fora. Listener de documento, mesmo padrao do
  // fechar-ao-tocar-fora dos sheets — um backdrop que capturasse o toque faria
  // qualquer acao seguinte exigir dois toques.
  useEffect(() => {
    if (!menuAberto) return
    function aoApontar(e: PointerEvent) {
      if (!trilhoRef.current?.contains(e.target as Node)) setMenuAberto(null)
    }
    document.addEventListener('pointerdown', aoApontar)
    return () => document.removeEventListener('pointerdown', aoApontar)
  }, [menuAberto])

  // Equipe sem reserva nenhuma nao desenha nada — nem um bloco vazio ocupando
  // altura no topo da tela.
  const ovosNaEquipe = todosOsOvos.filter((o) => o.naEquipe)
  const colunas = reservas.length + ovosNaEquipe.length
  if (colunas === 0) return null

  function aoDescer(e: React.PointerEvent<HTMLButtonElement>, indiceNaEquipe: number) {
    // So o botao principal arrasta; o direito e do menu de contexto do browser.
    if (e.button !== 0) return
    const cards = trilhoRef.current?.querySelectorAll<HTMLElement>('[data-reserva]')
    const eixo = compacto ? 'top' : 'left'
    passoDoCard.current = cards && cards.length > 1
      ? cards[1].getBoundingClientRect()[eixo] - cards[0].getBoundingClientRect()[eixo]
      : e.currentTarget.getBoundingClientRect()[compacto ? 'height' : 'width']
    // Captura opcional: ela so mantem os eventos chegando quando o ponteiro sai
    // do card no meio do gesto. Chamada sem guarda, ela DERRUBA o clique inteiro
    // onde a API nao existe (jsdom, e navegador antigo sem Pointer Events) — e
    // o clique e o caminho pro menu, que e a funcao principal do card.
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setArrasto({ indice: indiceNaEquipe, inicio: compacto ? e.clientY : e.clientX, deslocamento: 0, passou: false })
  }

  function aoMover(e: React.PointerEvent<HTMLButtonElement>) {
    if (!arrasto) return
    const deslocamento = (compacto ? e.clientY : e.clientX) - arrasto.inicio
    setArrasto((a) => (a ? {
      ...a,
      deslocamento,
      passou: a.passou || Math.abs(deslocamento) >= FOLGA_DE_ARRASTO,
    } : a))
  }

  function aoSubir(e: React.PointerEvent<HTMLButtonElement>, poke: PokeInstance) {
    if (!arrasto) return
    const { indice, deslocamento, passou } = arrasto
    setArrasto(null)
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId)
    }

    // Nao passou da folga = foi clique, nao arrasto.
    if (!passou) {
      setMenuAberto((atual) => (atual === poke.uid ? null : poke.uid))
      return
    }

    const destino = indice + deslocamentoEmPosicoes(deslocamento)
    // `clamp` no intervalo das RESERVAS: 1 (logo atras do campo) ate o fim.
    // Arrastar para a esquerda além do início NÃO promove para campo — isso é o
    // "Colocar em campo" do menu, que faz o preload da arte e mexe no
    // worldStore. A RPC recusa qualquer ordem que mude o slot 0.
    const alvo = Math.max(1, Math.min(team.length - 1, destino))
    if (alvo !== indice) controller.reorderTeam(indice, alvo)
  }

  return (
    // Wrapper sem clique: a camada da HUD inteira e `pointer-events-none` (ver
    // JogoCarregado.tsx) e cada filho reativa so a propria area. Um wrapper
    // clicavel de largura total bloquearia o toque no canvas na faixa toda.
    <div ref={trilhoRef} className={cn('journey-reserves pointer-events-none relative z-[59] min-w-0', emPe ? 'min-w-0 flex-1' : compacto ? 'w-[46px] shrink-0' : 'w-full')}>
      {/* Mobile preserva a borda esquerda; PC aproveita a largura disponível. */}
      <div className={cn('journey-reserves-row pointer-events-auto grid', emPe ? 'celular-reservas' : 'vidro gap-[2px]')}
        role="group" aria-label="Companheiros da equipe"
        data-orientation={compacto ? 'vertical' : 'horizontal'}
        style={emPe ? undefined : { gridTemplateColumns: compacto ? '44px' : `repeat(${colunas}, minmax(44px, 1fr))`, maxWidth: compacto ? '44px' : `min(${colunas * 3.4}em, 30vw)` }}>
        {reservas.map(({ poke, indice: indiceNaEquipe }) => {
          const especie = SPECIES[poke.speciesId]
          if (!especie) return null
          const arrastando = arrasto?.indice === indiceNaEquipe && arrasto.passou
          const hpPct = Math.max(0, Math.min(100, (poke.hp / poke.stats.hp) * 100))
          const desmaiado = poke.hp <= 0
          // A RESERVA DESMAIADA MOSTRA A CARA DE KO (PH-137).
          //
          // Antes o trilho de reservas usava so `faceIconUrl` — a face neutra,
          // sempre. Uma reserva desmaiada aparecia sorrindo, e ela e exatamente
          // o POKE sobre o qual o jogador precisa decidir (curar ou nao trocar
          // pra ele).
          //
          // SO desmaiado, de proposito: seis caras de dor empilhadas no trilho
          // viram poluicao, e HP baixo/status ja aparecem na barra e no selo
          // ao lado. KO e o unico estado que muda o que se pode FAZER com o
          // POKE. Passar o estado completo aqui e uma linha, se a decisao mudar.
          //
          // A cara vem de `escolherFace`, e nao de um `'dizzy'` escrito aqui:
          // "KO tem essa cara" e decisao de faceEmotions.ts e precisa de um dono
          // so — senao mudar a face de KO lá deixa o trilho de reservas atras.
          const faceDeKo = escolherFace({
            hpFrac: 0, fainted: true, status: null, statusVolatil: null, emCombate: false, festejando: false,
          })
          const url = (desmaiado ? faceEmocaoUrl(especie.id, poke.isShiny, faceDeKo) : null)
            ?? faceIconUrl(especie.id, poke.isShiny)

          return (
            <div key={poke.uid} className="min-w-0">
              <button
                type="button"
                data-reserva
                aria-label={`Reserva ${indiceNaEquipe + 1}: ${especie.name} nível ${poke.level}`}
                aria-expanded={menuAberto === poke.uid}
                // `touch-action: none` e o que permite arrastar no toque: sem
                // isto o navegador pode tratar o gesto como rolagem e nunca
                // entrega os `pointermove`.
                style={{
                  touchAction: 'none',
                  transform: arrastando ? `translate${compacto ? 'Y' : 'X'}(${arrasto.deslocamento}px)` : undefined,
                }}
                className={cn(
                  'journey-reserve relative flex min-h-[44px] w-full min-w-[44px] cursor-pointer select-none flex-col items-center justify-center gap-[.15em] rounded-[.5em] border p-[.2em]',
                  'transition-colors',
                  arrastando ? 'z-10 border-primary opacity-90 shadow-lg' : 'border-n800 hover:border-n600',
                  menuAberto === poke.uid && 'border-primary',
                  desmaiado && 'grayscale',
                )}
                onPointerDown={(e) => aoDescer(e, indiceNaEquipe)}
                onPointerMove={aoMover}
                onPointerUp={(e) => aoSubir(e, poke)}
                onPointerCancel={() => setArrasto(null)}
                onClick={(e) => {
                  // Ponteiro é tratado no pointerup; clique nativo de teclado tem detail=0.
                  if (e.detail === 0) setMenuAberto((atual) => (atual === poke.uid ? null : poke.uid))
                }}
                // Hover so com mouse. Em aparelho de toque o resumo vai no
                // menu — `pointerenter` dispara no toque tambem e deixaria a
                // bolha presa na tela depois do dedo sair.
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSobre(poke.uid) }}
                onPointerLeave={() => setSobre(null)}
                onKeyDown={(e) => {
                  // Setas movem sem arrastar: e o caminho de teclado pra
                  // reordenar, que ponteiro nenhum cobre.
                  if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && indiceNaEquipe > 1) {
                    e.preventDefault()
                    controller.reorderTeam(indiceNaEquipe, indiceNaEquipe - 1)
                  }
                  if ((e.key === 'ArrowRight' || e.key === 'ArrowDown') && indiceNaEquipe < team.length - 1) {
                    e.preventDefault()
                    controller.reorderTeam(indiceNaEquipe, indiceNaEquipe + 1)
                  }
                }}
              >
                <span
                  aria-hidden
                  className={emPe ? 'hidden' : 'absolute left-[.2em] top-[.1em] text-[.62em] text-n500'}
                >
                  {indiceNaEquipe + 1}
                </span>

                <span className="relative inline-block shrink-0" style={{ width: celular ? `min(${tamanho}em, 32px)` : `${tamanho}em`, height: celular ? `min(${tamanho}em, 32px)` : `${tamanho}em` }}>
                  {url ? (
                    <span {...molduraDaRaridade(poke)} className="moldura-raridade block h-full w-full rounded-[.4em]">
                      <img src={url} alt="" className="object-contain" />
                    </span>
                  ) : (
                    <span
                      {...molduraDaRaridade(poke, especie.color)}
                      className="moldura-raridade block h-full w-full rounded-[.4em]"
                    />
                  )}
                  {poke.isShiny && (
                    <span className="absolute -top-[.3em] -left-[.3em] text-[.6em] leading-none" aria-hidden>✨</span>
                  )}
                </span>

                <span className="flex w-full min-w-0 flex-col items-center leading-tight">
                  {/* Retratos compactos como no protótipo; nome e nível ficam
                      acessíveis no botão e no resumo, sem engrossar a faixa. */}
                  <span className="sr-only">
                    <span className="w-full min-w-0 truncate font-medium">{especie.name}</span>
                    <span className="shrink-0 text-n400">Nv {poke.level}</span>
                  </span>
                  {desmaiado && <span data-ko className="absolute right-0 top-0 rounded-[.25em] bg-bad px-[.25em] text-[.55em] font-bold text-white">KO</span>}
                  {/* Barra de HP fina: e o dado que decide se vale trocar, e
                      ler "45/120" em 0.6em no celular nao funciona. */}
                  <span className="mt-[.15em] block h-[.22em] w-[2.6em] max-w-full overflow-hidden rounded-full bg-n800">
                    <span
                      className={cn('block h-full rounded-full', hpPct <= 25 ? 'bg-hp-low' : 'bg-hp')}
                      style={{ width: `${hpPct}%` }}
                    />
                  </span>
                </span>
              </button>

              {/* Resumo de hover. Painel proprio em vez de `Explicacao`: aquele
                  componente tambem abre no TOQUE, e o toque aqui ja e o menu —
                  os dois no mesmo gatilho brigariam. */}
              {sobre === poke.uid && !arrasto && !coarse && (
                <div className={cn('absolute z-20 w-max rounded-[.5em] border border-menu-line bg-menu-paper px-[.6em] py-[.4em] text-[.7em] shadow-xl', LUGAR_DO_MENU[emPe ? 'acima' : compacto ? 'ao-lado' : 'abaixo'])}>
                  <PokeTooltipContent poke={poke} species={especie} />
                </div>
              )}

              {menuAberto === poke.uid && (
                <div data-appearance="journey" className={cn('absolute z-30 w-max rounded-[.5em] border border-menu-line bg-menu-paper p-[.3em] shadow-xl', LUGAR_DO_MENU[emPe ? 'acima' : compacto ? 'ao-lado' : 'abaixo'])}>
                  {/* No toque nao houve hover nenhum, entao o resumo tem que
                      estar AQUI — senao o dado que decide a troca so existe
                      pra quem usa mouse. */}
                  {coarse && (
                    <div className="mb-[.3em] border-b border-n800 px-[.3em] pb-[.3em] text-[.7em]">
                      <PokeTooltipContent poke={poke} species={especie} />
                    </div>
                  )}
                  <button
                    type="button"
                    className="flex w-full items-center gap-[.4em] rounded-[.35em] px-[.5em] py-[.3em] text-left text-[.78em] hover:bg-n800"
                    onClick={() => { setMenuAberto(null); showProfile(poke, especie, undefined, team) }}
                  >
                    <IdentificationCard /> Perfil
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-[.4em] rounded-[.35em] px-[.5em] py-[.3em] text-left text-[.78em] hover:bg-n800"
                    onClick={() => { setMenuAberto(null); controller.setActiveTeamIndex(indiceNaEquipe) }}
                  >
                    <ArrowFatUp /> Colocar em campo
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-[.4em] rounded-[.35em] px-[.5em] py-[.3em] text-left text-[.78em] text-bad hover:bg-n800"
                    onClick={() => { setMenuAberto(null); controller.removeFromTeam(poke.uid) }}
                  >
                    <UserMinus /> Retirar da equipe
                  </button>
                </div>
              )}
            </div>
          )
        })}
        {ovosNaEquipe.map((ovo) => <OvoNoTrilho key={ovo.id} ovo={ovo} compacto={celular} tamanho={tamanho} />)}
      </div>
    </div>
  )
}

/**
 * Ovo na equipe, no trilho (21/10/2026). Barra = abates ja feitos pra chocar;
 * pronto, o ovo balanca. Tocar abre a Equipe, onde fica o botao Chocar.
 */
function OvoNoTrilho({ ovo, compacto, tamanho }: { ovo: Ovo; compacto: boolean; tamanho: number }) {
  const especie = SPECIES[ovo.speciesId]
  const total = ABATES_PARA_CHOCAR[ovo.raridade]
  const pronto = ovo.abatesRestantes <= 0
  const pct = Math.max(0, Math.min(100, ((total - ovo.abatesRestantes) / total) * 100))
  const lado = compacto ? `min(${tamanho}em, 32px)` : `${tamanho}em`
  const rotulo = `Ovo de ${especie?.name ?? ovo.speciesId}: ${pronto ? 'pronto para chocar' : `faltam ${ovo.abatesRestantes} vitórias`}`
  return (
    <div className="min-w-0">
      <button type="button" aria-label={rotulo}
        onClick={() => useUiStore.getState().openScreen('equipe')}
        className={cn(
          'journey-reserve relative flex min-h-[44px] w-full min-w-[44px] cursor-pointer select-none flex-col items-center justify-center gap-[.15em] rounded-[.5em] border p-[.2em]',
          pronto ? 'ovo-pronto border-gold' : 'border-n800 hover:border-n600',
        )}>
        <span data-raridade={ovo.raridade} className="moldura-raridade grid shrink-0 place-items-center rounded-[.4em]"
          style={{ width: lado, height: lado, '--mr-dentro': 'var(--journey-wash)' } as CSSProperties}>
          <OvoArte raridade={ovo.raridade} shiny={ovo.shiny} tamanho={tamanho * 0.8} />
        </span>
        {pronto && <span className="absolute right-0 top-0 rounded-[.25em] bg-gold px-[.25em] text-[.55em] font-bold text-[#1a1206]">!</span>}
        <span className="mt-[.15em] block h-[.22em] w-[2.6em] max-w-full overflow-hidden rounded-full bg-n800">
          <span className="block h-full rounded-full" style={{ width: `${pct}%`, ...fundoDaCor(RARITIES[ovo.raridade].color) }} />
        </span>
      </button>
    </div>
  )
}
