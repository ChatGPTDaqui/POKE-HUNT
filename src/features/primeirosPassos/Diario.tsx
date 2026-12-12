// Diário: login do mês e metas do dia (10/10/2026; visual e prêmios refeitos
// em 01/12/2026).
//
// A faixa na HUD segue a regra do topo da tela, "um objetivo por vez": durante
// os Primeiros Passos ela só aparece quando há prêmio para coletar; depois da
// cadeia, mostra também a meta do dia em andamento. Tocar abre o Diário.
//
// O Diário (aba da janela Missões) foi redesenhado como um calendário de
// prêmios (pesquisa em docs/planos/2026-12-01-recompensas-diarias.md):
// - cada dia mostra o prêmio de verdade (ícone + quantidade), e tocar num dia
//   abre o detalhe — antes só havia o ícone e a frase "dias 7, 14, 21 e 28";
// - o dia de hoje pulsa, os coletados ganham carimbo, os da semana são maiores;
// - a coleta tem um momento próprio (revelação curta dos prêmios), resolvido
//   em ~1,5 s e sem animação com `prefers-reduced-motion`;
// - sequência de dias seguidos e contagem até o próximo prêmio, só para
//   mostrar: perder um dia continua não zerando o mês (regra do dono).
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CalendarCheck, Check, Coin, Diamond, Fire, Gift, Sparkle, Target, Timer } from '@phosphor-icons/react'
import {
  DIAS_DO_CALENDARIO, DIAS_ESPECIAIS, METAS_DO_DIA, diaDeBrasilia, msAteVirarODia, proximoEspecial,
  recompensaDaMeta, recompensaDoLogin, type ItemDoDiario,
} from '@/data/diario'
import { PRIMEIROS_PASSOS, type RecompensaDoPasso } from '@/data/primeirosPassos'
import { useDiarioStore } from '@/stores/diarioStore'
import { usePassosStore } from '@/stores/passosStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useToastStore } from '@/stores/toastStore'
import { pedirAcao, liquidar } from '@/data/remote/autoridade'
import { servidorAtivo } from '@/data/remote/servidor'
import { Meter } from '@/components/game/controls'
import { cn } from '@/lib/utils'
import { itemIconUrl } from '@/data/sprites'
import { getItem } from '@/data/items'
import { textoDaRecompensa } from './CartaoDoPasso'
import './diario.css'

const ESPECIAIS = DIAS_ESPECIAIS as readonly number[]
const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

function useAbatesHoje(): number {
  const base = useDiarioStore(s => s.abatesBase)
  const total = useGameStateStore(s => Object.values(s.pokedexKills).reduce((n, k) => n + (k?.normal ?? 0) + (k?.shiny ?? 0), 0))
  return Math.max(0, total - base)
}

/** Coleta no servidor. Devolve se deu certo (a tela usa para a revelação). */
export async function coletar(item: ItemDoDiario, recompensa: RecompensaDoPasso, { avisar = true } = {}): Promise<boolean> {
  // Metas leem os abates GRAVADOS: liquidar a caçada antes põe no banco os da tela.
  if (item !== 'login') await liquidar().catch(() => {})
  const ok = await pedirAcao({ tipo: 'coletarDiario', item }, () => {})
  // 08/12/2026: marca na hora e recarrega em segundo plano — esperar a releitura
  // do Diário deixava a coleta lenta. A releitura continua (em sucesso confirma,
  // em recusa — "já coletado" de outra aba, virada do dia — tira a oferta).
  if (ok) useDiarioStore.setState((s) => ({ coletados: new Set([...s.coletados, item]),
    loginsNoMes: item === 'login' ? s.loginsNoMes + 1 : s.loginsNoMes }))
  void useDiarioStore.getState().abrir().catch(() => {})
  if (ok && avisar) useToastStore.getState().pushToast(`Diário: ${textoDaRecompensa(recompensa)}`, 'success', 'world')
  if (ok && item === 'login') avisarAmanha()
  return ok
}

/**
 * FTUE (05/12/2026): o gancho do dia seguinte. Nenhum dos novatos de dezembro
 * voltou no D1, e nada na tela dizia que voltar pagava. Depois de coletar o
 * login do dia, uma linha diz o que o próximo dia paga.
 */
