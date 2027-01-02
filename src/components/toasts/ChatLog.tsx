// Janela de chat/log retratil, canto inferior esquerdo.
//
// Avisos do sistema e resultado de compra/venda ficam no Log.
//   Capturas — os POKEs capturados pelo jogador, do mais novo ao mais antigo.
//   Mundo    — mensagens de OUTROS JOGADORES (rede, chatStore). Unica que
//              aceita digitacao.
//   Comercio — anuncios entre jogadores (rede, nao expira).
//   Recados  — avisos dos devs.
//   Log      — combate e avisos do jogo pro jogador.
//
// Ela se posiciona sozinha (em vez de o GameShell posiciona-la) porque a
// posicao depende de estado que so ela conhece: aberta/fechada muda a altura, e
// arrastar substitui o ancoramento inteiro. Largura e ancoragem vertical
// respondem a dois breakpoints diferentes — em <1180 ela estreita pra nao
// encostar no menu central, e em <780 ela sobe pra cima do menu inferior.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import { ArrowBendUpLeft, ArrowsOutSimple, Minus, PaperPlaneRight, Plus, Smiley, X } from '@phosphor-icons/react'
import { useToastStore, type ToastType } from '@/stores/toastStore'
import { useChatStore } from '@/stores/chatStore'
import { LIMITE_DA_MENSAGEM, canalDe, type CanalDoChat } from '@/data/chat'
import { useUiStore, type ChatTab } from '@/stores/uiStore'
import { useWindowDrag } from '@/hooks/useWindowDrag'
import type { AnexoChat, MensagemChat } from '@/data/remote/servidor'
import { RARITIES, type RarityKey, bordaDaCor, textoDaCor } from '@/data/rarity'
import { Explicacao } from '@/components/shared/Explicacao'
import { TextoComRealce } from '@/components/shared/TextoComRealce'
import { usePedirAmizade } from '@/features/social/usePedirAmizade'
import { cn } from '@/lib/utils'
import { AbaCapturas } from './AbaCapturas'
import { AbaDicas } from './AbaDicas'
import { AbaRecados } from './AbaRecados'
import { irAoRecadoNovo, useRecadosStore } from '@/stores/recadosStore'
import { useDicasStore } from '@/stores/dicasStore'

/** Ponto da aba: vermelho no Recado novo (pede leitura), dourado na Dica nova. */
export function PontoDaAba({ aba }: { aba: ChatTab }) {
  const dica = useDicasStore((s) => s.novas)
  const recado = useRecadosStore((s) => s.novos)
  if (aba === 'recados' && recado) return <span role="status" aria-label="Recado novo" className="journey-chat-novidade is-recado" />
  return aba === 'dicas' && dica ? <span aria-hidden className="journey-chat-novidade" /> : null
}

export const TABS: { key: ChatTab; label: string }[] = [
  { key: 'log', label: 'Log' },
  { key: 'mundo', label: 'Mundo' },
  { key: 'trade', label: 'Comércio' },
  { key: 'recados', label: 'Recados' },
  { key: 'capturas', label: 'Capturas' },
  { key: 'dicas', label: 'Dicas' },
]

const TYPE_COLOR: Record<ToastType, string> = {
  gold: 'var(--chat-gold, var(--color-gold))',
  levelup: 'var(--chat-level, #7dd3fc)',
  success: 'var(--chat-success, var(--color-ok))',
  loot: 'var(--chat-success, var(--color-ok))',
  error: 'var(--chat-error, var(--color-bad))',
  'capture-success': 'var(--chat-success, var(--color-ok))',
  'capture-fail': 'var(--chat-gold, var(--color-warn))',
  info: 'var(--chat-info, var(--color-n300))',
}

