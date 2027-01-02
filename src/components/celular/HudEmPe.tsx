// A HUD do celular em pé (25/12/2026): "campo vivo, telas cheias".
//
// Em cima, uma barra com o POKE, a carteira e o treinador; embaixo, reservas,
// golpes e cinco abas. O resto da tela é a batalha. Não há coluna lateral: o que
// morava nelas foi para a aba Mais, e cada menu abre numa tela inteira.
// Usada pelo jogo (HudLayer) e pela demo; o celular deitado segue na HUD larga.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChatCircleDots, FirstAid, Flag } from '@phosphor-icons/react'
import { PlacarDoDuelo } from '@/features/arena/PlacarDoDuelo'
import { AutoWindow } from '@/components/auto/AutoFloatingPanel'
import { EquipmentArt, type ArtKind } from '@/components/game/JourneyArtwork'
import { NotificationBadge } from '@/components/game/NotificationBadge'
import { AbilityHud } from '@/components/hud/AbilityHud'
import { BotaoAuto } from '@/components/hud/ActionDock'
import { BotaoUltimaHunt } from '@/components/hud/BotaoUltimaHunt'
import { ReservasRail } from '@/components/hud/ReservasRail'
import { StatusEffectsBar } from '@/components/hud/StatusEffectsBar'
import { ContextoDaHunt, StatusRail } from '@/components/hud/StatusRail'
import { useHospital } from '@/components/hud/useHospital'
import { TextoComRealce } from '@/components/shared/TextoComRealce'
import { COR_POR_TIPO } from '@/components/toasts/ChatMobile'
import { useAbrirMissoes } from '@/features/missoes/useAbrirMissoes'
import { FaixaDoPasso } from '@/features/primeirosPassos/FaixaDoPasso'
import { useDestaqueDoPasso } from '@/features/primeirosPassos/useDestaqueDoPasso'
import { ANCORA, useAncoraDeVfx } from '@/hooks/useAncoraDeVfx'
import { useGestaoAberta } from '@/hooks/useGestaoAberta'
import { useMedirAltura } from '@/hooks/useMedirAltura'
import { demoAtiva } from '@/lib/modoDemo'
import { cn } from '@/lib/utils'
import { fecharCamadas } from '@/stores/fecharCamadas'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { irAoRecadoNovo, useRecadosStore } from '@/stores/recadosStore'
import { useToastStore } from '@/stores/toastStore'
import { ultimaLinhaDeTodasAsAbas } from '@/stores/toastStoreVanilla'
import { useUiStore, type ScreenName } from '@/stores/uiStore'
import { ChatEmTela } from './ChatEmTela'
import { MaisEmPe, usePendenciasDoMais } from './MaisEmPe'

export function HudEmPe() {
  const painelAberto = useGestaoAberta()
  const topo = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLDivElement>(null)
  const demo = demoAtiva()
  useMedirAltura(topo, useUiStore((s) => s.setTrilhoHeight))
  useMedirAltura(base, useUiStore((s) => s.setFooterHeight))
  // As reservas moram no rodapé, já medido acima: nada a poupar no topo.
  useEffect(() => useUiStore.getState().setReservasHeight(0), [])
  // Só esta casca desenha o chat em tela e as folhas do Mais: girar o aparelho com
  // um deles aberto deixaria a tela larga achando que há menu por cima.
  useEffect(() => () => { useUiStore.setState({ chatEmTela: false, folhaDoMais: null }) }, [])

  return (
    <>
      <div className="celular-topo">
        <div ref={topo}><StatusRail /></div>
        {!painelAberto && (
          <div className="celular-contexto">
            <ContextoDaHunt />
            {!demo && <BotaoMissoes />}
          </div>
        )}
        <div className="celular-placar"><PlacarDoDuelo /></div>
      </div>

      <div ref={base} className="celular-base">
        {!painelAberto && (
          <>
            {/* Altura zero: efeito ou aviso que entra e sai não empurra a câmera. */}
            <div className="celular-flutua">
              {!demo && <UltimoAviso />}
              <StatusEffectsBar />
            </div>
            {!demo && <FaixaDoPasso />}
            <VoltarAHunt />
            <div className="celular-equipe">
              <ReservasRail emPe />
              {!demo && (
                <BotaoChat />
              )}
              <BotaoHospital />
            </div>
            <div className="celular-golpes">
              <AbilityHud emPe />
              <BotaoAuto emPe />
            </div>
          </>
        )}
        <Abas />
      </div>

      <MaisEmPe />
      <ChatEmTela />
      <AutoWindow />
    </>
  )
}

function BotaoDeCampo({ rotulo, alvo, ativo, onClick, children }: {
  rotulo: string; alvo?: string; ativo?: boolean; onClick: () => void; children: ReactNode
}) {
  return (
    <button type="button" data-keep-open data-alvo={alvo} aria-label={rotulo} aria-pressed={ativo} onClick={onClick} className="celular-botao">
      {children}
    </button>
  )
}

function BotaoMissoes() {
  const { abertas, total, abrir } = useAbrirMissoes()
  return (
    <BotaoDeCampo rotulo="Missões" ativo={abertas} onClick={abrir}>
      <Flag weight="fill" aria-hidden />
      <NotificationBadge count={total} titulo={`${total} prêmio(s) para coletar em Missões`} />
    </BotaoDeCampo>
  )
}