function avisarAmanha(): void {
  // A contagem é por mês: se amanhã já é outro mês, o calendário recomeça no dia 1.
  const agora = new Date()
  const mesQueVira = diaDeBrasilia(agora).slice(0, 7) !== diaDeBrasilia(new Date(agora.getTime() + msAteVirarODia(agora) + 60_000)).slice(0, 7)
  const proximo = mesQueVira ? 1 : useDiarioStore.getState().loginsNoMes + 1
  const nivel = useGameStateStore.getState().trainer.level
  useToastStore.getState().pushToast(
    `Volte amanhã: o dia ${proximo} do login paga ${textoDaRecompensa(recompensaDoLogin(proximo, nivel))}.`,
    'info', 'world',
  )
}

/** Prêmios do Diário prontos agora (login + metas batidas), com o valor de cada um. */
export function useProntosDoDiario(): { item: ItemDoDiario; recompensa: RecompensaDoPasso }[] {
  const carregado = useDiarioStore(s => s.carregado)
  const coletados = useDiarioStore(s => s.coletados)
  const loginsNoMes = useDiarioStore(s => s.loginsNoMes)
  const nivel = useGameStateStore(s => s.trainer.level)
  const abates = useAbatesHoje()
  return useMemo(() => {
    if (!carregado) return []
    const prontos: { item: ItemDoDiario; recompensa: RecompensaDoPasso }[] = []
    if (!coletados.has('login')) prontos.push({ item: 'login', recompensa: recompensaDoLogin(loginsNoMes + 1, nivel) })
    for (const m of METAS_DO_DIA) if (!coletados.has(m.id) && abates >= m.alvo) prontos.push({ item: m.id, recompensa: recompensaDaMeta(m.id, nivel) })
    return prontos
  }, [carregado, coletados, loginsNoMes, nivel, abates])
}

/** O que a faixa oferece agora: login, meta pronta, ou a meta em andamento. */
function useOferta() {
  const coletados = useDiarioStore(s => s.coletados)
  const loginsNoMes = useDiarioStore(s => s.loginsNoMes)
  const nivel = useGameStateStore(s => s.trainer.level)
  const abates = useAbatesHoje()
  return useMemo(() => {
    if (!coletados.has('login')) {
      const k = loginsNoMes + 1
      const especial = ESPECIAIS.includes(k)
      return { tipo: 'pronto' as const, item: 'login' as const, titulo: especial ? `Prêmio da semana: dia ${k}` : `Login do mês: dia ${k}`, recompensa: recompensaDoLogin(k, nivel) }
    }
    const pronta = METAS_DO_DIA.find(m => !coletados.has(m.id) && abates >= m.alvo)
    if (pronta) return { tipo: 'pronto' as const, item: pronta.id, titulo: `Meta do dia: ${pronta.alvo} vitórias`, recompensa: recompensaDaMeta(pronta.id, nivel) }
    const proxima = METAS_DO_DIA.find(m => !coletados.has(m.id))
    if (proxima) return { tipo: 'andando' as const, item: proxima.id, titulo: `Meta do dia: ${proxima.alvo} vitórias`, alvo: proxima.alvo, abates, recompensa: recompensaDaMeta(proxima.id, nivel) }
    return null
  }, [coletados, loginsNoMes, nivel, abates])
}

/**
 * Abre o dia no boot e de novo quando vira a meia-noite de Brasília com o jogo
 * aberto — senão o jogador ficaria preso no diário de ontem.
 *
 * Montado pela HUD, sempre (18/10/2026): o selo do atalho conta os prêmios do
 * Diário mesmo com a aba fechada.
 */
export function useCarregarDiario(): void {
  const carregado = useDiarioStore(s => s.carregado)
  const dia = useDiarioStore(s => s.dia)
  useEffect(() => {
    if (!servidorAtivo()) return
    if (!carregado) { void useDiarioStore.getState().abrir(); return }
    const id = setInterval(() => { if (diaDeBrasilia() !== useDiarioStore.getState().dia) void useDiarioStore.getState().abrir() }, 60_000)
    return () => clearInterval(id)
  }, [carregado, dia])
}