function horaDe(iso: string): string {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * Um link de item/POKE dentro de uma mensagem.
 *
 * O conteudo vem do SNAPSHOT gravado junto da mensagem, nunca de uma consulta
 * por id — ver a nota em server/src/social.ts#saneiaAnexos. Na pratica: o link
 * continua mostrando o que o autor mostrou, mesmo que o POKE ja tenha sido
 * vendido.
 */
function LinkAnexo({ anexo }: { anexo: AnexoChat }) {
  const cor = anexo.kind === 'poke'
    ? (RARITIES[(anexo.rarity ?? 'comum') as RarityKey]?.color ?? 'var(--color-n300)')
    : 'var(--color-gold)'
  return (
    <Explicacao
      className="journey-chat-attachment cursor-help rounded-[.3em] border px-[.3em] whitespace-nowrap"
      estilo={{ ...bordaDaCor(cor, 'var(--color-n900)'), ...textoDaCor(cor) }}
      conteudo={
        anexo.kind === 'poke' ? (
          <div className="flex flex-col gap-[.15em]">
            <b>{anexo.isShiny ? '✨ ' : ''}{anexo.nome}</b>
            <span>Nível {anexo.level ?? 1}</span>
            <span style={textoDaCor(cor)}>{RARITIES[(anexo.rarity ?? 'comum') as RarityKey]?.label ?? anexo.rarity}</span>
            <span>IV medio {anexo.ivPercent ?? 0}%</span>
          </div>
        ) : (
          <div className="flex flex-col gap-[.15em]">
            <b>{anexo.nome}</b>
            <span>Quantidade mostrada: {anexo.quantidade ?? 0}</span>
          </div>
        )
      }
    >
      {anexo.kind === 'poke'
        ? `${anexo.isShiny ? '✨' : ''}${anexo.nome} Lv${anexo.level ?? 1}`
        : `${anexo.nome}${anexo.quantidade ? ` x${anexo.quantidade}` : ''}`}
    </Explicacao>
  )
}

/**
 * O nome de quem falou, clicavel pra pedir amizade (PH-214).
 *
 * A propria mensagem do jogador continua sendo um `<b>` inerte: pedir amizade a
 * si mesmo o servidor ja recusa, e oferecer seria fazer clicar pra descobrir o
 * obvio. Toda a regra (ja e amigo, pedido pendente, bloqueio, nick inexistente)
 * fica no servidor — ver o cabecalho de `usePedirAmizade`.
 */
function NomeNoChat({ nick }: { nick: string }) {
  const { pedir, enviando, souEu } = usePedirAmizade()
  if (souEu(nick)) return <b className="text-n200">{nick}: </b>
  return (
    <>
      <button
        type="button"
        title={`Adicionar ${nick} como amigo`}
        aria-label={`Adicionar ${nick} como amigo`}
        disabled={enviando}
        onClick={() => pedir(nick)}
        className="font-bold text-n200 hover:underline disabled:opacity-40"
      >
        {nick}
      </button>
      <b className="text-n200">: </b>
    </>
  )
}

const EMOJIS = ['😀', '😂', '🤣', '😅', '😉', '😊', '😎', '🤔', '😮', '😢', '😭', '😡',
  '👍', '👎', '👏', '🙏', '💪', '🤝', '🔥', '✨', '⭐', '🎉', '❤️', '💔',
  '⚡', '💧', '🌿', '❄️', '🐉', '👻', '🥚', '💎', '💰', '🏆', '🎯', '👀']

/**
 * A mensagem respondida, em cima de quem respondeu. Se a original ainda está na
 * tela vale o texto dela: a cópia vem do cliente de quem respondeu.
 */
function Citacao({ citada, original }: { citada: AnexoChat; original?: MensagemChat }) {
  return (
    <div translate="no" className="ml-[.4em] truncate border-l-2 border-n700 pl-[.4em] text-[.9em] text-n500">
      <b>{original?.trainer_name ?? citada.nome}: </b>{original?.body ?? citada.texto}
    </div>
  )
}

export function AbaMundo({ canal = 'mundo' }: { canal?: CanalDoChat }) {
  const pontoGrosso = useUiStore((s) => s.coarsePointer)
  const todas = useChatStore((s) => s.mensagens)
  const mensagens = useMemo(() => todas.filter((m) => canalDe(m) === canal), [todas, canal])
  const rascunho = useChatStore((s) => s.rascunho)
  const setRascunho = useChatStore((s) => s.setRascunho)
  const enviar = useChatStore((s) => s.enviar)
  const carregando = useChatStore((s) => s.carregando)
  const erro = useChatStore((s) => s.erro)
  const iniciarAoVivo = useChatStore((s) => s.iniciarAoVivo)
  const resposta = useChatStore((s) => s.resposta)
  const responder = useChatStore((s) => s.responder)
  const inserirEmoji = useChatStore((s) => s.inserirEmoji)
  const [emojis, setEmojis] = useState(false)
  const campoRef = useRef<HTMLInputElement>(null)
  const fimRef = useRef<HTMLDivElement>(null)

  useEffect(() => iniciarAoVivo(), [iniciarAoVivo])
  useEffect(() => { fimRef.current?.scrollIntoView({ block: 'end' }) }, [mensagens])

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-[.25em] overflow-auto px-[.55em] pt-[.3em] pb-[.3em] text-[.76em]">
        {mensagens.length === 0 ? (
          <div className="text-n500">{canal === 'comercio' ? 'Nenhum anúncio ainda. Compre, venda ou troque aqui.' : 'Ninguém falou nada ainda. Diga oi.'}</div>
        ) : (
          mensagens.map((m) => {
            const citada = m.anexos?.find((a) => a.kind === 'resposta')
            const links = m.anexos?.filter((a) => a.kind !== 'resposta') ?? []
            return (
            <div key={m.id} className="break-words">
              {citada && <Citacao citada={citada} original={mensagens.find((x) => x.id === citada.id)} />}
              <span className="text-n600">{horaDe(m.created_at)} </span>
              {/* PH-214: o NOME e o gatilho de pedir amizade, e nao um icone ao
                  lado. Aqui ele ja e texto no meio de uma linha corrida, e
                  pendurar um icone em cada mensagem encheria o log de ruido. O
                  sublinhado ao passar o mouse e a unica pista que cabe sem
                  mudar o layout. */}
              {/* PH-548: a foto e pequena e em linha pra nao virar ruido no log. */}
              <AvatarDoTreinador userId={m.user_id} tamanho={1.1} className="mr-[.25em] align-[-.2em]" />
              <NomeNoChat nick={m.trainer_name} />
              <span className="text-n300">{m.body}</span>
              {links.length > 0 && (
                <span className="ml-[.3em] inline-flex flex-wrap gap-[.25em]">
                  {links.map((a, i) => <LinkAnexo key={`${m.id}-${i}`} anexo={a} />)}
                </span>
              )}
              <button
                type="button"
                title="Responder"
                aria-label={`Responder ${m.trainer_name}`}
                onClick={() => { responder(m); campoRef.current?.focus() }}
                className="journey-chat-responder"
              >
                <ArrowBendUpLeft aria-hidden />
              </button>
            </div>
            )
          })
        )}
        <div ref={fimRef} />
      </div>

      {erro && <div className="px-[.55em] pb-[.2em] text-[.7em] text-bad">{erro}</div>}

      {resposta && (
        <div className="flex shrink-0 items-center gap-[.3em] border-t border-n800 px-[.55em] py-[.2em] text-[.7em] text-n400">
          <ArrowBendUpLeft aria-hidden className="shrink-0" />
          <span translate="no" className="min-w-0 flex-1 truncate"><b>{resposta.nome}: </b>{resposta.texto}</span>
          <button type="button" aria-label="Cancelar resposta" title="Cancelar resposta" onClick={() => responder(null)}
            className="journey-chat-control"><X aria-hidden /></button>
        </div>
      )}

      {emojis && (
        <div className="journey-chat-emojis" role="group" aria-label="Emojis">
          {EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => { inserirEmoji(e); setEmojis(false); campoRef.current?.focus() }}>{e}</button>
          ))}
        </div>
      )}

      <form
        className="flex shrink-0 items-center gap-[.3em] border-t border-n800 px-[.5em] py-[.4em]"
        onSubmit={(e) => { e.preventDefault(); void enviar(canal) }}
      >
        <button
          type="button"
          aria-label="Emojis"
          title="Emojis"
          aria-expanded={emojis}
          onClick={() => setEmojis(!emojis)}
          className="journey-chat-control"
        >
          <Smiley aria-hidden />
        </button>
        <input
          ref={campoRef}
          name={`chat-${canal}`}
          value={rascunho}
          maxLength={LIMITE_DA_MENSAGEM}
          // O "Shift+clique pra linkar" so existe com teclado; no celular era
          // uma instrucao morta ocupando a unica linha de dica do campo.
          placeholder={canal === 'comercio'
            ? (pontoGrosso ? 'Anunciar no comércio' : 'Anunciar no comércio (Shift+clique num item/POKE pra linkar)')
            : (pontoGrosso ? 'Falar no mundo' : 'Falar no mundo (Shift+clique num item/POKE pra linkar)')}
          onChange={(e) => setRascunho(e.target.value)}
          // `jogo-campo`/`jogo-botao`: sao os ganchos do alvo minimo de toque
          // (index.css). Este par nao usa os primitivos do jogo — e um form
          // proprio — e por isso ficou de fora da varredura: no celular o campo
          // media 22px de altura, metade do minimo, no unico lugar do jogo em
          // que se digita.
          className="jogo-campo min-w-0 flex-1 rounded-[.4em] border border-n700 bg-n900 px-[.5em] py-[.3em] font-[inherit] text-[.76em] text-foreground placeholder:text-n600 focus-visible:border-n500 focus-visible:outline-none"
        />
        <button
          type="submit"
          disabled={carregando || !rascunho.trim()}
          aria-label="Enviar"
          className="jogo-botão jogo-botão-ícone flex h-[1.8em] w-[1.8em] shrink-0 cursor-pointer items-center justify-center rounded-[.4em] border border-n700 text-n300 hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <PaperPlaneRight />
        </button>
      </form>
    </>
  )
}

