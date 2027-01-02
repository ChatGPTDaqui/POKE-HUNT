// Ranking: Treinadores, Pokemon (por sete criterios), Hall da Fama e
// Conquistas.
//
// TUDO vem do servidor. O cliente nao tem como montar isso sozinho — ele so
// enxerga o proprio save, e a RLS (corretamente) nao deixa ler a linha de
// outro jogador.
//
// As quatro abas desenham a MESMA coisa: um podio com os tres primeiros e a
// lista do quarto em diante. Cada aba so traduz as suas entradas para
// `Posto` (rosto, nome, linha de baixo, valor e acoes); o podio, a lista, o
// destaque de "voce" e os estados de carga/erro/vazio sao um codigo so.
import { useState, type CSSProperties, type ReactNode } from 'react'
import {
  Crown, Lightning, Medal, PawPrint, ShieldStar, Sword, Trophy, UserPlus, UsersThree,
} from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import type { CriterioPoke, EntradaTreinador, EntradaPoke, EntradaHall } from '@/data/remote/servidor'
import * as rankingRpc from '@/data/remote/rankingRpc'
import { usePedirAmizade } from '@/features/social/usePedirAmizade'
import { BotaoConvidarTroca } from '@/features/troca/BotaoConvidarTroca'
import { SPECIES } from '@/data/pokes'
import { faceIconUrl } from '@/data/sprites'
import { molduraDaRaridade, rarityOf } from '@/data/rarity'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAuthStore } from '@/stores/authStore'
import { useDeviceMode, useUiStore } from '@/stores/uiStore'
import { Carregando, EstadoVazio, PilulasDeFiltro, SegmentedTabs } from '@/components/game/controls'
import { entrarNaArena } from '@/features/arena/arena'
import { randomSeed } from '@/core/rng'
import { rankingConquistas, type EntradaRankingConquistas } from '@/data/remote/conquistasRpc'
import { CATALOGO_DE_CONQUISTAS } from '@/data/generated/conquistas.generated'
import { COR_DO_NIVEL_DE_CONQUISTA } from '@/features/conquistas/nivelDeConquista'
import { nivelDaMoldura, resumoDaPlatina } from '@/features/conquistas/resumoDeConquistas'
import { TituloDoTreinador } from '@/features/conquistas/ConquistasDoTreinador'
import './ranking.css'

type Aba = 'treinadores' | 'pokemon' | 'hall' | 'conquistas'

const RANKING_DE_CONQUISTAS_ATIVO = false

const ABAS: { value: Aba; label: string; icone: ReactNode }[] = [
  { value: 'treinadores', label: 'Treinadores', icone: <UsersThree /> },
  { value: 'pokemon', label: 'Pokémon', icone: <PawPrint /> },
  { value: 'hall', label: 'Hall da Fama', icone: <Medal /> },
  // Aba de conquistas fora do ar por decisão do dono (21/12/2026); volta
  // quando RANKING_DE_CONQUISTAS_ATIVO for true. O código da aba fica.
  ...(RANKING_DE_CONQUISTAS_ATIVO
    ? [{ value: 'conquistas' as const, label: 'Conquistas', icone: <Trophy /> }]
    : []),
]

const CRITERIOS: { value: CriterioPoke; label: string }[] = [
  { value: 'level', label: 'Nível' },
  { value: 'atkFis', label: 'Dano Físico' },
  { value: 'atkEsp', label: 'Dano Especial' },
  { value: 'hp', label: 'HP' },
  { value: 'def', label: 'Defesa' },
  { value: 'defEsp', label: 'Defesa Especial' },
  { value: 'speed', label: 'Velocidade' },
]

// Consulta de leitura pura: 60s de cache evita que trocar de aba (ou reabrir a
// tela) refaca a chamada a cada clique. Um ranking nao muda de segundo em
// segundo.
const STALE_MS = 60000

