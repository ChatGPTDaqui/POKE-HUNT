// Onde cada superficie da HUD fica na tela.
//
// A HUD tem DUAS superficies permanentes, e so duas: o trilho de status
// (topo) e a doca de acao (rodape). Tudo o mais e contextual (chip de sala,
// chip de evolucao) ou aberto por toque (sheets, janelas).
//
// Isso substitui o desenho anterior, de cinco ancoras independentes nas bordas
// (`ActivePokeCard` + `RatesCard` na esquerda, `CenterBlock` no centro,
// `TrainerCard` + `SideMenuColumn` na direita, `MainMenu` + `AbilityHud` no
// rodape, `AutoButton` solto e `ChatLog` flutuante). Cada uma se posicionava
// sozinha e negociava com as vizinhas por breakpoint; em 390px elas
// literalmente se cobriam — medido no aparelho, o card do treinador ficava
// por cima do HP do POKE.
//
// A mesma arvore serve os tres regimes (ver `useDeviceMode`). Nao ha layout de
// desktop separado: o amplo e o compacto com mais largura, mais rotulo e mais
// destino visivel na barra. Um layout so pra manter, e o celular deixa de ser
// o caso degradado.
//
// Camadas (z-index):
//   0      canvas do jogo
//   18–22  HUD (trilho, doca, chips)
//   28     avisos da batalha (components/camadaDosAvisos.ts), atras de todo menu
//   30/31  backdrop + painel (sheet no celular, janela no amplo)
//   33     sheets que abrem POR CIMA de um painel (Mais, chat)
//   40     painel Auto (nao passa pelo backdrop, de proposito)
//   45/46  perfil do POKE
//   50/51  relatorio offline
//   59     cabeçalho e equipe permanentes (contexto continua em 20/21)
//   60     confirmacao
//   70     toasts
//
// Cabeçalho/equipe ficam acima dos painéis comuns, sem encobrir confirmações.
// O restante da HUD continua abaixo do backdrop e segue tocavel: ele e visual
// (`pointer-events:none`) e o fechar-ao-tocar-fora e um listener de documento.
// Um backdrop que capturasse o toque faria trocar de tela exigir dois toques.
import { useRef, useState, type CSSProperties } from 'react'
import { PlacarDoDuelo } from '@/features/arena/PlacarDoDuelo'
import { StatusRail, ContextoDaHunt } from '@/components/hud/StatusRail'
import { ReservasRail } from '@/components/hud/ReservasRail'
import { BotaoDeSugestoes } from '@/features/sugestoes/BotaoDeSugestoes'
import { ActionDock, SheetMais } from '@/components/hud/ActionDock'
import { TaxasNoCanto } from '@/components/hud/TaxasNoCanto'
import { ColunaDeAtalhos } from '@/components/hud/ColunaDeAtalhos'
import { ChatLog } from '@/components/toasts/ChatLog'
import { ChatMobile } from '@/components/toasts/ChatMobile'
import { HudEmPe } from '@/components/celular/HudEmPe'
import { AutoWindow } from '@/components/auto/AutoFloatingPanel'
import { useDeviceMode, useUiStore } from '@/stores/uiStore'
import { useMedirAltura } from '@/hooks/useMedirAltura'
import { useGestaoAberta } from '@/hooks/useGestaoAberta'
import { cn } from '@/lib/utils'
import { useCarregarDiario } from '@/features/primeirosPassos/Diario'
import { FaixaDoPasso } from '@/features/primeirosPassos/FaixaDoPasso'
import { useAvisoSemGolpeDeDano } from './useAvisoSemGolpeDeDano'
import { useCarregarConquistas } from './useCarregarConquistas'
import { useCarregarPendencias } from '@/features/missoes/useCarregarPendencias'
import { useCelebrarLiberados } from '@/features/novidades/useCelebrarLiberados'

