// Tela de Conquistas (spec 2026-10-14-conquistas-design; visual novo em
// 05/12/2026, pesquisa em docs/planos/2026-12-05-conquistas-e-titulos-pesquisa.md).
//
// O catalogo vem do bundle (generated); o que o jogador tem, o progresso e a
// raridade global vem do servidor ao abrir a tela (`minhas_conquistas`, que
// avalia antes de responder). Nada aqui decide se uma conquista fechou.
import { useEffect, useMemo, useState } from 'react'
import {
  Backpack, Books, Crosshair, Dna, FilmStrip, GameController, Info, Island, LockSimple, SealCheck, Star,
  Sword, UsersThree, type Icon,
} from '@phosphor-icons/react'
import { CATALOGO_DE_CONQUISTAS } from '@/data/generated/conquistas.generated'
import {
  NOME_DA_CATEGORIA, type CategoriaDeConquista, type ConquistaDaTela, type NivelDeConquista,
} from '@/data/conquistas'
import { conquistasDoSelo, idDoTituloDeSelo, origemDoTitulo, tituloPorId, TITULO_DO_SELO } from '@/data/titulos'
import { TAMANHO_DA_VITRINE, useConquistasStore } from '@/stores/conquistasStore'
import { GameSelect, Meter, SegmentedTabs } from '@/components/game/controls'
import { SeletorDeTitulo } from '@/features/titulos/SeletorDeTitulo'
import { Explicacao } from '@/components/shared/Explicacao'
import { Origem } from '@/features/titulos/Origem'
import { TituloComGema } from '@/features/titulos/TituloComGema'
import { cn } from '@/lib/utils'
import { COR_DO_NIVEL_DE_CONQUISTA, NOME_DO_NIVEL_DE_CONQUISTA } from './nivelDeConquista'
import { resumoDaPlatina, textoDoProgresso } from './resumoDeConquistas'
import {
  BASE_MINIMA_DA_RARIDADE, faixaDeRaridade, LIMIAR_DE_CONQUISTA_RARA, ordenarConquistas, pertoDeFechar,
  textoDoPct, type Ordem,
} from './raridade'

type Filtro = 'todas' | 'faltando' | 'desbloqueadas'

const CATEGORIAS = Object.keys(NOME_DA_CATEGORIA) as CategoriaDeConquista[]
const fmtData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Um icone por categoria: a medalha diz o NIVEL pela cor e o ASSUNTO pelo desenho. */
const ICONE_DA_CATEGORIA: Record<CategoriaDeConquista, Icon> = {
  anime_s1: FilmStrip,
  anime_s2: Island,
  colecao: Books,
  cacada: Crosshair,
  genetica: Dna,
  combate: Sword,
  treinador: Backpack,
  social: UsersThree,
  universo: GameController,
}