const fmt = new Intl.NumberFormat('pt-BR')
const MEDALHA = ['rk-ouro', 'rk-prata', 'rk-bronze'] as const

/** Uma posição do ranking, já pronta para o pódio ou para a lista. */
interface Posto {
  chave: string
  /** Dono da linha: decide o destaque de "você" e abre o perfil público. */
  userId: string
  rosto: (tamanho: number) => ReactNode
  nome: string
  shiny?: boolean
  /** Titulo do treinador, acima do nome (quem nao escolheu titulo fica sem). */
  titulo?: string | null
  /** Clique no nome. Sem ele o nome abre o perfil público do treinador. */
  aoAbrir?: () => void
  sub?: ReactNode
  valor: string
  valorRotulo: string
  acoes?: ReactNode
  /** Cor do aro do rosto na lista (raridade do POKE, moldura de conquista). */
  cor?: string
  extra?: ReactNode
}

export function RankingMenu() {
  const { compacto } = useDeviceMode()
  const [aba, setAba] = useState<Aba>('treinadores')
  const [criterio, setCriterio] = useState<CriterioPoke>('level')
  // No celular as quatro abas não cabem com ícone.
  const abas = compacto ? ABAS.map(({ value, label }) => ({ value, label })) : ABAS

  return (
    <div className="flex flex-col gap-[.6em]">
      <SegmentedTabs value={aba} onChange={setAba} options={abas} />
      {aba === 'treinadores' && <AbaTreinadores />}
      {aba === 'pokemon' && (
        <>
          <PilulasDeFiltro
            rotulo="Critério"
            value={criterio}
            onChange={setCriterio}
            options={CRITERIOS}
            // Sete pílulas viram três linhas no celular; lá elas rolam de lado.
            className={compacto ? 'rk-criterios' : undefined}
          />
          <AbaPokemon criterio={criterio} />
        </>
      )}
      {aba === 'hall' && <AbaHall />}
      {RANKING_DE_CONQUISTAS_ATIVO && aba === 'conquistas' && <AbaConquistas />}
    </div>
  )
}

// ---------------------------------------------------------------- comum

function Quadro({ carregando, erro, postos, legenda, vazio, deQuem = 'treinador' }: {
  /** No ranking de POKE a linha destacada é o SEU POKE, não você. */
  deQuem?: 'treinador' | 'poke'
  carregando: boolean
  erro: unknown
  postos: Posto[]
  legenda: ReactNode
  vazio?: ReactNode
}) {
  const meuId = useAuthStore((s) => s.user?.id ?? null)
  if (carregando) return <Carregando />
  if (erro) {
    return (
      <div className="p-[1em] text-center text-[.85em] text-bad">
        {erro instanceof Error ? erro.message : 'não foi possível carregar o ranking'}
      </div>
    )
  }
  if (postos.length === 0) {
    return <EstadoVazio icone={<Trophy weight="duotone" />} titulo="Ninguém por aqui ainda.">{vazio}</EstadoVazio>
  }

  const minhaPosicao = meuId ? postos.findIndex((p) => p.userId === meuId) + 1 : 0
  // Pódio só com três: com um ou dois ele parece um gráfico quebrado.
  const podio = postos.length >= 3 ? postos.slice(0, 3) : []
  const resto = postos.slice(podio.length)

  return (
    <div className="flex flex-col gap-[.55em]">
      <div className="rk-cabeca">
        <span className="rk-legenda">{legenda}</span>
        {minhaPosicao > 0 && (
          <span className="rk-voce"><ShieldStar weight="fill" aria-hidden /> {deQuem === 'poke' ? 'Seu melhor POKE está em' : 'Você está em'} <b>#{minhaPosicao}</b></span>
        )}
      </div>

      {podio.length === 3 && (
        <div className="rk-podio" role="list" aria-label="Pódio">
          {/* Ordem de leitura 1-2-3; o `order` do CSS põe o 1º no meio. */}
          {[0, 1, 2].map((i) => <Degrau key={podio[i].chave} p={podio[i]} lugar={i + 1} />)}
        </div>
      )}

      {resto.length > 0 && (
        <ol className="rk-lista" start={podio.length + 1}>
          {resto.map((p, i) => (
            <LinhaDoRanking key={p.chave} p={p} lugar={podio.length + i + 1} eu={p.userId === meuId} marcaEu={deQuem === 'poke' ? '(seu)' : '(você)'} />
          ))}
        </ol>
      )}
    </div>
  )
}