export function FaixaDoDiario({ esconder = false }: { esconder?: boolean }) {
  const carregado = useDiarioStore(s => s.carregado)
  const passosFeitos = usePassosStore(s => s.reivindicados.size >= PRIMEIROS_PASSOS.length)
  const oferta = useOferta()
  const [coletando, setColetando] = useState(false)

  if (esconder || !carregado || !oferta) return null
  if (oferta.tipo === 'andando' && !passosFeitos) return null

  return (
    <div className={cn(
      'pointer-events-auto flex w-full items-center gap-[.4em] rounded-[.5em] border bg-menu-card/92 px-[.55em] py-[.3em] text-[.78em]',
      oferta.tipo === 'pronto' ? 'border-ok/60' : 'border-menu-line',
    )}>
      <button type="button" onClick={() => useDiarioStore.getState().abrirPainel()} className="flex min-w-0 flex-1 items-center gap-[.4em] text-left" aria-label={`Abrir o Diário: ${oferta.titulo}`}>
        <CalendarCheck weight="fill" className="shrink-0 text-[1.2em] text-menu-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-[.4em]">
            <span className="truncate font-medium text-menu-ink">{oferta.titulo}</span>
            {oferta.tipo === 'andando' && <span className="ml-auto shrink-0 tabular-nums text-menu-ink">{Math.min(oferta.abates, oferta.alvo)}/{oferta.alvo}</span>}
          </div>
          {oferta.tipo === 'andando' && <Meter pct={oferta.abates / oferta.alvo * 100} height=".28em" color="var(--color-primary)" className="my-[.2em]" />}
          <div className="flex items-center gap-[.3em] text-[.9em] text-menu-muted">
            <Gift weight="fill" className="shrink-0 text-warn" aria-hidden />
            <span className="truncate">{textoDaRecompensa(oferta.recompensa)}</span>
          </div>
        </div>
      </button>
      {oferta.tipo === 'pronto' && (
        <button type="button" disabled={coletando}
          onClick={async () => { setColetando(true); try { await coletar(oferta.item, oferta.recompensa) } finally { setColetando(false) } }}
          className="jogo-botao shrink-0 rounded-[.5em] bg-ok px-[.7em] py-[.45em] font-bold text-n950 disabled:opacity-60">
          {coletando ? '...' : 'Coletar'}
        </button>
      )}
    </div>
  )
}

/**
 * Quantos prêmios do Diário estão prontos agora (login do dia + metas batidas).
 * Alimenta o selo do item "Diário" no menu Mais e o do próprio botão Mais.
 */
export function usePremiosProntosDoDiario(): number {
  const carregado = useDiarioStore(s => s.carregado)
  const coletados = useDiarioStore(s => s.coletados)
  const abates = useAbatesHoje()
  if (!carregado) return 0
  return Number(!coletados.has('login')) + METAS_DO_DIA.filter(m => !coletados.has(m.id) && abates >= m.alvo).length
}

/** O conteúdo do Diário, sem moldura: vive na aba Diário da janela Missões. */
export function ConteudoDoDiario() {
  const carregado = useDiarioStore(s => s.carregado)
  if (!carregado) return <p role="status" className="text-menu-muted">Aguardando os dados do Diário. Se a conexão falhou, reconecte o jogo.</p>
  return <CorpoDoDiario />
}

// ---------------------------------------------------------------------------
// Peças visuais

