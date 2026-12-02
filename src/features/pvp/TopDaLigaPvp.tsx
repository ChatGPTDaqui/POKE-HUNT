// Top da liga: os 10 primeiros da liga do jogador (Ouro I a III juntos) e a
// posição dele; fora do top, a linha dele aparece no fim, separada.
import { useQuery } from '@tanstack/react-query'
import { Ranking } from '@phosphor-icons/react'
import { SectionLabel } from '@/components/game/controls'
import * as pvpRpc from '@/data/remote/pvpRpc'
import type { LinhaDoTop } from '@/data/remote/pvpRpc'
import { ligaDa, nomeDaDivisao } from './divisoes'
import { RetratoNaMoldura } from './RetratoNaMoldura'

function Linha({ l, eu }: { l: LinhaDoTop; eu: boolean }) {
  return (
    <li className={`pvp-top-linha${eu ? ' pvp-top-eu' : ''}`} aria-current={eu ? 'true' : undefined}>
      <span className="pvp-top-pos">{l.posicao}º</span>
      <RetratoNaMoldura avatar={l.avatar} moldura={l.moldura} divisao={l.divisao} tamanho={1.6} />
      <span className="min-w-0 flex-1 truncate text-menu-ink">{eu ? 'Você' : l.nome}</span>
      <span className="shrink-0 whitespace-nowrap text-[.85em] tabular-nums text-menu-muted">
        {l.divisao ? nomeDaDivisao(l.divisao) : '—'} · {l.pdl ?? 0}
      </span>
    </li>
  )
}

/** `versao` muda quando o rank muda (depois de um duelo), para recarregar o top. */
export function TopDaLigaPvp({ meuId, versao = '' }: { meuId: string | null; versao?: string }) {
  const { data, isError } = useQuery({
    queryKey: ['pvp-top-da-liga', meuId, versao],
    queryFn: () => pvpRpc.topDaLigaPvp(),
    enabled: !!meuId,
    staleTime: 60_000,
    retry: false,
  })
  if (isError || !data) return null

  const liga = ligaDa(data.divisao)
  const euNoTop = data.top.some((l) => l.userId === meuId)
  return (
    <section className="arena-surface" aria-label={`Top ${liga.nome}`}>
      <div className="mb-[.5em] flex items-center gap-[.35em]">
        <Ranking weight="duotone" className="text-[1.3em] text-menu-ink" />
        <SectionLabel>TOP {liga.nome.toUpperCase()}</SectionLabel>
        {data.posicao != null && (
          <span className="ml-auto text-[.75em] text-menu-muted">você é o {data.posicao}º de {data.total}</span>
        )}
      </div>
      {data.top.length === 0 ? (
        <p className="text-[.8em] text-menu-muted">Ninguém da sua liga jogou ainda nesta temporada.</p>
      ) : (
        <ol className="pvp-top">
          {data.top.map((l) => <Linha key={l.userId} l={l} eu={l.userId === meuId} />)}
          {!euNoTop && data.posicao != null && (
            <>
              <li className="pvp-top-reticencias" aria-hidden>⋯</li>
              <MinhaLinha posicao={data.posicao} divisao={data.divisao} meuId={meuId} />
            </>
          )}
        </ol>
      )}
    </section>
  )
}

function MinhaLinha({ posicao, divisao, meuId }: { posicao: number; divisao: string; meuId: string | null }) {
  const { data: eu } = useQuery({
    queryKey: ['pvp-cartao', meuId],
    queryFn: () => pvpRpc.cartaoPvp(meuId as string),
    enabled: !!meuId,
    staleTime: 60_000,
  })
  if (!eu) return null
  return <Linha l={{ ...eu, divisao: eu.divisao ?? divisao, posicao }} eu />
}