function abrirPerfil(p: Posto) {
  return p.aoAbrir ?? (() => useUiStore.getState().abrirPerfilPublico({ userId: p.userId, nome: p.nome }))
}

function Degrau({ p, lugar }: { p: Posto; lugar: number }) {
  return (
    <div
      role="listitem"
      className={`rk-degrau ${MEDALHA[lugar - 1]}`}
      data-lugar={lugar}
      style={{ order: lugar === 1 ? 2 : lugar === 2 ? 1 : 3 }}
    >
      <span className="rk-degrau-rosto">
        {lugar === 1 && <Crown className="rk-coroa" weight="fill" aria-hidden />}
        {p.rosto(lugar === 1 ? 4.4 : 3.6)}
        <span className="rk-selo-lugar" aria-label={`${lugar}º lugar`}>{lugar}</span>
      </span>
      <button type="button" className="rk-degrau-botao" onClick={abrirPerfil(p)}>
        <TituloDoTreinador id={p.titulo ?? null} className="rk-titulo" animado={false} dentroDeBotao />
        <span className="rk-degrau-nome" data-shiny={p.shiny || undefined}>{p.shiny && '✨ '}{p.nome}</span>
        {p.sub && <span className="rk-degrau-sub">{p.sub}</span>}
      </button>
      <span className="rk-degrau-valor">{p.valor}{p.valorRotulo && <small> {p.valorRotulo}</small>}</span>
      <span className="rk-degrau-acoes">{p.acoes}</span>
      <span className="rk-degrau-base" aria-hidden>{lugar}</span>
    </div>
  )
}

function LinhaDoRanking({ p, lugar, eu, marcaEu }: { p: Posto; lugar: number; eu: boolean; marcaEu: string }) {
  return (
    <li className="rk-linha" data-eu={eu || undefined} style={p.cor ? ({ '--rk-cor': p.cor } as CSSProperties) : undefined}>
      <span className="rk-pos">{lugar}</span>
      {p.rosto(2.2)}
      <button type="button" className="rk-meio" onClick={abrirPerfil(p)}>
        <TituloDoTreinador id={p.titulo ?? null} className="rk-titulo" animado={false} dentroDeBotao />
        <span className="rk-nome" data-shiny={p.shiny || undefined}>
          {p.shiny && '✨ '}{p.nome}{eu && <span className="font-medium text-menu-muted"> {marcaEu}</span>}
        </span>
        {p.sub && <span className="rk-sub">{p.sub}</span>}
        {p.extra}
      </button>
      <span className="rk-valor">
        <b>{p.valor}</b>
        {p.valorRotulo && <small>{p.valorRotulo}</small>}
      </span>
      {p.acoes && <span className="rk-acoes">{p.acoes}</span>}
    </li>
  )
}

function RostoDoTreinador({ userId, tamanho, cor }: { userId: string; tamanho: number; cor?: string }) {
  return (
    <span className="rk-rosto" style={cor ? { borderRadius: '50%', boxShadow: `0 0 0 2px ${cor}` } : undefined}>
      <AvatarDoTreinador userId={userId} tamanho={tamanho} />
    </span>
  )
}

/**
 * Icone de pedir amizade (PH-214). Icone, e nao botao com texto: o ranking e
 * uma LISTA pra ler, e um "Adicionar amigo" escrito em cada linha competiria
 * com o nome e o nivel, que sao o conteudo. A regra e a resposta vem toda de
 * `usePedirAmizade`.
 */