/** O prêmio em fichas: ouro, diamantes e cada item com o ícone. */
export function FichasDoPremio({ premio, tamanho = 'normal', revelar = false }: { premio: RecompensaDoPasso; tamanho?: 'normal' | 'grande'; revelar?: boolean }) {
  const fichas: { chave: string; icone: ReactNode; texto: string; classe?: string }[] = []
  if (premio.ouro > 0) fichas.push({ chave: 'ouro', icone: <Coin weight="fill" className="text-gold" aria-hidden />, texto: compacto.format(premio.ouro), classe: 'diario-ficha-ouro' })
  if (premio.diamantes) fichas.push({ chave: 'diamantes', icone: <Diamond weight="fill" className="text-diamond" aria-hidden />, texto: String(premio.diamantes), classe: 'diario-ficha-diamante' })
  for (const i of premio.itens) {
    const url = itemIconUrl(i.itemId)
    fichas.push({
      chave: i.itemId,
      icone: url ? <img src={url} alt="" aria-hidden className="diario-ficha-img" /> : <Gift aria-hidden />,
      texto: `${i.quantidade}× ${getItem(i.itemId)?.name ?? i.itemId}`,
    })
  }
  return (
    <ul className={cn('diario-fichas', tamanho === 'grande' && 'diario-fichas-grandes', revelar && 'diario-fichas-revelar')} aria-label={textoDaRecompensa(premio)}>
      {fichas.map((f, i) => (
        <li key={f.chave} className={cn('diario-ficha', f.classe)} style={revelar ? { animationDelay: `${120 + i * 110}ms` } : undefined}>
          {f.icone}<span>{f.texto}</span>
        </li>
      ))}
    </ul>
  )
}

/** O que a célula do calendário desenha: o prêmio mais vistoso do dia. */
function destaqueDoDia(premio: RecompensaDoPasso): { icone: ReactNode; texto: string } {
  if (premio.diamantes) return { icone: <Diamond weight="fill" className="text-diamond" aria-hidden />, texto: `+${premio.diamantes}` }
  const item = premio.itens[0]
  if (item) {
    const url = itemIconUrl(item.itemId)
    return { icone: url ? <img src={url} alt="" aria-hidden /> : <Gift aria-hidden />, texto: `×${item.quantidade}` }
  }
  return { icone: <Coin weight="fill" className="text-gold" aria-hidden />, texto: compacto.format(premio.ouro) }
}

function formatarEspera(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60_000))
  const h = Math.floor(min / 60)
  return h > 0 ? `${h}h ${String(min % 60).padStart(2, '0')}min` : `${min}min`
}

function useEsperaAteAmanha(): string {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => { const id = setInterval(() => setAgora(Date.now()), 30_000); return () => clearInterval(id) }, [])
  return formatarEspera(msAteVirarODia(new Date(agora)))
}

interface Revelacao { titulo: string; premio: RecompensaDoPasso; especial: boolean }

