// A parte pesada da demo: o jogo DE VERDADE (canvas, motor, HUD, Loja, Bot) com
// o roteiro do Prof. Carvalho por cima. Chunk proprio, baixado enquanto o
// visitante conversa no laboratorio.
//
// Nao reaproveita `JogoCarregado`/`HudLayer` inteiros: eles trazem chat,
// conquistas, bau offline e sincronizacao, que falam com o servidor.
import { useCallback, useEffect, useRef, useState } from 'react'
import { SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react'
import { GameCanvas } from '@/components/GameCanvas'
import { CamadaVfx } from '@/components/CamadaVfx'
import { RecompensasDeCampo, ToastStack } from '@/components/toasts/ToastStack'
import { CamadaDeCelebracao } from '@/components/modals/CamadaDeCelebracao'
import { ConfirmDialog } from '@/components/modals/ConfirmDialog'
import { CutsceneDeEntrada } from '@/components/modals/CutsceneDeEntrada'
import { PokeProfileModal } from '@/components/modals/PokeProfileModal'
import { AutoWindow } from '@/components/auto/AutoFloatingPanel'
import { HudEmPe } from '@/components/celular/HudEmPe'
import { ActionDock } from '@/components/hud/ActionDock'
import { ReservasRail } from '@/components/hud/ReservasRail'
import { StatusRail } from '@/components/hud/StatusRail'
import { ScreenOverlay } from '@/features/screens/ScreenOverlay'
import { useViewportTracking } from '@/features/game/hooks/useViewportTracking'
import { useMedirAltura } from '@/hooks/useMedirAltura'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { useDeviceMode, useUiStore } from '@/stores/uiStore'
import { useIdioma } from '@/features/auth/idioma'
import { alternarMusica, useMusicaLigada } from '@/features/auth/musicaDaEntrada'
import { cn } from '@/lib/utils'
import { CaixaDeFala } from './CaixaDeFala'
import { CadastroDaDemo } from './CadastroDaDemo'
import { Holofote } from './Holofote'
import { FestaDaCaptura, PainelDeMetas, PainelDoKit } from './Paineis'
import { PASSOS_DA_DEMO, ROTEIRO, TOTAL_DE_PASSOS } from './roteiro'
import { TEXTOS_DA_DEMO } from './textos'
import { useDemoStore } from './demoStore'
import { bateuNoTeto, medirAlvo, nomesDaCena, useDiretor, type Cena } from './useDiretor'
import { prepararJogo } from './jogoLocal'

function HudDaDemo() {
  return useDeviceMode().mode === 'compacto' ? <HudEmPe /> : <HudLargaDaDemo />
}

function HudLargaDaDemo() {
  const { mode } = useDeviceMode()
  const trilho = useRef<HTMLDivElement>(null)
  const reservas = useRef<HTMLDivElement>(null)
  const rodape = useRef<HTMLDivElement>(null)
  useMedirAltura(trilho, useUiStore((s) => s.setTrilhoHeight))
  useMedirAltura(reservas, useUiStore((s) => s.setReservasHeight))
  useMedirAltura(rodape, useUiStore((s) => s.setFooterHeight))
  return (
    <>
      <div className="absolute inset-x-0 top-0 flex flex-col items-start">
        <div className="journey-party flex w-full flex-col gap-0" style={{
          '--journey-side-clearance': mode === 'amplo' ? '0px' : '52px', '--journey-details-offset': '48px',
        } as React.CSSProperties}>
          <div ref={trilho} className="relative"><StatusRail /></div>
          <div className={cn('journey-companions flex min-w-0 items-start', mode !== 'amplo' ? 'flex-row pr-[120px]' : 'flex-col pr-[60px]')}>
            <div ref={reservas} className={mode === 'amplo' ? 'w-full' : 'shrink-0'}><ReservasRail /></div>
          </div>
        </div>
      </div>
      <div ref={rodape} className="absolute inset-x-[.5em] bottom-[.5em] z-20 flex flex-col items-center">
        <div className={cn('flex w-full flex-col items-stretch', mode === 'deitado' ? 'max-w-[38em]' : 'max-w-[40em]')}>
          <ActionDock />
        </div>
      </div>
      <AutoWindow />
    </>
  )
}

/** Em tela estreita o menu cobre tudo: balao e mao so ficam se a tarefa for ali dentro. */
function useDicaCoberta(cena: Cena) {
  const ficha = usePokeProfileStore((s) => s.open != null)
  const janela = useUiStore((s) => s.currentScreen != null || s.autoOpen) || ficha
  const estreito = useDeviceMode().mode !== 'amplo'
  return { janela, estreito, some: janela && estreito && (ficha || !cena.naJanela) }
}
const SEM_ALVOS: string[] = []

/** O que fazer agora: uma frase, o andamento e as duas saidas (som e conta). */
function CartaoDaTarefa({ cena, aoSalvar }: { cena: Cena; aoSalvar: () => void }) {
  const t = TEXTOS_DA_DEMO[useIdioma()]
  const passo = useDemoStore((s) => s.passo)
  const falando = useDemoStore((s) => s.falando)
  const trilho = useUiStore((s) => s.trilhoHeight)
  const { janela, estreito, some } = useDicaCoberta(cena)
  const rodape = useUiStore((s) => s.footerHeight)
  const som = useMusicaLigada()
  const n = Math.min(PASSOS_DA_DEMO.indexOf(passo) + 1, TOTAL_DE_PASSOS)
  const caidoNoLivre = passo === 'livre' && cena.caido
  const toque = useUiStore((s) => s.coarsePointer)
  const texto = cena.fora
    ? t.voltarParaHunt
    : passo === 'andar' && toque ? t.andarNoToque
      : caidoNoLivre ? t.tarefas[cena.emHunt ? 'voltar' : 'enfermeira'] : t.tarefas[passo]
  if (some) return null
  return (
    <aside className="demo-tarefa"
      // Com a Loja ou o mapa aberto o cartao sai de cima da janela: na tela larga
      // vai para a doca; no celular a janela ocupa o pe da tela (o botao de compra
      // mora la), entao ele encolhe a uma linha sobre o trilho do alto.
      data-compacto={(janela && estreito) || undefined}
      style={janela
        ? estreito ? { top: 'calc(var(--sa-top, 0px) + 6px)' } : { bottom: Math.round(rodape * 0.2) + 8 }
        : { top: `calc(${trilho}px + var(--sa-top, 0px) + 10px)` }}
      data-keep-open data-sem-traducao>
      <div className="demo-tarefa-topo">
        <span className="demo-tarefa-passo">{t.passo(n, TOTAL_DE_PASSOS)}</span>
        <span className="demo-tarefa-barra" aria-hidden="true"><i style={{ width: `${(n / TOTAL_DE_PASSOS) * 100}%` }} /></span>
        <button type="button" data-musica className="demo-icone" aria-pressed={som} aria-label={som ? t.somLigado : t.somDesligado} onClick={alternarMusica}>
          {som ? <SpeakerHigh weight="fill" aria-hidden /> : <SpeakerSlash weight="fill" aria-hidden />}
        </button>
        {PASSOS_DA_DEMO.indexOf(passo) >= PASSOS_DA_DEMO.indexOf('cacar')
          ? <button type="button" className="demo-link" onClick={aoSalvar}>{t.salvar}</button>
          : <a className="demo-link" href="/login">{t.jaTenhoConta}</a>}
      </div>
      {!falando && texto && (
        <p key={texto} className="demo-tarefa-texto" role="status">
          {texto}
          {passo === 'cacar' && !cena.fora && <b className="demo-tarefa-bolas">{t.contadorDeBolas(cena.bolas)}</b>}
        </p>
      )}
    </aside>
  )
}

export function JogoDaDemo() {
  // No inicializador, e nao num efeito: o canvas monta o Hospital com o time que
  // encontrar no primeiro render.
  useState(prepararJogo)
  useViewportTracking()
  const t = TEXTOS_DA_DEMO[useIdioma()]
  const hudScale = useUiStore((s) => s.hudScale)
  const coarse = useUiStore((s) => s.coarsePointer)
  const { cena, festa, fecharFesta } = useDiretor(t.professor)
  const dicaCoberta = useDicaCoberta(cena).some
  const { passo, falando, confirmado, inicial, calar, confirmar } = useDemoStore()
  const [cadastroAberto, setCadastroAberto] = useState(false)

  // Passo sem fala comeca direto na tarefa.
  const falas = t.falas[passo]?.(nomesDaCena(inicial)) ?? []
  const semFala = falas.length === 0
  useEffect(() => { if (falando && semFala) calar() }, [falando, semFala, calar, passo])

  // Falas do rival e do desmaio tremem a tela junto com o susto.
  const [tremendo, setTremendo] = useState(false)
  useEffect(() => {
    if (passo !== 'rival' || falando) return
    setTremendo(true)
    const id = window.setTimeout(() => setTremendo(false), 700)
    return () => window.clearTimeout(id)
  }, [passo, falando])

  // Jogo livre: ao bater no teto do que a conta recebe, a janela volta uma vez.
  useEffect(() => {
    if (passo !== 'livre') return
    const id = window.setInterval(() => {
      if (!bateuNoTeto()) return
      window.clearInterval(id)
      setCadastroAberto(true)
    }, 2000)
    return () => window.clearInterval(id)
  }, [passo])

  const painel = !falando && !confirmado ? ROTEIRO[passo].painel : undefined
  const adiar = useCallback(() => {
    setCadastroAberto(false)
    if (useDemoStore.getState().passo === 'cadastro') confirmar()
  }, [confirmar])

  return (
    <div
      className="hud-root relative h-svh w-svw overflow-hidden bg-background text-foreground"
      data-toque={coarse ? '1' : undefined}
      data-tremendo={tremendo || undefined}
      style={{ '--hud-scale': hudScale } as React.CSSProperties}
    >
      <GameCanvas />
      <div className="pointer-events-none absolute inset-0">
        <CutsceneDeEntrada />
        <RecompensasDeCampo />
        <div id="camada-hud" className="hud-safe"><HudDaDemo /></div>
        <CamadaVfx />
        <ScreenOverlay />
      </div>
      <ToastStack />
      <PokeProfileModal />
      <ConfirmDialog />
      <CamadaDeCelebracao />

      <CartaoDaTarefa cena={cena} aoSalvar={() => setCadastroAberto(true)} />
      <Holofote alvos={dicaCoberta ? SEM_ALVOS : cena.alvos} medir={medirAlvo} />
      {festa
        ? <FestaDaCaptura especie={festa} aoFechar={fecharFesta} />
        : falando && !semFala && !cadastroAberto && <CaixaDeFala key={passo} falas={falas} aoTerminar={calar} />}
      {painel === 'kit' && <PainelDoKit aoPegar={confirmar} />}
      {painel === 'metas' && <PainelDeMetas inicial={inicial ?? 'charmander'} aoContinuar={confirmar} />}
      {(painel === 'cadastro' || cadastroAberto) && <CadastroDaDemo aoAdiar={adiar} />}
    </div>
  )
}
