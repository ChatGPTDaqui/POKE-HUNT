import { useDicasStore } from '@/stores/dicasStore'
import { useEffect } from 'react'
import { AvisoDoChefe } from '@/components/modals/AvisoDoChefe'
import { CamadaDeCena } from '@/features/cenas/CamadaDeCena'
import { GameCanvas } from '@/components/GameCanvas'
import { RecompensasDeCampo, ToastStack } from '@/components/toasts/ToastStack'
import { CamadaVfx } from '@/components/CamadaVfx'
import { PokeProfileModal } from '@/components/modals/PokeProfileModal'
import { ConfirmDialog } from '@/components/modals/ConfirmDialog'
import { CamadaDeCelebracao } from '@/components/modals/CamadaDeCelebracao'
import { DefeatModal } from '@/components/modals/DefeatModal'
import { VoltaDoCovil } from '@/components/modals/VoltaDoCovil'
import { LanceCountdownModal, LanceVictoryReturn } from '@/components/modals/LanceModals'
import { ArenaOverlay } from '@/features/arena/ArenaOverlay'
import { ReviveCountdownModal } from '@/components/modals/ReviveCountdownModal'
import { SalaCountdownModal } from '@/components/modals/SalaCountdownModal'
import { CutsceneDeEntrada } from '@/components/modals/CutsceneDeEntrada'
import { SplashDeSala } from '@/components/modals/SplashDeSala'
import { AnuncioDeShiny } from '@/components/modals/AnuncioDeShiny'
import { AnuncioDoChefe } from '@/components/modals/AnuncioDoChefe'
import { ViagemAoHospitalOverlay } from '@/components/modals/ViagemAoHospitalOverlay'
import { OfflineFarmModal } from '@/components/modals/OfflineFarmModal'
import { BauOfflineCentral } from '@/components/modals/BauOfflineCentral'
import { HudLayer } from '../HudLayer'
import { AvisoDeTroca } from '@/features/troca/AvisoDeTroca'
import { ScreenOverlay } from '@/features/screens/ScreenOverlay'
import { HuntAnalyzer } from '@/features/hunt/HuntAnalyzer'
import { StartScreen } from '@/features/start/StartScreen'
import { PerfilTreinador } from '@/features/perfil/PerfilTreinador'
import { PerfilPublico } from '@/features/perfil/PerfilPublico'
import { TutorialModal } from '@/features/tutorial/TutorialModal'
import { BannerDeAvisos } from '@/features/avisos/BannerDeAvisos'
import { PresenteDeAnoNovo } from '@/features/anonovo/PresenteDeAnoNovo'
import { BoasVindasDaDemo } from '@/features/demo/BoasVindasDaDemo'
import { esquecerBoasVindas, veioDaDemo } from '@/features/demo/boasVindas'
import { useTutorialStore } from '@/stores/tutorialStore'
import { useState } from 'react'
import { useUiStore } from '@/stores/uiStore'
import { useHasStarter } from '@/stores/gameStateStore'
import { useOfflineFarmOnBoot } from '../hooks/useOfflineFarmOnBoot'
import { useBackgroundCatchUp } from '../hooks/useBackgroundCatchUp'
import { useSaidaAoEncerrarSessao } from '../hooks/useSaidaAoEncerrarSessao'
import { useSyncOnUnload } from '../hooks/useSyncOnUnload'
import { useViewportTracking } from '../hooks/useViewportTracking'
import { useVoltarFechaPainel } from '../hooks/useVoltarFechaPainel'
import { useCommitOnLevelUp } from '../hooks/useCommitOnLevelUp'
import { useTutorialInicial } from '../hooks/useTutorialInicial'
import { useAvisoDeEstoqueNoChat } from '../hooks/useAvisoDeEstoqueNoChat'
import { useSincronizarAuto } from '../hooks/useSincronizarAuto'
import { usePrimeiraSessao } from '../usePrimeiraSessao'

/** As dicas do chat contam o tempo enquanto o jogo está aberto. */
function DicasAoVivo() {
  const iniciar = useDicasStore((s) => s.iniciar)
  useEffect(() => iniciar(), [iniciar])
  return null
}