/**
 * Lista de linhas de UMA aba (tudo menos "Mundo", que tem campo de digitacao e
 * fonte propria). Extraida da janela porque o chat do celular mostra o mesmo
 * conteudo dentro de um sheet — duas molduras, um corpo so.
 */
export function LinhasDaAba({ tab }: { tab: Exclude<ChatTab, 'mundo' | 'capturas' | 'dicas' | 'trade' | 'recados'> }) {
  const chatLines = useToastStore((s) => s.chatLines)
  // Avisos do sistema continuam visíveis, em ordem de chegada, junto ao Log.
  const lines = tab === 'log'
    ? [...chatLines.log, ...chatLines.sistema, ...chatLines.trade].sort((a, b) => a.seq - b.seq)
    : chatLines[tab]
  const linesRef = useRef<HTMLDivElement>(null)

  // Rola pro fim sempre que chegar linha nova.
  useEffect(() => {
    const el = linesRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines])

  return (
    <div
      ref={linesRef}
      className="flex min-h-0 flex-1 flex-col gap-[.25em] overflow-auto overscroll-contain px-[.55em] pt-[.3em] pb-[.6em] text-[.76em]"
    >
      {lines.length === 0 ? (
        <div className="text-n500">Nada por aqui ainda.</div>
      ) : (
        lines.map((line) => (
          <div key={line.id} style={{ color: TYPE_COLOR[line.type] ?? TYPE_COLOR.info }}>
            <TextoComRealce texto={line.message} realce={line.realce} />
          </div>
        ))
      )}
    </div>
  )
}