function BotaoAdicionarAmigo({ nick }: { nick: string }) {
  const { pedir, enviando, souEu } = usePedirAmizade()
  if (souEu(nick)) return null
  return (
    <button
      type="button"
      className="rk-btn"
      aria-label={`Adicionar ${nick} como amigo`}
      title={`Adicionar ${nick} como amigo`}
      disabled={enviando}
      onClick={() => pedir(nick)}
    >
      <UserPlus />
    </button>
  )
}

// ---------------------------------------------------------------- abas

function AbaTreinadores() {
  // Em pé os dois ícones espremiam o nome; lá eles ficam no perfil que o nome abre.
  const emPe = useDeviceMode().mode === 'compacto'
  const { data, isLoading, error } = useQuery({
    queryKey: ['ranking', 'treinadores'],
    queryFn: () => rankingRpc.rankingTreinadores(),
    staleTime: STALE_MS,
  })
  const entradas: EntradaTreinador[] = data?.entradas ?? []
  const postos: Posto[] = entradas.map((e) => ({
    chave: e.userId,
    userId: e.userId,
    rosto: (t) => <RostoDoTreinador userId={e.userId} tamanho={t} />,
    nome: e.nome,
    titulo: e.titulo,
    sub: `${fmt.format(e.exp)} XP`,
    valor: `Nv ${e.nivel}`,
    valorRotulo: '',
    acoes: emPe ? undefined : (
      <>
        <BotaoAdicionarAmigo nick={e.nome} />
        <BotaoConvidarTroca userId={e.userId} />
      </>
    ),
  }))
  return <Quadro carregando={isLoading} erro={error} postos={postos} legenda="Os 50 treinadores de nível mais alto." />
}

function AbaPokemon({ criterio }: { criterio: CriterioPoke }) {
  // Mesma janela de perfil de Equipe/Mochila/Loja/Pokedex — o POKE de outro
  // jogador abre exatamente o mesmo cartao, e por isso o campo "Treinador
  // original" dentro dele responde de quem ele e.
  const showProfile = usePokeProfileStore((s) => s.showProfile)
  const meuTime = useGameStateStore((s) => s.team)
  const activeIndex = useGameStateStore((s) => s.activeIndex)
  const { data, isLoading, error } = useQuery({
    queryKey: ['ranking', 'pokemon', criterio],
    queryFn: () => rankingRpc.rankingPokemon(criterio),
    staleTime: STALE_MS,
  })
  const entradas: EntradaPoke[] = data?.entradas ?? []
  const rotulo = CRITERIOS.find((c) => c.value === criterio)?.label ?? ''
  const semTime = meuTime.length === 0

  const postos: Posto[] = entradas.map((e) => {
    const species = SPECIES[e.poke.speciesId]
    const url = faceIconUrl(e.poke.speciesId, e.poke.isShiny)
    const cor = rarityOf(e.poke).color
    const nome = species?.name ?? e.poke.speciesId
    return {
      chave: e.poke.uid,
      userId: e.userId,
      rosto: (t) => (url
        ? <span {...molduraDaRaridade(e.poke, 'var(--color-menu-wash)')} className="moldura-raridade rk-rosto-raridade"><img src={url} alt="" style={{ width: `${t}em`, height: `${t}em` }} /></span>
        : <span className="rk-rosto-poke" style={{ width: `${t}em`, height: `${t}em` }} />),
      nome,
      shiny: e.poke.isShiny,
      // POKE abre o cartão do POKE, não o perfil do treinador.
      aoAbrir: () => { if (species) showProfile(e.poke, species, undefined, entradas.map((x) => x.poke)) },
      sub: <><span>Capturado por</span> <b>{e.treinadorOriginal ?? e.treinador}</b> · Nv {e.poke.level}</>,
      valor: fmt.format(e.valor),
      valorRotulo: criterio === 'level' ? 'nível' : rotulo,
      cor,
      acoes: (
        <button
          type="button"
          className="rk-duelo"
          disabled={semTime}
          title={semTime ? 'Monte uma equipe antes de duelar' : `Duelar contra ${nome}`}
          aria-label={`Duelar contra ${nome}`}
          onClick={() => {
            const meuPoke = meuTime[activeIndex] ?? meuTime[0]
            if (!meuPoke) return
            // Duelo local, sem stakes: arena com semente sorteada, sem veredito de servidor.
            entrarNaArena({ semente: randomSeed(), meuTime: [meuPoke], rivalTime: [e.poke], nomeDoRival: e.treinador, rivalId: e.userId, veredito: null })
          }}
        >
          <Sword weight="bold" /><span>Duelar</span>
        </button>
      ),
    }
  })
  return (
    <Quadro
      carregando={isLoading}
      erro={error}
      postos={postos}
      legenda={(
        <>
          <Lightning weight="fill" aria-hidden className="inline align-[-.1em]" /> Top 50 em {rotulo}. Toque no nome para ver a ficha.{' '}
          <span>O nome em cada linha é de quem capturou o POKE, mesmo que hoje ele tenha outro dono.</span>
        </>
      )}
      deQuem="poke"
    />
  )
}