function CorpoDoDiario() {
  const coletados = useDiarioStore(s => s.coletados)
  const loginsNoMes = useDiarioStore(s => s.loginsNoMes)
  const sequencia = useDiarioStore(s => s.sequencia)
  const dia = useDiarioStore(s => s.dia)
  const nivel = useGameStateStore(s => s.trainer.level)
  const abates = useAbatesHoje()
  const espera = useEsperaAteAmanha()
  const [coletando, setColetando] = useState<string | null>(null)
  const [revelacao, setRevelacao] = useState<Revelacao | null>(null)
  const logouHoje = coletados.has('login')
  const diaDeHoje = loginsNoMes + (logouHoje ? 0 : 1)
  const [escolhido, setEscolhido] = useState<number>(() => Math.min(diaDeHoje, DIAS_DO_CALENDARIO))
  const mes = dia ? MESES[Number(dia.slice(5, 7)) - 1] : ''
  const especialAFrente = proximoEspecial(logouHoje ? loginsNoMes + 1 : diaDeHoje)

  useEffect(() => {
    if (!revelacao) return
    const id = setTimeout(() => setRevelacao(null), 2200)
    return () => clearTimeout(id)
  }, [revelacao])

  const acao = (item: ItemDoDiario, recompensa: RecompensaDoPasso, titulo: string, especial = false) => async () => {
    setColetando(item)
    try {
      if (await coletar(item, recompensa, { avisar: false })) setRevelacao({ titulo, premio: recompensa, especial })
    } finally { setColetando(null) }
  }

  const premioEscolhido = recompensaDoLogin(escolhido, nivel)
  const estadoEscolhido = escolhido <= loginsNoMes ? 'coletado' : escolhido === diaDeHoje && !logouHoje ? 'hoje' : 'futuro'

  return (
    <div className="diario">
      {/* Em portal e fixa na tela: dentro da lista, com o painel rolado até as
          metas, a revelação ficava fora de vista. */}
      {revelacao && createPortal(
        <div className="diario-revelacao-fundo" data-keep-open onClick={() => setRevelacao(null)}>
        <div className={cn('diario-revelacao', revelacao.especial && 'diario-revelacao-especial')} role="status" aria-live="polite" onClick={(e) => e.stopPropagation()}>
          <div className="diario-revelacao-brilho" aria-hidden />
          <Sparkle weight="fill" className="diario-revelacao-icone" aria-hidden />
          <p className="diario-revelacao-titulo">{revelacao.titulo}</p>
          <FichasDoPremio premio={revelacao.premio} tamanho="grande" revelar />
          <button type="button" className="diario-revelacao-ok jogo-botão" onClick={() => setRevelacao(null)}>Continuar</button>
        </div>
        </div>,
        document.body,
      )}

      {/* Cabeçalho: mês, progresso por semana, sequência e próximo prêmio. */}
      <section className="diario-heroi" aria-label="Login do mês">
        <div className="diario-heroi-topo">
          <div className="min-w-0">
            <p className="diario-heroi-mes">{mes || 'Login do mês'}</p>
            <p className="diario-heroi-conta"><b className="tabular-nums">{loginsNoMes}</b> de {DIAS_DO_CALENDARIO} prêmios</p>
          </div>
          <div className="diario-selos">
            {sequencia > 0 && (
              <span className={cn('diario-selo diario-selo-fogo', sequencia >= 7 && 'diario-selo-quente')} title="Dias seguidos coletando. Perder um dia não zera os prêmios do mês.">
                <Fire weight="fill" aria-hidden /> {sequencia} {sequencia === 1 ? 'dia' : 'dias'} seguidos
              </span>
            )}
            {logouHoje && (
              <span className="diario-selo" title="O dia vira à meia-noite de Brasília">
                <Timer weight="fill" aria-hidden /> Próximo em {espera}
              </span>
            )}
          </div>
        </div>
        <div className="diario-trilha" aria-hidden>
          {DIAS_ESPECIAIS.map((d, i) => {
            const ini = i === 0 ? 0 : DIAS_ESPECIAIS[i - 1]
            const pct = Math.max(0, Math.min(1, (loginsNoMes - ini) / (d - ini))) * 100
            return (
              <span key={d} className={cn('diario-trilha-trecho', loginsNoMes >= d && 'diario-trilha-cheia')}>
                <span className="diario-trilha-barra" style={{ width: `${pct}%` }} />
                <Gift weight="fill" className="diario-trilha-presente" />
              </span>
            )
          })}
        </div>
        {especialAFrente && !(especialAFrente === diaDeHoje && !logouHoje) && (
          <p className="diario-heroi-dica">
            <Gift weight="fill" className="text-warn" aria-hidden />
            {especialAFrente - (logouHoje ? loginsNoMes : diaDeHoje) === 1 ? 'Amanhã' : `Em ${especialAFrente - (logouHoje ? loginsNoMes : diaDeHoje)} dias`}: prêmio da semana com {recompensaDoLogin(especialAFrente, nivel).diamantes} diamantes
          </p>
        )}
      </section>

      {/* Calendário: 4 semanas; tocar num dia mostra o prêmio inteiro. */}
      <div className="diario-calendario" role="group" aria-label="Prêmios do mês">
        {Array.from({ length: DIAS_DO_CALENDARIO }, (_, i) => {
          const k = i + 1
          const feito = k <= loginsNoMes
          const hoje = !logouHoje && k === diaDeHoje
          const especial = ESPECIAIS.includes(k)
          const premio = recompensaDoLogin(k, nivel)
          // Prêmio da semana desenha um presente: lê como "baú", não como mais um item.
          const { icone, texto } = especial
            ? { icone: <Gift weight="fill" className="text-gold" aria-hidden />, texto: `+${premio.diamantes ?? 0}` }
            : destaqueDoDia(premio)
          return (
            <button key={k} type="button"
              aria-pressed={escolhido === k}
              aria-label={`Dia ${k}${feito ? ', coletado' : hoje ? ', hoje' : ''}: ${textoDaRecompensa(premio)}`}
              onClick={() => setEscolhido(k)}
              className={cn('diario-dia', feito && 'diario-dia-feito', hoje && 'diario-dia-hoje', especial && 'diario-dia-especial')}>
              <span className="diario-dia-numero">{k}</span>
              <span className="diario-dia-icone">{icone}</span>
              <span className="diario-dia-qtd">{texto}</span>
              {feito && <span className="diario-dia-carimbo" aria-hidden><Check weight="bold" /></span>}
              {hoje && <span className="diario-dia-hoje-fita" aria-hidden>HOJE</span>}
            </button>
          )
        })}
      </div>

      {/* Detalhe do dia escolhido + a coleta. */}
      <div className={cn('diario-detalhe', estadoEscolhido === 'hoje' && 'diario-detalhe-hoje')}>
        <p className="diario-detalhe-titulo">
          {ESPECIAIS.includes(escolhido) ? `Dia ${escolhido} · prêmio da semana` : `Dia ${escolhido}`}
          <span className="diario-detalhe-estado">{estadoEscolhido === 'coletado' ? 'coletado' : estadoEscolhido === 'hoje' ? 'disponível hoje' : escolhido === diaDeHoje + (logouHoje ? 1 : 0) ? 'amanhã' : 'em breve'}</span>
        </p>
        <FichasDoPremio premio={premioEscolhido} />
      </div>

      {!logouHoje ? (
        <button type="button" disabled={coletando != null}
          onClick={acao('login', recompensaDoLogin(diaDeHoje, nivel), `Dia ${diaDeHoje} coletado!`, ESPECIAIS.includes(diaDeHoje))}
          className="diario-coletar jogo-botão">
          <Gift weight="fill" aria-hidden /> {coletando === 'login' ? 'Coletando…' : `Coletar o dia ${diaDeHoje}`}
        </button>
      ) : (
        <p className="diario-volte"><Check weight="bold" className="text-ok" aria-hidden /> Prêmio de hoje coletado. Volte amanhã para o dia {loginsNoMes + 1}.</p>
      )}
      <p className="diario-regra">Um prêmio por dia em que você entra. Perder um dia não zera: o próximo prêmio te espera. Recomeça no dia 1 de cada mês; do dia 29 em diante vale o bônus.</p>

      <h3 className="diario-secao"><Target weight="fill" aria-hidden /> Metas do dia <span className="tabular-nums">{abates} vitórias hoje</span></h3>
      <div className="diario-metas">
        {METAS_DO_DIA.map((m, i) => {
          const feita = coletados.has(m.id)
          const pronta = !feita && abates >= m.alvo
          const r = recompensaDaMeta(m.id, nivel)
          return (
            <div key={m.id} className={cn('diario-meta', `diario-meta-${i + 1}`, pronta && 'diario-meta-pronta', feita && 'diario-meta-feita')}>
              <div className="diario-meta-topo">
                <span className="diario-meta-medalha" aria-hidden>{['I', 'II', 'III'][i]}</span>
                <span className="font-medium text-menu-ink">Vença {m.alvo} selvagens</span>
                <span className="ml-auto tabular-nums text-menu-ink">{feita ? <><Check weight="bold" className="inline text-ok" aria-hidden /> Coletada</> : `${Math.min(abates, m.alvo)}/${m.alvo}`}</span>
              </div>
              <Meter pct={feita ? 100 : abates / m.alvo * 100} height=".32em" color={feita || pronta ? 'var(--color-ok)' : 'var(--color-primary)'} className="my-[.3em]" />
              <div className="flex items-center gap-[.4em]">
                <div className="min-w-0 flex-1"><FichasDoPremio premio={r} /></div>
                {pronta && (
                  <button type="button" disabled={coletando != null} onClick={acao(m.id, r, `Meta de ${m.alvo} vitórias!`)}
                    className="diario-meta-coletar jogo-botão">
                    {coletando === m.id ? '…' : 'Coletar'}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <p className="diario-regra">Contam as vitórias desde a sua primeira entrada do dia. Viram à meia-noite (Brasília).</p>
    </div>
  )
}