/** Mesmo comunicador no PC e no mobile; histórico e rascunho vivem nas stores. */
export function ChatLog({ embedded = false }: { embedded?: boolean }) {
  const activeTab = useUiStore((s) => s.chatTab)
  const setActiveTab = useUiStore((s) => s.setChatTab)
  const open = useUiStore((s) => s.chatOpen)
  const setOpen = useUiStore((s) => s.setChatOpen)
  const footerHeight = useUiStore((s) => s.footerHeight)
  const { pos, onPointerDown } = useWindowDrag('chat')
  const [expanded, setExpanded] = useState(false)
  const tabAtual = activeTab === 'sistema' ? 'log' : activeTab
  const style: CSSProperties = embedded
    ? { position: 'relative', width: 'calc(100% - 56px)', height: expanded ? 'min(24em, 35dvh)' : 'min(10em, 24dvh)' }
    : {
        ...(pos ? { left: pos.x, top: pos.y } : { left: 0, bottom: footerHeight ? `calc(${footerHeight}px + .8em)` : '10.6em' }),
        ...(open ? { width: 'min(29em, 42vw)', height: expanded ? 'min(28em, 60dvh)' : '11em' } : {}),
      }

  return (
    <div data-window="chat" style={style}
      className={cn('journey-chat vidro-flutua pointer-events-auto z-[21] flex flex-col overflow-hidden',
        embedded && 'journey-chat-embedded',
        pos && !embedded ? 'rounded-xl' : 'rounded-r-xl',
        !embedded && 'absolute', open ? 'min-w-0' : 'w-fit')}>
      <div onPointerDown={embedded ? undefined : onPointerDown}
        className="journey-chat-header win-drag-handle">
        {open ? TABS.map((tab) => (
          <button key={tab.key} type="button" aria-pressed={tabAtual === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn('journey-chat-tab', tabAtual === tab.key && 'is-active')}>
            {tab.label}
            <PontoDaAba aba={tab.key} />
          </button>
        )) : <span className="px-[.55em] text-[.8em]">Chat<PontoDaAba aba="recados" /></span>}
        <span className="flex-1" />
        {open && <button type="button" aria-label={expanded ? 'Reduzir chat' : 'Ampliar chat'}
          title={expanded ? 'Reduzir chat' : 'Ampliar chat'} onClick={() => setExpanded(!expanded)}
          className="journey-chat-control"><ArrowsOutSimple aria-hidden /></button>}
        <button type="button" title={open ? 'Recolher chat' : 'Expandir chat'}
          aria-label={open ? 'Recolher chat' : 'Expandir chat'} onClick={() => { if (!open) irAoRecadoNovo(); setOpen(!open) }}
          className="journey-chat-control">{open ? <Minus /> : <Plus />}</button>
      </div>
      {open && (tabAtual === 'mundo' ? <AbaMundo /> : tabAtual === 'trade' ? <AbaMundo canal="comercio" /> : tabAtual === 'recados' ? <AbaRecados /> : tabAtual === 'capturas' ? <AbaCapturas /> : tabAtual === 'dicas' ? <AbaDicas /> : <LinhasDaAba tab={tabAtual} />)}
    </div>
  )
}
