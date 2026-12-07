// Bolhas flutuantes do Mercado (06/12/2026, pedido do dono): passar a seta por
// cima de um item ou POKE mostra as informacoes dele, sem abrir nada.
//
// DECISOES (pesquisa de 06/12/2026 sobre tooltip/hover card):
// - Conteudo ESTATICO. Comprar, ofertar e "Ver" continuam no cartao: conteudo
//   que se clica dentro de uma bolha de hover some quando a seta escorrega.
// - Abre com ATRASO_MS. Sem ele, percorrer a vitrine pisca uma bolha a cada
//   cartao cruzado. Depois que uma abre, o provider do base-ui abre as
//   vizinhas sem esperar (comportamento de grupo), entao comparar dois cartoes
//   seguidos nao custa outra espera.
// - Fecha na hora e reposiciona sozinha na borda da tela (Floating UI, por
//   baixo do base-ui): nunca fica por cima do cartao seguinte.
// - So hover/foco (`apenasHover`): no toque o cartao continua abrindo o
//   anuncio, que ja mostra tudo isto e mais.
//
// Um lugar so pro conteudo, para Comprar, Vender e Meus anuncios nunca
// descreverem o mesmo POKE de jeitos diferentes.
import type { ReactNode } from 'react'
import { Explicacao } from '@/components/shared/Explicacao'
import { ItemTooltip } from '@/components/shared/ItemTooltip'
import { TypeChip } from '@/components/shared/TypeChip'
import { ITEMS } from '@/data/items'
import { SPECIES } from '@/data/pokes'
import { RARITIES, type RarityKey } from '@/data/rarity'
import { ROTULO_DA_FAIXA, type FaixaDeIv } from '../faixaDeIv'

export const ATRASO_MS = 350

const ATRIBUTOS: { chave: 'hp' | 'atkFis' | 'atkEsp' | 'def' | 'defEsp' | 'speed'; rotulo: string }[] = [
  { chave: 'hp', rotulo: 'HP' },
  { chave: 'atkFis', rotulo: 'Atq. Fís.' },
  { chave: 'atkEsp', rotulo: 'Atq. Esp.' },
  { chave: 'def', rotulo: 'Def. Fís.' },
  { chave: 'defEsp', rotulo: 'Def. Esp.' },
  { chave: 'speed', rotulo: 'Velocidade' },
]

export interface DadosDaBolhaDePoke {
  speciesId: string
  isShiny: boolean
  level?: number
  rarity?: string
  ivPercent?: number
  ivFaixa?: FaixaDeIv
  /** Linhas extras no fim (vendedor, preco medio...). */
  extras?: ReactNode
}

export function ConteudoDaBolhaDePoke({
  speciesId, isShiny, level, rarity, ivPercent, ivFaixa, extras,
}: DadosDaBolhaDePoke) {
  const especie = SPECIES[speciesId]
  if (!especie) return <span>{speciesId}</span>
  const raridade = rarity ? RARITIES[rarity as RarityKey] : undefined
  const maior = Math.max(...ATRIBUTOS.map((a) => especie.base[a.chave]))
  const linha = [
    level != null ? `Lv ${level}` : null,
    raridade?.label ?? null,
    ivPercent != null ? `IV ${ivPercent}%` : ivFaixa ? ROTULO_DA_FAIXA[ivFaixa] : null,
  ].filter(Boolean).join(' · ')

  return (
    <div className="flex min-w-[13em] flex-col gap-[.35em] py-[.1em] text-left">
      <div className="flex flex-wrap items-center gap-[.35em]">
        <b className={isShiny ? 'text-shiny' : undefined}>{isShiny ? 'Shiny ' : ''}{especie.name}</b>
        <TypeChip type={especie.type} full />
        {especie.type2 && <TypeChip type={especie.type2} full />}
      </div>
      {linha && (
        <span style={raridade ? { color: raridade.color } : undefined} className="font-medium">{linha}</span>
      )}
      <div className="flex flex-col gap-[.12em]">
        <span className="text-[.85em] opacity-70">Atributos base da espécie</span>
        {ATRIBUTOS.map((a) => (
          <div key={a.chave} className="grid grid-cols-[5.2em_1fr_2em] items-center gap-[.4em] text-[.9em]">
            <span className="opacity-80">{a.rotulo}</span>
            <span className="h-[.35em] overflow-hidden rounded-full bg-current/15" aria-hidden>
              <span
                className="block h-full rounded-full bg-current opacity-70"
                style={{ width: `${Math.round((especie.base[a.chave] / maior) * 100)}%` }}
              />
            </span>
            <span className="text-right tabular-nums">{especie.base[a.chave]}</span>
          </div>
        ))}
      </div>
      {extras}
    </div>
  )
}

/** Envolve um cartao/linha de POKE com a bolha de hover. */
export function ComBolhaDePoke({ children, ...dados }: DadosDaBolhaDePoke & { children: ReactNode }) {
  return (
    <Explicacao
      envolve="bloco"
      apenasHover
      atraso={ATRASO_MS}
      side="right"
      classeDoConteudo="max-w-[19em]"
      conteudo={<ConteudoDaBolhaDePoke {...dados} />}
    >
      {children}
    </Explicacao>
  )
}

/** Envolve um cartao/linha de item com a bolha de hover (a mesma da Loja e Mochila). */
export function ComBolhaDeItem({ itemId, children }: { itemId: string; children: ReactNode }) {
  const item = ITEMS[itemId]
  if (!item) return <>{children}</>
  return <ItemTooltip item={item} atraso={ATRASO_MS} apenasHover>{children}</ItemTooltip>
}