function BotaoChat() {
  const recadoNovo = useRecadosStore((s) => s.novos)
  return (
    <BotaoDeCampo rotulo="Abrir chat" onClick={() => { irAoRecadoNovo(); useUiStore.getState().setChatEmTela(true) }}>
      <ChatCircleDots weight="fill" aria-hidden />
      <NotificationBadge ponto count={recadoNovo ? 1 : 0} titulo="Recado novo" />
    </BotaoDeCampo>
  )
}

/** Some fora da hunt: ali o jogador já está no Hospital. */
function BotaoHospital() {
  const { emHunt, viagemMarcada, irAoHospital } = useHospital()
  if (!emHunt) return null
  return (
    <BotaoDeCampo rotulo="Hospital" alvo="doca-hospital" ativo={viagemMarcada} onClick={irAoHospital}>
      <FirstAid weight="fill" aria-hidden />
    </BotaoDeCampo>
  )
}

function VoltarAHunt() {
  const { emHunt } = useHospital()
  return emHunt ? null : <BotaoUltimaHunt />
}

const TEMPO_DO_AVISO_MS = 4000

/**
 * A última linha do log, por alguns segundos. Com o chat fechado ela é o único
 * retorno de captura, item e moedas no celular (os toasts só mostram erro).
 */
function UltimoAviso() {
  const ultima = ultimaLinhaDeTodasAsAbas(useToastStore((s) => s.chatLines))
  // A linha que já existia ao montar não é novidade: voltar de um menu não a repete.
  const [visto, setVisto] = useState(ultima?.id)
  const id = ultima?.id
  useEffect(() => {
    if (id === undefined) return
    const t = window.setTimeout(() => setVisto(id), TEMPO_DO_AVISO_MS)
    return () => window.clearTimeout(t)
  }, [id])
  if (!ultima || visto === ultima.id) return null
  return (
    <p key={ultima.id} className="celular-aviso" style={{ color: COR_POR_TIPO[ultima.type] ?? COR_POR_TIPO.info }}>
      <TextoComRealce texto={ultima.message} realce={ultima.realce} />
    </p>
  )
}

/** Fecha o que estiver por cima e abre `tela`; tocar na aba já aberta volta ao campo. */
function irParaAba(tela: ScreenName | 'mais') {
  const ui = useUiStore.getState()
  const porCima = usePokeProfileStore.getState().open != null || ui.perfilOpen || ui.perfilPublicoAlvo != null || ui.autoOpen
  const aberta = tela === 'mais' ? ui.moreOpen : ui.currentScreen === tela
  fecharCamadas()
  if (aberta && !porCima) return
  if (tela === 'mais') useUiStore.getState().setMoreOpen(true)
  else useUiStore.getState().openScreen(tela)
}

function Abas() {
  const nav = useRef<HTMLElement>(null)
  const tela = useUiStore((s) => s.currentScreen)
  const mais = useUiStore((s) => s.moreOpen)
  const equipe = useDestaqueDoPasso('equipe')
  const hunt = useDestaqueDoPasso('hunts')
  const contratos = useDestaqueDoPasso('tasks')
  const especialidades = useDestaqueDoPasso('especialidades')
  const demo = demoAtiva()
  useMedirAltura(nav, useUiStore((s) => s.setNavHeight))
  return (
    <nav ref={nav} data-keep-open className="celular-abas">
      <Aba tela="equipe" rotulo="Equipe" arte="team" ativa={tela === 'equipe'} destaque={equipe} />
      <Aba tela="mochila" rotulo="Mochila" arte="bag" ativa={tela === 'mochila'} />
      <Aba tela="hunts" rotulo="Hunt" arte="map" ativa={tela === 'hunts'} destaque={hunt} />
      <Aba tela="loja" rotulo="Loja" arte="shop" ativa={tela === 'loja'} />
      {!demo && (
        <Aba tela="mais" rotulo="Mais" arte="more" ativa={mais || (tela != null && !TELAS_COM_ABA.has(tela))}
          classe={contratos.classe || especialidades.classe}>
          <SeloDoMais />
        </Aba>
      )}
    </nav>
  )
}

const TELAS_COM_ABA: ReadonlySet<ScreenName> = new Set<ScreenName>(['equipe', 'mochila', 'hunts', 'loja'])

function SeloDoMais() {
  const total = usePendenciasDoMais().total
  return <NotificationBadge count={total} titulo={`${total} pendência(s) em Mais`} />
}

function Aba({ tela, rotulo, arte, ativa, destaque, classe, children }: {
  tela: ScreenName | 'mais'; rotulo: string; arte: ArtKind; ativa: boolean
  destaque?: { classe: string; aoTocar: () => void }; classe?: string; children?: ReactNode
}) {
  const ref = useRef<HTMLButtonElement>(null)
  // A Mochila é o destino dos itens que caem no chão (render/itemNoChao.ts).
  useAncoraDeVfx(tela === 'mochila' ? ANCORA.mochila : null, ref)
  return (
    <button
      ref={ref}
      type="button"
      data-alvo={`doca-${tela}`}
      data-journey-hunt={tela === 'hunts' ? '' : undefined}
      aria-label={rotulo}
      aria-pressed={ativa}
      onClick={() => { destaque?.aoTocar(); irParaAba(tela) }}
      className={cn('celular-aba', destaque?.classe, classe)}
    >
      <EquipmentArt kind={arte} />
      <span>{rotulo}</span>
      {children}
    </button>
  )
}
