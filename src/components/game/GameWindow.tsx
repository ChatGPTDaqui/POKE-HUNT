// Moldura compartilhada de toda janela flutuante: painel de menu, perfil do
// POKE, relatorio offline e painel Auto.
//
// Tres coisas sao responsabilidade DAQUI, nao de cada tela, justamente pra nao
// divergirem entre elas:
//  - arrastar pela barra de titulo (posicao no uiStore, resetada no resize);
//  - redimensionar pelo canto — `resize: both` do CSS, sem JS nenhum. Exige
//    `overflow: hidden` no container, e por isso a rolagem vive no CORPO
//    (`flex-1 min-h-0 overflow-auto`) e nunca na janela inteira;
//  - manter a barra de titulo e o botao de fechar FORA da area rolavel.
import { useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { X } from '@phosphor-icons/react'
import { useWindowDrag } from '@/hooks/useWindowDrag'
import { useWindowResize } from '@/hooks/useWindowResize'
import { useFecharComEsc } from '@/hooks/useFecharComEsc'
import { useUiStore, useDeviceMode, type WindowKey } from '@/stores/uiStore'
import { GameIconButton } from './controls'
import { cn } from '@/lib/utils'

// Tamanho que o JOGADOR deu a cada janela (06/12/2026, pedido do dono): vale
// ate fechar o jogo. Fica num Map do modulo, e nao no localStorage nem no
// uiStore persistido, porque o pedido e exatamente esse prazo — recarregar a
// pagina volta ao padrao. A chave da janela de menu inclui a TELA, porque a
// moldura 'panel' e reaproveitada entre Equipe, Hunt, Mercado...
const tamanhosDoJogador = new Map<string, { width: string; height: string }>()

/** So para testes. */
export function esquecerTamanhosDeJanela() {
  tamanhosDoJogador.clear()
}

export interface GameWindowProps {
  winKey: WindowKey
  /** Largura padrao em `em` (36 = painel comum, 52 = Loja...). */
  widthEm: number
  /** Distancia do topo enquanto a janela nao foi arrastada. */
  defaultTop?: string
  zIndex: number
  /**
   * Escurece o jogo atras e fecha ao clicar fora. Ausente no painel Auto, que
   * de proposito nao escurece nada.
   */
  backdrop?: { zIndex: number }
  /**
   * Fecha ao tocar fora. Por padrao acompanha o backdrop, mas os dois nao sao a
   * mesma coisa: o painel Auto nao escurece nada e MESMO ASSIM sempre fechou
   * ao clicar fora.
   */
  fecharAoTocarFora?: boolean
  onClose: () => void
  title?: ReactNode
  /** Cabecalho custom (perfil do POKE usa a arte como alca de arraste). */
  header?: ReactNode
  /** Faixa fixa entre o cabecalho e o corpo rolavel (abas do perfil). */
  subheader?: ReactNode
  /** Rodape fixo (botao Fechar do relatorio offline). */
  footer?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  /** Migração opt-in: o restante da HUD mantém o vidro escuro. */
  appearance?: 'legacy' | 'journey'
}

export function GameWindow({
  winKey, widthEm, defaultTop = '7.5vh', zIndex, backdrop, fecharAoTocarFora,
  onClose, title, header, subheader, footer, children, className, bodyClassName, appearance,
}: GameWindowProps) {
  const { pos, onPointerDown } = useWindowDrag(winKey)
  const { onPointerDownBorda } = useWindowResize(winKey)
  const trilhoHeight = useUiStore((s) => s.trilhoHeight)
  const reservasHeight = useUiStore((s) => s.reservasHeight)
  const { compacto } = useDeviceMode()
  const topoProtegido = trilhoHeight + (compacto ? 0 : reservasHeight)
  const protegeEquipe = appearance === 'journey' && reservasHeight > 0
  const navHeight = useUiStore((s) => s.navHeight)
  const painelJornada = appearance === 'journey' && winKey === 'panel'
  const currentScreen = useUiStore((s) => s.currentScreen)
  const chaveDeTamanho = winKey === 'panel' ? `panel:${currentScreen ?? ''}` : winKey

  // A largura padrao e escrita UMA vez, por ref, e nunca entra no `style`
  // reativo. Se entrasse, todo re-render que mudasse a posicao (ou seja, cada
  // frame de arrasto) reescreveria `style.width` e desfaria o
  // redimensionamento que o jogador tivesse feito pelo canto — o `resize: both`
  // do CSS grava exatamente nessa mesma propriedade inline.
  //
  // TROCA DE TELA (26/11/2026, auditoria dos menus): a janela de menu e UMA so
  // (`winKey` 'panel') reaproveitada entre Equipe, Hunt, Mercado... Com o
  // "so se ainda nao tem largura", a primeira tela aberta fixava a largura de
  // todas as seguintes — abrir a Equipe (50em) e depois a Hunt (36em) deixava a
  // Hunt com 50em centralizada como se tivesse 36em, saindo pela direita e
  // escondendo o X em 1100 px. Agora a largura acompanha a tela quando ela
  // muda; o redimensionamento manual continua valendo dentro da mesma tela.
  const larguraAplicada = useRef<string | null>(null)
  const observador = useRef<ResizeObserver | null>(null)
  const aplicarLarguraInicial = useCallback((el: HTMLDivElement | null) => {
    observador.current?.disconnect()
    observador.current = null
    if (!el) return
    const marca = `${chaveDeTamanho}|${widthEm}`
    if (!el.style.width || larguraAplicada.current !== marca) {
      const salvo = tamanhosDoJogador.get(chaveDeTamanho)
      el.style.width = salvo?.width || `${widthEm}em`
      el.style.height = salvo?.height ?? ''
      larguraAplicada.current = marca
    }
    // O tamanho so e LEMBRADO quando foi o jogador quem mexeu: o canto nativo
    // (`resize: both`) e as bordas (useWindowResize) escrevem px inline. A
    // largura padrao em `em` escrita acima nao conta como escolha dele.
    if (typeof ResizeObserver === 'undefined') return
    observador.current = new ResizeObserver(() => {
      const { width, height } = el.style
      if (width === `${widthEm}em` && !height) return
      tamanhosDoJogador.set(chaveDeTamanho, { width, height })
    })
    observador.current.observe(el)
  }, [widthEm, chaveDeTamanho])

  // `pointerdown` e nao `mousedown`: no toque o navegador so emite o evento de
  // mouse de compatibilidade DEPOIS do `touchend`, e nao emite nenhum quando o
  // gesto vira rolagem — ou seja, tocar fora da janela ora fechava com atraso,
  // ora nao fechava. `pointerdown` cobre dedo, caneta e mouse no mesmo evento.
  //
  // Fechar-ao-clicar-fora por listener de documento, e NAO por um backdrop que
  // captura o clique. A diferenca importa: um backdrop `inset-0` com
  // `pointer-events:auto` fica por cima de toda a HUD, entao clicar num botao
  // do menu com uma tela aberta acertaria ele — a tela atual fecharia e a nova
  // nao abriria, exigindo dois cliques pra trocar. Assim o backdrop so escurece
  // (`pointer-events:none`) e a HUD continua clicavel por baixo dele.
  //
  // `[data-keep-open]` marca quem NAO deve disparar o fechamento: os botoes de
  // menu ja alternam a tela por conta propria, e fechar aqui antes do onClick
  // deles transformaria "clicar de novo pra fechar" em "fecha e reabre".
  // ESC fecha a janela de cima (PH-376). O `zIndex` e a prioridade: com o
  // perfil do POKE (45) aberto sobre a Loja (31), o primeiro ESC fecha o perfil
  // e o segundo a Loja. Vale pra TODA janela, inclusive as que nao tem backdrop
  // (o painel Auto), porque o problema nao e o escurecimento — e nao haver
  // caminho de teclado nenhum.
  useFecharComEsc(onClose, zIndex)

  const fechaFora = fecharAoTocarFora ?? !!backdrop
  useEffect(() => {
    if (!fechaFora) return
    function onDown(event: PointerEvent) {
      const alvo = event.target as HTMLElement | null
      if (!alvo) return
      // Dentro de QUALQUER janela, e nao so desta: clicar no painel Auto (que
      // pode ficar aberto junto, de proposito) ou na janela do chat fechava a
      // tela de menu por tras. Cada janela cuida do proprio fora-de-clique;
      // um clique dentro de outra nunca e "fora" desta.
      if (alvo.closest('[data-window]')) return
      if (alvo.closest('[data-keep-open]')) return
      onClose()
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
    // Booleano na dependencia, e nao o objeto `backdrop`: os chamadores passam
    // `backdrop={{ zIndex: 30 }}` inline, objeto novo a cada render — o efeito
    // nunca le `backdrop.zIndex` (isso e lido direto no JSX abaixo), so a
    // existencia. Com o objeto na dependencia, o listener remontava a cada
    // render do pai, nao so quando o backdrop aparecia ou sumia de verdade.
  }, [fechaFora, winKey, onClose])

  // Enquanto nao foi arrastada a janela e centrada por calculo (e nao por
  // `translateX(-50%)`) porque o `transform` briga com o `resize: both`: o
  // navegador redimensiona a partir do canto superior esquerdo REAL, e com o
  // transform aplicado a janela "escorrega" enquanto e redimensionada.
  const style: CSSProperties = pos
    ? { left: pos.x, top: pos.y }
    : { left: `max(.75em, calc(50% - ${widthEm / 2}em))`, top: defaultTop }

  return (
    <>
      {backdrop && (
        <div className="pointer-events-none absolute inset-0 bg-black/50" style={{ zIndex: backdrop.zIndex }} />
      )}

      <div
        ref={aplicarLarguraInicial}
        data-window={winKey}
        data-appearance={appearance}
        style={{ ...style, zIndex, ...(painelJornada ? {
          ...(!pos ? { top: `calc(${topoProtegido}px + .5em)` } : {}),
          maxHeight: `calc(100% - ${topoProtegido + navHeight}px - 1.5em)`,
        } : {}), ...(protegeEquipe ? {
          top: `max(${pos ? `${pos.y}px` : defaultTop ?? '0px'}, calc(${topoProtegido}px + .5em))`,
          maxHeight: `calc(100% - ${topoProtegido + navHeight}px - 1.5em)`,
          minHeight: 0,
          minWidth: 0,
          ...(compacto ? { left: pos ? Math.max(52, pos.x) : 52, maxWidth: 'calc(100% - 60px)' } : {}),
        } : {}) }}
        className={cn(
          // `min(86vh, 100vh - 12em)`: 86vh e o teto do handoff, mas em tela
          // baixa ele encosta na faixa do menu inferior — que fica ACIMA desta
          // janela na pilha (ver HudLayer) pra continuar clicavel com um painel
          // aberto. Sem o segundo termo, o rodape da janela vira area morta
          // coberta pelos circulos do menu.
          'pointer-events-auto absolute flex max-h-[min(86vh,calc(100vh-12em))] max-w-[calc(100vw-1.5em)]',
          // `vidro-alto` (PH-377), e nao `bg-background shadow-2xl`.
          //
          // `docs/09-interface.md#Vidro preto` define tres niveis de superficie
          // e diz que `.vidro-alto` e "sheet e janela". O `Sheet` cumpria; esta
          // janela nao — usava `#0a0a0c` opaco mais sombra espalhada, que e
          // exatamente o que a mesma secao registra que NAO le em fundo preto.
          // Eram duas identidades pra mesma tela: no celular o painel era vidro
          // sobre o jogo, no PC um retangulo preto chapado.
          //
          // A borda e a sombra locais saem junto: a classe ja traz o fio de luz
          // na borda de cima e a sombra do nivel, e `border-n700` por cima
          // somaria duas bordas.
          //
          // O QUE FICA DE OLHO: `backdrop-filter` obriga o compositor a
          // reamostrar o canvas atras, e a janela do desktop e bem maior que um
          // sheet de celular. O custo nunca foi medido — a secao do `index.css`
          // registra as duas tentativas que nao isolaram nada — e o escape
          // hatch continua sendo "Reduzir transparencia" em Configuracoes,
          // que ja cobre `.vidro-alto`.
          'vidro-alto min-h-[10em] min-w-[18em] resize flex-col overflow-hidden rounded-xl',
          className,
        )}
      >
        {/* PH-562: as quatro faixas de borda, pedido explicito do dono do
            projeto ("atualmente so existe nas extremidades diagonais"). O
            `resize: both` nativo do CSS (acima) continua dono do canto
            inferior direito — por isso a faixa de baixo e a da direita param
            16px antes do canto, pra nao brigar com o grip nativo do
            navegador ali. Vem ANTES do header/corpo no DOM de proposito: as
            duas sao `position:absolute` sem z-index, entao empatam por ordem
            de insercao — o botao de Fechar (tambem absolute, mas inserido
            DEPOIS, dentro do header) fica por cima das faixas na faixa de
            cima, e continua clicavel mesmo onde as areas se tocam. */}
        <div
          aria-hidden
          onPointerDown={onPointerDownBorda('top')}
          className="absolute top-0 right-[10px] left-[10px] h-[7px] cursor-ns-resize touch-none"
        />
        <div
          aria-hidden
          onPointerDown={onPointerDownBorda('bottom')}
          className="absolute right-[16px] bottom-0 left-[10px] h-[7px] cursor-ns-resize touch-none"
        />
        <div
          aria-hidden
          onPointerDown={onPointerDownBorda('left')}
          className="absolute top-[10px] bottom-[10px] left-0 w-[7px] cursor-ew-resize touch-none"
        />
        <div
          aria-hidden
          onPointerDown={onPointerDownBorda('right')}
          className="absolute top-[10px] bottom-[16px] right-0 w-[7px] cursor-ew-resize touch-none"
        />
        {header ? (
          // Com cabecalho custom o botao de fechar flutua por cima dele: o
          // conteudo (a arte do POKE, por exemplo) ocupa a largura toda, e
          // reservar uma coluna pro X desalinharia o desenho.
          <div onPointerDown={onPointerDown} className="win-drag-handle relative shrink-0">
            {header}
            <div className="absolute top-[.5em] right-[.5em]">
              <GameIconButton variant="ghost" onClick={onClose} aria-label="Fechar">
                <X />
              </GameIconButton>
            </div>
          </div>
        ) : (
          <div
            onPointerDown={onPointerDown}
            data-panel-header
            // PH-560: padding vertical apertado (era py-[.55em]) — pedido do
            // dono do projeto pra sobrar mais tela pro conteudo em vez de
            // moldura. A barra de titulo continua com alvo de toque valido: o
            // botao de fechar dentro dela (GameIconButton) tem 44px proprios.
            className="win-drag-handle flex shrink-0 items-center justify-between gap-[.5em] border-b border-n800 py-[.4em] pr-[.45em] pl-[.6em]"
          >
            <span className="truncate font-medium">{title}</span>
            <GameIconButton variant="ghost" onClick={onClose} aria-label="Fechar">
              <X />
            </GameIconButton>
          </div>
        )}

        {subheader && <div className="shrink-0">{subheader}</div>}

        <div data-panel-body className={cn('min-h-0 flex-1 overflow-auto p-[.5em] text-[.85em]', bodyClassName)}>{children}</div>

        {footer && <div data-panel-footer className="shrink-0 border-t border-n800 px-[.5em] py-[.45em]">{footer}</div>}
      </div>
    </>
  )
}
