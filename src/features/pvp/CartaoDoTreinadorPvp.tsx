// Cartão do treinador na Arena: foto na moldura da liga, nome, título,
// emblema da divisão, barra de PDL e a trilha das seis ligas.
import { useEffect, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import * as rankingRpc from '@/data/remote/rankingRpc'
import type { RankPvp, TemporadaPvp } from '@/data/remote/pvpRpc'
import { useTitulosPublicosStore } from '@/stores/titulosPublicosStore'
import { EmblemaDaDivisao } from './EmblemaDaDivisao'
import {
  LIGAS, aproveitamento, diasAte, ligaDa, ligaPorId, nomeDaDivisao, nomeDaTemporada, progressoNaDivisao,
} from './divisoes'
import './pvp.css'

export const EMBLEMA_DA_LIGA: Record<string, string> = {
  bronze: 'bronze_1', prata: 'prata_1', ouro: 'ouro_1', platina: 'platina_1', diamante: 'diamante_1', mestre: 'mestre',
}

function textoDoFim(dias: number): string {
  if (dias === 0) return 'termina hoje'
  if (dias === 1) return 'termina amanhã'
  return `termina em ${dias} dias`
}

interface Props {
  rank: RankPvp
  userId: string | null
  temporada?: TemporadaPvp | null
}

export function CartaoDoTreinadorPvp({ rank, userId, temporada = null }: Props) {
  const { data: perfil } = useQuery({
    queryKey: ['perfil-publico', userId],
    queryFn: () => rankingRpc.perfilPublico(userId as string),
    enabled: !!userId,
    staleTime: 300000,
  })
  const pedirTitulo = useTitulosPublicosStore((s) => s.pedir)
  const titulo = useTitulosPublicosStore((s) => (userId ? s.porUsuario[userId] : null))
  useEffect(() => { if (userId) pedirTitulo(userId) }, [userId, pedirTitulo])

  const liga = ligaDa(rank.divisao)
  const progresso = progressoNaDivisao(rank.divisao, rank.pdl)
  const taxa = aproveitamento(rank.vitorias, rank.derrotas)
  const indiceDaLiga = LIGAS.findIndex((l) => l.id === liga.id)
  const nome = perfil?.nome ?? 'Treinador'
  // A moldura é a equipada; sem escolha, acompanha a liga atual.
  const moldura = ligaPorId(temporada?.equipada) ?? liga
  const estilo = {
    '--liga': liga.cor, '--liga-brilho': liga.brilho,
    '--moldura': moldura.cor, '--moldura-brilho': moldura.brilho,
  } as CSSProperties

  return (
    <section className="pvp-cartao" style={estilo} aria-label="Seu cartão de treinador">
      {temporada && (
        <div className="mb-[.7em] flex flex-wrap items-center justify-between gap-x-[.6em] text-[.75em] text-menu-muted">
          <span>Temporada de {nomeDaTemporada(temporada.temporada)} · {textoDoFim(diasAte(temporada.terminaEm))}</span>
          <span>Pico: <strong className="text-menu-ink">{nomeDaDivisao(temporada.pico)}</strong></span>
        </div>
      )}
      <div className="flex items-center gap-[.8em]">
        <span className="pvp-moldura" data-moldura={moldura.id}>
          <AvatarDoTreinador userId={userId} tamanho={3.6} style={{ borderRadius: '50%' }} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-heading text-[1.3em] leading-tight text-menu-ink">{nome}</div>
          {titulo && <div className="pvp-titulo">{titulo}</div>}
        </div>
        <EmblemaDaDivisao divisao={rank.divisao} tamanho={3.4} />
      </div>

      <div className="mt-[.8em]">
        <div className="flex items-baseline justify-between gap-[.5em]">
          <span className="font-heading text-[1.15em] text-menu-ink">{nomeDaDivisao(rank.divisao)}</span>
          <span className="text-[.8em] tabular-nums text-menu-muted">{rank.pdl} PDL</span>
        </div>
        <div
          className="pvp-barra"
          role="progressbar"
          aria-label="PDL na divisão"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progresso.pct}
        >
          <i style={{ width: `${progresso.pct}%` }} />
        </div>
        <div className="mt-[.25em] text-[.78em] text-menu-muted">
          {progresso.proxima
            ? <>Faltam {progresso.faltam} PDL para {nomeDaDivisao(progresso.proxima)}</>
            : 'Divisão máxima'}
        </div>
      </div>

      <dl className="pvp-numeros">
        <div><dt>Vitórias</dt><dd>{rank.vitorias}</dd></div>
        <div><dt>Derrotas</dt><dd>{rank.derrotas}</dd></div>
        <div><dt>Aproveitamento</dt><dd>{taxa == null ? '—' : `${taxa}%`}</dd></div>
      </dl>

      <ol className="pvp-trilha" aria-label="Ligas">
        {LIGAS.map((l, i) => (
          <li key={l.id} data-estado={i < indiceDaLiga ? 'passou' : i === indiceDaLiga ? 'atual' : 'futura'}>
            <EmblemaDaDivisao divisao={EMBLEMA_DA_LIGA[l.id]} tamanho={1.7} decorativo />
            <span>{l.nome}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