export function JogoCarregado() {
  const hasStarter = useHasStarter()
  usePrimeiraSessao()
  const hudScale = useUiStore((s) => s.hudScale)
  const vidroFosco = useUiStore((s) => s.vidroFosco)
  const coarse = useUiStore((s) => s.coarsePointer)
  const tecladoPx = useUiStore((s) => s.tecladoPx)
  const { summary, dismiss } = useOfflineFarmOnBoot()
  // Quem acabou de vir da demo ja aprendeu o que os tutoriais e o banner
  // explicariam: a primeira visita fica so com a saudacao do Prof. Carvalho.
  const [daDemo] = useState(veioDaDemo)
  const [saudando, setSaudando] = useState(daDemo)
  useBackgroundCatchUp()
  useSaidaAoEncerrarSessao()
  useSyncOnUnload()
  useViewportTracking()
  useVoltarFechaPainel()
  useCommitOnLevelUp()
  useTutorialInicial(hasStarter && !daDemo)
  useAvisoDeEstoqueNoChat()
  // PH-490: aqui, e nao dentro do painel de Automações. Ver a nota do hook — com
  // ele preso ao painel, mudar um toggle de outra tela nunca chegava ao
  // servidor.
  useSincronizarAuto()

  return (
    <div
      // `.hud-root` define o font-size fluido do qual TODO tamanho em `em` da
      // interface deriva; `--hud-scale` e a preferencia do jogador (0.8–1.4),
      // que multiplica esse ajuste em vez de substitui-lo.
      className="hud-root relative h-svh w-svw overflow-hidden bg-background text-foreground"
      data-blur={vidroFosco ? 'off' : undefined}
      // Dedo em vez de mouse: o CSS usa isto pra dar 44px de alvo minimo aos
      // primitivos de controle. Ver "alvo de toque" no index.css.
      data-toque={coarse ? '1' : undefined}
      // `--teclado`: a camada da HUD sobe por cima do teclado virtual (ver
      // `.hud-safe` no index.css e a nota em `uiStore#tecladoPx`). Fica na raiz
      // e nao na `.hud-safe` porque o valor tambem serve pra qualquer coisa
      // futura que precise saber que o teclado esta aberto.
      style={{ '--hud-scale': hudScale, '--teclado': `${tecladoPx}px` } as React.CSSProperties}
    >
      <GameCanvas />

      {/* Camada de HUD. Ela FALTAVA: canvas, HUD, menus e StartScreen eram irmaos
          em fluxo normal, entao tudo depois do canvas (que ocupa a tela inteira)
          era empurrado pra baixo e recortado pelo `overflow-hidden` do pai — o
          jogador via so o cenario, sem menu nenhum. O sinal de que a camada
          existia no desenho original: todo componente de HUD ja traz
          `pointer-events-auto`, que so faz sentido dentro de um pai
          `pointer-events-none`.

          `pointer-events-none` no container e obrigatorio: sem ele esta camada
          cobriria o canvas inteiro e o clique na Enfermeira (cura no Hospital)
          pararia de funcionar. Cada filho reativa o clique por conta propria. */}
      <div className="pointer-events-none absolute inset-0">
        {hasStarter && (
          <>
            {/* `.hud-safe` recorta SO a HUD pelas areas inseguras do aparelho
                (notch, home indicator). O canvas fica de fora de proposito: ele
                e irmao desta camada e continua sangrando ate a borda fisica —
                cortar o cenario pra caber no retangulo seguro deixaria duas
                tarjas pretas em vez de imagem. */}
            {/* Cenas de evolucao e de ovo (08/11/2026): ANTES da HUD e sem
                z-index, entao a HUD e os menus pintam por cima e o palco
                ocupa so o campo da cacada. */}
            <CamadaDeCena />
            {/* Cenas de viagem (18/12/2026): mesma camada e mesmo motivo. A
                arte do destino sangra ate as bordas e a HUD fica por cima. */}
            <SalaCountdownModal />
            <CutsceneDeEntrada />
            <ViagemAoHospitalOverlay />
            {/* Antes da HUD e sem z-index: tudo da HUD pinta por cima. */}
            <RecompensasDeCampo />
            <div id="camada-hud" className="hud-safe">
              <HudLayer />
            </div>
            {/* Camada de VFX (PH-190). DEPOIS da HUD na arvore e em `z-25`, pra
                efeito que precisa chegar num elemento do trilho ou da doca nao
                sumir atras dele. Fica ABAIXO de painel/sheet/modal de proposito
                — ver a nota de pilha em `render/camadaVfx.ts`.

                Sem `.hud-safe`: as coordenadas dela tem que casar 1:1 com o
                canvas do jogo, e aquele container recorta pelas areas inseguras
                do aparelho. Recortar aqui deslocaria todo efeito no notch. */}
            <CamadaVfx />
            <ScreenOverlay />
            <ReviveCountdownModal />
            <DefeatModal />
            <VoltaDoCovil />
            <LanceCountdownModal />
            <LanceVictoryReturn />
            <ArenaOverlay />
          </>
        )}

        {/* Escolha do inicial: sobreposicao de tela cheia. Antes entrava no fluxo
            normal e era medida em y=908 — exatamente uma altura de tela abaixo do
            topo, ou seja, fora da area visivel. */}
        {!hasStarter && (
          <div className="pointer-events-auto absolute inset-0 z-40 overflow-y-auto">
            <StartScreen />
          </div>
        )}
      </div>

      <ToastStack />
      <AvisoDeTroca />
      <HuntAnalyzer />
      <PokeProfileModal />
      <PerfilTreinador />
      <PerfilPublico />
      <TutorialModal />
      <ConfirmDialog />
      <CamadaDeCelebracao />
      {/* Avisos da batalha: a camada deles (components/camadaDosAvisos.ts) fica
          abaixo de todo menu, então a ordem aqui não decide nada. */}
      <SplashDeSala />
      <AnuncioDeShiny />
      <AvisoDoChefe />
      <AnuncioDoChefe />
      {summary && <OfflineFarmModal summary={summary} onClose={dismiss} />}
      {hasStarter && <BauOfflineCentral />}
      {/* Avisos e últimas atualizações, uma vez por entrada no jogo. Espera o
          relatório do farm offline fechar (`bloqueado`). */}
      <DicasAoVivo />
      <PresenteDeAnoNovo hasStarter={hasStarter} />
      <BannerDeAvisos hasStarter={hasStarter} bloqueado={summary != null || daDemo} />
      {saudando && hasStarter && <BoasVindasDaDemo aoTerminar={() => {
        esquecerBoasVindas()
        useTutorialStore.getState().marcarOsDaDemoComoVistos()
        setSaudando(false)
      }} />}
    </div>
  )
}