// Acima disto o chat volta a ser janela flutuante no canto: e a largura em que
// ela cabe ao lado da doca sem encostar nela. Abaixo, ticker de uma linha —
// inclusive em desktop estreito, onde a janela tambem cobria o jogo.
const LARGURA_CHAT_FLUTUANTE = 1200

export function HudLayer() {
  useCarregarDiario()
  useAvisoSemGolpeDeDano()
  // Titulo do treinador no campo (21/10/2026) depende das conquistas carregadas.
  useCarregarConquistas()
  useCelebrarLiberados()
  useCarregarPendencias()
  // Celular em pé tem casca própria; o deitado segue na larga.
  return useDeviceMode().mode === 'compacto' ? <HudEmPe /> : <HudLarga />
}

function HudLarga() {
  const { mode, width } = useDeviceMode()
  const setFooterHeight = useUiStore((s) => s.setFooterHeight)
  const chatFlutuante = mode === 'amplo' && width >= LARGURA_CHAT_FLUTUANTE
  const painelAberto = useGestaoAberta()
  const salaRef = useRef<HTMLDivElement>(null)
  const [salaHeight, setSalaHeight] = useState(0)
  useMedirAltura(salaRef, setSalaHeight)
  const reservasRef = useRef<HTMLDivElement>(null)
  const reservasHeight = useUiStore(s => s.reservasHeight)
  const setReservasHeight = useUiStore(s => s.setReservasHeight)
  useMedirAltura(reservasRef, setReservasHeight)

  // Mede o rodape ao vivo. Os sheets ancoram o proprio `bottom` neste numero
  // pra parar EM CIMA da doca em vez de cobri-la — a doca e o unico caminho de
  // navegacao no celular. `ResizeObserver` porque a altura muda com o regime,
  // com o numero de golpes do POKE e com o `hudScale`.
  const footerRef = useRef<HTMLDivElement>(null)
  useMedirAltura(footerRef, setFooterHeight)

  // Mesma medida, mesmo motivo, pro TOPO (PH-257): a coluna de atalhos do canto
  // direito comeca onde o trilho acaba, e a altura dele muda com o regime, com
  // o nome da especie em campo e com a escala da HUD.
  const trilhoRef = useRef<HTMLDivElement>(null)
  useMedirAltura(trilhoRef, useUiStore((s) => s.setTrilhoHeight))

  return (
    <>
      {/* Topo: trilho + o que for contextual embaixo dele. Uma coluna so, pra
          o chip de sala e o de evolucao empurrarem em vez de sobrepor. */}
      {/* Largura segura inteira, sem teto: Pokémon no canto esquerdo e retrato
          do treinador sempre na extremidade direita, mesmo em ultrawide. */}
      <div className="absolute inset-x-0 top-0 flex flex-col items-start gap-[.4em]">
        {/* PH-197: coluna com `gap-0`. O trilho de reservas cola no cabecalho
            do POKE ativo em vez de flutuar abaixo dele. O espacamento que
            sobrava nao era so estetico: a linha de sala/clima abaixo renderiza
            VAZIA quando a hunt nao tem sala (altura 0) e mesmo assim cobrava os
            dois `gap` em volta — 18px de vao morto entre o cabecalho e as
            reservas, sem nada no meio. Com `gap-0` a linha vazia sai de cena de
            verdade, e a margem propria dela (abaixo) so vale quando ela tem
            conteudo. */}
        <div className="journey-party flex w-full flex-col gap-0" style={{
          '--journey-side-clearance': mode === 'amplo' ? '0px' : '52px',
          '--journey-details-offset': `${mode === 'amplo' ? reservasHeight : salaHeight + 48}px`,
        } as CSSProperties}>
          {/* Medido pra `ColunaDeAtalhos` (PH-257) saber onde o trilho acaba —
              ela comeca logo abaixo do card do treinador. Um `div` so pra
              medida, sem estilo nenhum: `StatusRail` ja e uma coluna com
              largura propria, e envolver com classe mudaria o layout dele.

              A MEDIDA E SO DO TRILHO, e nao do bloco todo (foi o conflito com a
              PH-261, resolvido aqui): as reservas ficam FORA deste `div`. Medir
              os dois juntos empurraria a coluna de atalhos pra baixo da fila de
              reservas, que cresce com o tamanho da equipe — e o pedido era
              "logo abaixo do lvl do treinador", que mora no trilho. */}
          <div ref={trilhoRef} className="relative">
            <StatusRail />
            <div ref={salaRef} className="journey-room-anchor z-20"
              style={{ maxWidth: mode === 'amplo' ? 'calc(100% - min(34em, 60vw))' : 'calc(100% - 112px)' }}>
              <ContextoDaHunt />
            </div>
            {/* Placar é contextual: não desloca o ponto de conexão das reservas. */}
            <div className="absolute top-full right-[60px] z-20 flex justify-center"
              style={{ left: mode === 'amplo' ? 0 : 52,
                paddingTop: mode === 'amplo' ? Math.max(reservasHeight, salaHeight) + 4 : salaHeight + 52 }}>
              <PlacarDoDuelo />
            </div>
          </div>
          {/* Reservas encostam no ativo e compartilham o material da moldura.
              (O botao Objetivos do campo saiu em 18/10/2026: virou aba da
              janela Missoes.)
              A medida dos atalhos continua sendo somente a do status acima. */}
          <div className={cn('journey-companions flex min-w-0 items-start gap-[4px]', mode !== 'amplo' ? 'flex-row pr-[120px]' : 'flex-col pr-[60px]')}>
            <div ref={reservasRef} className={mode === 'amplo' ? 'w-full' : 'shrink-0'}><ReservasRail /></div>
          </div>
          {/* Sugestões: sempre visível, abaixo das reservas. */}
          <div className="flex min-w-0" style={{ paddingLeft: mode === 'amplo' ? 0 : 52 }}>
            <BotaoDeSugestoes />
          </div>
        </div>
      </div>

      {/* Coluna de atalhos: Missões, Calculadora e PvP no canto
          superior direito, logo abaixo do card do treinador. Irma do bloco do
          topo, e nao filha: ela ancora na DIREITA e aquele container e uma
          coluna alinhada a esquerda. */}
      <ColunaDeAtalhos />

      {/* Taxas no canto inferior direito (PH-279): sairam do trilho, onde
          disputavam largura com a sala. Irma do rodape, e nao filha: ela ancora
          na altura MEDIDA dele pra parar acima da doca em vez de cobri-la. */}
      <TaxasNoCanto />

      {/* Rodape: ticker do chat (quando nao ha janela flutuante) + doca. Os dois
          no MESMO container medido — o botao Auto e o chat costumavam se
          posicionar por conta propria a partir da altura do rodape, e cada
          mudanca de regime exigia reancorar os dois a mao. */}
      <div
        ref={footerRef}
        className="absolute inset-x-[.5em] bottom-[.5em] z-20 flex flex-col items-center gap-[.35em]"
      >
        {/* Deitado a doca NAO se estica: numa faixa de 844px os cinco slots
            ficariam a 200px um do outro e o polegar teria que atravessar a tela
            pra trocar de aba. Cluster central, mais perto do dedo e mais perto
            do desenho compacto. */}
        <div
          className={cn(
            'flex w-full flex-col items-stretch gap-[.35em]',
            mode === 'deitado' ? 'max-w-[38em]' : 'max-w-[52em]',
          )}
        >
          {!painelAberto && <FaixaDoPasso />}
          {!chatFlutuante && !painelAberto && <ChatMobile />}
          <ActionDock />
        </div>
      </div>

      {/* Camadas que abrem por cima de tudo. O sheet se desenha por portal na
          camada da HUD (ver Sheet), entao o lugar dele na arvore aqui e so
          organizacao — a janela do Auto e que precisa mesmo ficar fora da doca,
          porque ela SIM posiciona contra o ancestral. */}
      <SheetMais />
      <AutoWindow />
      {chatFlutuante && <ChatLog />}
    </>
  )
}