export function ConquistasMenu() {
  const desbloqueadas = useConquistasStore((s) => s.desbloqueadas)
  const progresso = useConquistasStore((s) => s.progresso)
  const raridade = useConquistasStore((s) => s.raridade)
  const carregado = useConquistasStore((s) => s.carregado)
  const carregando = useConquistasStore((s) => s.carregando)
  const erro = useConquistasStore((s) => s.erro)
  const carregar = useConquistasStore((s) => s.carregar)
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [ordem, setOrdem] = useState<Ordem>('catalogo')
  const [categoria, setCategoria] = useState<CategoriaDeConquista | null>(null)

  useEffect(() => { void carregar() }, [carregar])

  const resumo = useMemo(() => resumoDaPlatina(CATALOGO_DE_CONQUISTAS, desbloqueadas), [desbloqueadas])
  // Com pouca gente na base o percentual engana: a tela so mostra a partir dela.
  const pct = raridade && raridade.total >= BASE_MINIMA_DA_RARIDADE ? raridade.pct : null

  const visiveis = useMemo(() => ordenarConquistas(CATALOGO_DE_CONQUISTAS.filter((c) => {
    if (c.nivel === 'platina') return false
    if (categoria && c.categoria !== categoria) return false
    const tem = Boolean(desbloqueadas[c.id])
    if (filtro === 'faltando') return !tem
    if (filtro === 'desbloqueadas') return tem
    return true
  }), ordem, progresso, pct, desbloqueadas), [categoria, filtro, ordem, desbloqueadas, progresso, pct])

  const perto = useMemo(
    () => pertoDeFechar(CATALOGO_DE_CONQUISTAS, desbloqueadas, progresso),
    [desbloqueadas, progresso],
  )
  const platina = CATALOGO_DE_CONQUISTAS.find((c) => c.nivel === 'platina')

  return (
    <div className="flex flex-col gap-[.65em]">
      <Placar resumo={resumo} platina={platina} platinado={platina ? Boolean(desbloqueadas[platina.id]) : false} />

      {carregado && <LinhaDoTitulo />}

      {carregado && perto.length > 0 && (
        <section aria-label="Quase lá" className="flex flex-col gap-[.3em]">
          <Rotulo>Quase lá</Rotulo>
          <ul className="flex flex-col divide-y divide-menu-line/70 rounded-[.6em] border border-menu-line bg-menu-card">
            {perto.map(({ c }) => (
              <li key={c.id} className="flex items-center gap-[.55em] px-[.55em] py-[.4em]">
                <Medalhao c={c} tem={false} tamanho="pequeno" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[.82em] font-semibold">{c.nome}</div>
                  <Meter pct={((progresso[c.id] ?? 0) / c.alvo) * 100} color={COR_DO_NIVEL_DE_CONQUISTA[c.nivel]} className="mt-[.2em]" />
                </div>
                <span className="shrink-0 text-[.7em] tabular-nums text-menu-muted">{textoDoProgresso(c, progresso[c.id] ?? 0)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <EstanteDeSelos categoria={categoria} onEscolher={setCategoria} desbloqueadas={desbloqueadas} />

      <div className="flex flex-wrap items-center gap-[.5em]">
        <SegmentedTabs<Filtro>
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: 'todas', label: 'Todas' },
            { value: 'faltando', label: 'Faltando' },
            { value: 'desbloqueadas', label: 'Desbloqueadas' },
          ]}
        />
        <label className="ml-auto flex items-center gap-[.35em] text-[.78em] text-menu-muted">
          Ordem
          <GameSelect value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
            <option value="catalogo">Do catálogo</option>
            <option value="perto">Mais perto de fechar</option>
            {pct && <option value="raras">Mais raras primeiro</option>}
          </GameSelect>
        </label>
      </div>

      <p className="flex items-start gap-[.4em] text-[.72em] text-menu-muted">
        <Info className="mt-[.15em] shrink-0" aria-hidden />
        <span>
          Só conta o que você conquistou. POKE comprado no Mercado, recebido em troca ou de antes de 14/10/2026 não vale
          para as conquistas de ter ou evoluir POKE.
        </span>
      </p>

      {erro && (
        <div className="rounded-[.6em] border border-danger/50 bg-danger/10 p-[.6em] text-[.8em]">
          {erro} <button type="button" className="underline" onClick={() => void carregar()}>Tentar de novo</button>
        </div>
      )}
      {!carregado && carregando && <div className="text-[.8em] text-menu-muted">Carregando conquistas…</div>}

      <ul className="flex flex-col gap-[.4em]">
        {visiveis.map((c) => (
          <CartaoDeConquista
            key={c.id} c={c} em={desbloqueadas[c.id] ?? null} valor={progresso[c.id] ?? 0}
            pct={pct ? pct[c.id] ?? 0 : null}
          />
        ))}
        {visiveis.length === 0 && carregado && (
          <li className="rounded-[.6em] border border-dashed border-menu-line p-[.7em] text-[.8em] text-menu-muted">
            Nada por aqui com esse filtro.
          </li>
        )}
      </ul>
    </div>
  )
}

function Rotulo({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[.68em] font-semibold uppercase tracking-[.08em] text-menu-muted">{children}</h3>
}

/** Anel de progresso da platina (SVG; o traco anda com o percentual). */
function AnelDaPlatina({ pct, cor, platinado }: { pct: number; cor: string; platinado: boolean }) {
  const r = 15.5
  const volta = 2 * Math.PI * r
  return (
    <div className="relative h-[4.2em] w-[4.2em] shrink-0">
      <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" stroke="var(--color-menu-wash)" strokeWidth="3" />
        <circle
          cx="18" cy="18" r={r} fill="none" stroke={cor} strokeWidth="3" strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * volta} ${volta}`}
          className="transition-[stroke-dasharray] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        {platinado
          ? <SealCheck weight="fill" className="text-[1.6em]" style={{ color: cor }} aria-hidden />
          : <span className="font-mono text-[.95em] font-semibold tabular-nums">{pct}%</span>}
      </div>
    </div>
  )
}

function Placar({ resumo, platina, platinado }: {
  resumo: ReturnType<typeof resumoDaPlatina>
  platina: ConquistaDaTela | undefined
  platinado: boolean
}) {
  const pct = resumo.total ? Math.floor((resumo.feitas / resumo.total) * 100) : 0
  const porNivel = useMemo(() => contarPorNivel(), [])
  const desbloqueadas = useConquistasStore((s) => s.desbloqueadas)
  return (
    <div className="flex flex-col gap-[.55em] rounded-[.7em] border border-menu-line bg-menu-card p-[.7em]">
      <div className="flex items-center gap-[.75em]">
        <AnelDaPlatina pct={pct} cor={COR_DO_NIVEL_DE_CONQUISTA.platina} platinado={platinado} />
        <div className="min-w-0 flex-1">
          <div className="text-[.66em] font-semibold uppercase tracking-[.08em] text-menu-muted">Platina</div>
          <div className="text-[1.05em] font-semibold leading-tight">{platina?.nome ?? 'Platina'}</div>
          <div className="text-[.74em] text-menu-muted">
            {platinado
              ? 'Platinado. Todas as Bronze, Prata e Ouro desbloqueadas.'
              : `${resumo.feitas} de ${resumo.total}${resumo.secretasFaltando > 0 ? ` · ${resumo.secretasFaltando} secreta${resumo.secretasFaltando > 1 ? 's' : ''} por descobrir` : ''}`}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-[1.25em] font-semibold tabular-nums">{resumo.pontos}</div>
          <div className="text-[.6em] uppercase tracking-[.08em] text-menu-muted">pontos</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-[.9em] gap-y-[.35em] border-t border-menu-line/70 pt-[.5em] sm:grid-cols-4">
        {(['bronze', 'prata', 'ouro', 'impossivel'] as const).map((nivel) => {
          const total = porNivel[nivel].length
          const feitas = porNivel[nivel].filter((id) => desbloqueadas[id]).length
          return (
            <div key={nivel} className="flex flex-col gap-[.2em]">
              <div className="flex items-baseline justify-between gap-[.3em] text-[.72em]">
                <span style={{ color: COR_DO_NIVEL_DE_CONQUISTA[nivel] }}>{NOME_DO_NIVEL_DE_CONQUISTA[nivel]}</span>
                <span className="tabular-nums text-menu-muted">{feitas}/{total}</span>
              </div>
              <Meter pct={total ? (feitas / total) * 100 : 0} color={COR_DO_NIVEL_DE_CONQUISTA[nivel]} height=".25em" />
            </div>
          )
        })}
      </div>
      <div className="text-[.68em] text-menu-muted">
        Lenda Viva fica fora da platina: são as conquistas para pouquíssimos.
      </div>
    </div>
  )
}

function contarPorNivel(): Record<'bronze' | 'prata' | 'ouro' | 'impossivel', string[]> {
  const r = { bronze: [] as string[], prata: [] as string[], ouro: [] as string[], impossivel: [] as string[] }
  for (const c of CATALOGO_DE_CONQUISTAS) if (c.nivel !== 'platina') r[c.nivel].push(c.id)
  return r
}

// Titulo: uma linha com o atual; o seletor (conquistas + selos + Especialidades)
// so abre quando o jogador quer trocar — antes ocupava metade da tela.
function LinhaDoTitulo() {
  const titulo = useConquistasStore((s) => s.titulo)
  const vitrine = useConquistasStore((s) => s.vitrine)
  const [aberto, setAberto] = useState(false)
  const atual = tituloPorId(titulo)
  return (
    <div className="flex flex-col gap-[.45em] rounded-[.6em] border border-menu-line p-[.5em_.6em]">
      <div className="flex items-center gap-[.5em] text-[.82em]">
        <span className="shrink-0 text-menu-muted">Título</span>
        <span className="min-w-0 flex-1 truncate">
          {atual ? <Explicacao tabIndex={0} conteudo={<Origem partes={origemDoTitulo(atual)} />}><TituloComGema titulo={atual} /></Explicacao> : <span className="text-menu-muted">Sem título</span>}
        </span>
        <span className="hidden shrink-0 text-[.85em] text-menu-muted sm:inline">
          Vitrine {vitrine.length}/{TAMANHO_DA_VITRINE}
        </span>
        <button
          type="button"
          aria-expanded={aberto}
          onClick={() => setAberto((v) => !v)}
          className="shrink-0 rounded-[.4em] border border-menu-line px-[.6em] py-[.15em] font-[inherit] text-[.9em] hover:border-menu-brand"
        >
          {aberto ? 'Fechar' : 'Trocar'}
        </button>
      </div>
      {aberto && (
        <>
          <SeletorDeTitulo />
          <span className="text-[.72em] text-menu-muted">
            Vitrine: toque na estrela de uma conquista desbloqueada para exibi-la no seu perfil (até {TAMANHO_DA_VITRINE}).
          </span>
        </>
      )}
    </div>
  )
}

/**
 * Categorias como "selos" (inspirado no Destiny): cada linha mostra quanto falta
 * pra fechar a categoria e o titulo que ela da. Tocar filtra a lista.
 */
function EstanteDeSelos({ categoria, onEscolher, desbloqueadas }: {
  categoria: CategoriaDeConquista | null
  onEscolher: (c: CategoriaDeConquista | null) => void
  desbloqueadas: Record<string, string>
}) {
  return (
    <section aria-label="Categorias e selos" className="flex flex-col gap-[.3em]">
      <div className="flex items-baseline justify-between gap-[.5em]">
        <Rotulo>Categorias e selos</Rotulo>
        {categoria && (
          <button type="button" onClick={() => onEscolher(null)} className="text-[.72em] text-menu-muted underline">
            Ver todas
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[.6em] border border-menu-line bg-menu-line/70 sm:grid-cols-2">
        {CATEGORIAS.map((cat) => {
          const pedidas = conquistasDoSelo(cat)
          const feitas = pedidas.filter((c) => desbloqueadas[c.id]).length
          const completo = pedidas.length > 0 && feitas === pedidas.length
          const ativo = categoria === cat
          const IconeCat = ICONE_DA_CATEGORIA[cat]
          const titulo = tituloPorId(idDoTituloDeSelo(cat))
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={ativo}
              onClick={() => onEscolher(ativo ? null : cat)}
              className={cn(
                'flex items-center gap-[.55em] bg-menu-card px-[.6em] py-[.45em] text-left font-[inherit]',
                ativo ? 'bg-menu-wash shadow-[inset_.2em_0_0_var(--color-menu-brand)]' : 'hover:bg-menu-wash',
              )}
            >
              <IconeCat weight={completo ? 'fill' : 'regular'} className="shrink-0 text-[1.15em] text-menu-muted" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-[.4em]">
                  <span className="truncate text-[.8em] font-semibold">{NOME_DA_CATEGORIA[cat]}</span>
                  <span className="shrink-0 text-[.68em] tabular-nums text-menu-muted">{feitas}/{pedidas.length}</span>
                </span>
                <Meter pct={pedidas.length ? (feitas / pedidas.length) * 100 : 0} color="var(--color-menu-brand)" height=".22em" className="my-[.2em]" />
                <span className="block truncate text-[.66em]">
                  {completo && titulo
                    ? <TituloComGema titulo={titulo} animado={false} />
                    : <span className="text-menu-muted">{`Selo: ${TITULO_DO_SELO[cat]}`}</span>}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** A medalha: cor do NIVEL, desenho da CATEGORIA. Bloqueada fica cinza (como na Steam). */
function Medalhao({ c, tem, escondida = false, rara = false, tamanho = 'normal' }: {
  c: ConquistaDaTela
  tem: boolean
  escondida?: boolean
  rara?: boolean
  tamanho?: 'normal' | 'pequeno'
}) {
  const cor = COR_DO_NIVEL_DE_CONQUISTA[c.nivel as NivelDeConquista]
  const IconeCat = ICONE_DA_CATEGORIA[c.categoria]
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border-2',
        tamanho === 'pequeno' ? 'h-[1.7em] w-[1.7em] text-[.85em]' : 'h-[2.4em] w-[2.4em]',
        !tem && 'grayscale',
      )}
      style={{
        borderColor: tem ? cor : `${cor}66`,
        background: tem ? `radial-gradient(circle at 35% 30%, ${cor}55, ${cor}1a 70%)` : 'transparent',
        boxShadow: tem && rara ? `0 0 .55em ${cor}88` : undefined,
      }}
      aria-hidden
    >
      {escondida
        ? <LockSimple weight="bold" className="text-menu-muted" />
        : <IconeCat weight={tem ? 'fill' : 'regular'} style={{ color: tem ? cor : 'var(--color-menu-muted)' }} />}
    </span>
  )
}

function CartaoDeConquista({ c, em, valor, pct }: {
  c: ConquistaDaTela
  em: string | null
  valor: number
  /** % global; `null` quando a base ainda e pequena demais. */
  pct: number | null
}) {
  const tem = em !== null
  const escondida = c.secreta && !tem
  const cor = COR_DO_NIVEL_DE_CONQUISTA[c.nivel]
  const mostrarBarra = !tem && c.alvo > 1
  const progresso = c.alvo ? Math.min(100, (valor / c.alvo) * 100) : 0
  const faixa = pct !== null ? faixaDeRaridade(pct) : null
  const rara = pct !== null && pct < LIMIAR_DE_CONQUISTA_RARA

  return (
    <li
      className={cn(
        'flex items-start gap-[.65em] rounded-[.6em] border bg-menu-card p-[.55em_.6em]',
        tem ? 'border-menu-line' : 'border-menu-line/60',
      )}
      style={tem && rara ? { boxShadow: `inset .18em 0 0 ${cor}` } : undefined}
    >
      <Medalhao c={c} tem={tem} escondida={escondida} rara={rara} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-[.45em]">
          <span className={cn('font-semibold', !tem && 'text-menu-ink/80')}>{escondida ? 'Conquista secreta' : c.nome}</span>
          <span className="text-[.6em] font-semibold uppercase tracking-[.08em]" style={{ color: cor }}>
            {NOME_DO_NIVEL_DE_CONQUISTA[c.nivel]}
          </span>
        </div>
        <div className="text-[.78em] text-menu-muted">
          {escondida ? 'Continue jogando para descobrir.' : c.descricao}
        </div>
        {!escondida && c.ref && <div className="text-[.64em] text-menu-muted/80">{c.ref}</div>}
        {mostrarBarra && !escondida && (
          <div className="mt-[.3em] flex items-center gap-[.5em]">
            <Meter pct={progresso} color={cor} className="flex-1" />
            <span className="shrink-0 text-[.7em] tabular-nums text-menu-muted">{textoDoProgresso(c, valor)}</span>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-[.2em] text-right">
        {faixa && (
          <span className="text-[.64em] tabular-nums" style={{ color: faixa.cor }} title={`${textoDoPct(pct!)} dos treinadores têm esta conquista`}>
            {faixa.nome} · {textoDoPct(pct!)}
          </span>
        )}
        {tem && <span className="text-[.64em] tabular-nums text-menu-muted">{fmtData.format(new Date(em))}</span>}
        {tem && <BotaoDaVitrine id={c.id} nome={c.nome} />}
      </div>
    </li>
  )
}

function BotaoDaVitrine({ id, nome }: { id: string; nome: string }) {
  const vitrine = useConquistasStore((s) => s.vitrine)
  const alternar = useConquistasStore((s) => s.alternarVitrine)
  const exibida = vitrine.includes(id)
  const cheia = !exibida && vitrine.length >= TAMANHO_DA_VITRINE
  return (
    <button
      type="button"
      aria-pressed={exibida}
      aria-label={exibida ? `Tirar ${nome} da vitrine` : `Exibir ${nome} na vitrine`}
      title={cheia ? `A vitrine já tem ${TAMANHO_DA_VITRINE}. Tire uma para trocar.` : undefined}
      disabled={cheia}
      onClick={() => void alternar(id)}
      className="rounded-[.3em] p-[.15em] text-[1em] disabled:opacity-35"
    >
      <Star weight={exibida ? 'fill' : 'regular'} className={exibida ? 'text-gold' : 'text-menu-muted'} />
    </button>
  )
}