function AbaHall() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['ranking', 'hall'],
    queryFn: () => rankingRpc.hallDaFama(),
    staleTime: STALE_MS,
  })
  const entradas: EntradaHall[] = data?.entradas ?? []
  const postos: Posto[] = entradas.map((e) => ({
    chave: e.userId,
    userId: e.userId,
    rosto: (t) => <RostoDoTreinador userId={e.userId} tamanho={t} />,
    nome: e.nome,
    titulo: e.titulo,
    valor: new Date(e.conquistadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }),
    valorRotulo: String(new Date(e.conquistadoEm).getFullYear()),
  }))
  return (
    <Quadro
      carregando={isLoading}
      erro={error}
      postos={postos}
      legenda="Primeiros a derrotar o Campeão Lance."
      vazio="Ninguém derrotou o Campeão ainda. O primeiro nome desta lista pode ser o seu."
    />
  )
}

// Total da platina (bronze/prata/ouro): o mesmo para todo mundo, sai do catalogo.
const TOTAL_DA_PLATINA = resumoDaPlatina(CATALOGO_DE_CONQUISTAS, {}).total

function AbaConquistas() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['ranking', 'conquistas'],
    queryFn: () => rankingConquistas(),
    staleTime: STALE_MS,
  })
  const entradas: EntradaRankingConquistas[] = data ?? []
  const postos: Posto[] = entradas.map((e) => {
    const moldura = nivelDaMoldura(e.feitas, TOTAL_DA_PLATINA, e.platinado)
    const cor = moldura ? COR_DO_NIVEL_DE_CONQUISTA[moldura] : undefined
    const pct = TOTAL_DA_PLATINA ? Math.min(100, (e.feitas / TOTAL_DA_PLATINA) * 100) : 0
    return {
      chave: e.userId,
      userId: e.userId,
      rosto: (t) => <RostoDoTreinador userId={e.userId} tamanho={t} cor={cor} />,
      nome: e.nome,
      sub: e.titulo
        ? <TituloDoTreinador id={e.titulo} className="truncate" animado={false} dentroDeBotao />
        : `${e.feitas}/${TOTAL_DA_PLATINA} conquistas`,
      valor: fmt.format(e.pontos),
      valorRotulo: 'pontos',
      cor,
      extra: (
        <span className="rk-barra" title={`${e.feitas} de ${TOTAL_DA_PLATINA} conquistas`}>
          <i style={{ width: `${pct}%` }} />
        </span>
      ),
    }
  })
  return <Quadro carregando={isLoading} erro={error} postos={postos} legenda="Pontos de conquista. O aro mostra a moldura do treinador." />
}
