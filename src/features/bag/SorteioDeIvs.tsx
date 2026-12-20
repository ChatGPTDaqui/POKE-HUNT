// Estrela de Natal: escolher o POKE, sortear os 6 IVs de novo e decidir entre os
// novos e os antigos. O sorteio vive no servidor (`iv_sorteio_pendente`), entao
// a comparacao reaparece na Mochila mesmo depois de fechar o jogo ou de gastar a
// ultima Estrela.
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { SPECIES, averageIvPercent, type PokeInstance } from '@/data/pokes'
import { ESTRELA_DE_NATAL } from '@/data/eventoDeNatal'
import { lerSorteiosDeIv, type SorteioDeIv } from '@/data/remote/sorteioDeIv'
import { liquidar, pedirAcao } from '@/data/remote/autoridade'
import { servidorAtivo } from '@/data/remote/servidor'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { GameButton, GameCard, GameSelect } from '@/components/game/controls'
import { useMochila } from './useMochila'
import './sorteio-de-ivs.css'

const CHAVE = ['sorteiosDeIv'] as const

const LINHAS: readonly [keyof PokeInstance['ivs'], string][] = [
  ['hp', 'HP'], ['atkFis', 'Ataque'], ['def', 'Defesa'],
  ['atkEsp', 'Ataque Esp.'], ['defEsp', 'Defesa Esp.'], ['speed', 'Velocidade'],
]

const porcento = (ivs: PokeInstance['ivs']) => Math.round(averageIvPercent(ivs))
const nomeDe = (p: PokeInstance) => SPECIES[p.speciesId]?.name ?? p.speciesId
const rotulo = (p: PokeInstance) => `${nomeDe(p)} · Nv. ${p.level} · IV ${porcento(p.ivs)}%`

function useSorteios() {
  return useQuery({ queryKey: CHAVE, queryFn: lerSorteiosDeIv, enabled: servidorAtivo(), staleTime: 60_000 })
}

/** Durante a caçada, credita antes o que ja foi lutado com os IVs antigos. */
async function salvarCacada() {
  if (useGameStateStore.getState().currentMapId) await liquidar()
}

function Comparacao({ poke, sorteio }: { poke: PokeInstance; sorteio: SorteioDeIv }) {
  const acao = useAcaoPendente()
  const queryClient = useQueryClient()
  const resolver = async (aceitar: boolean) => {
    if (aceitar) await salvarCacada()
    await pedirAcao({ tipo: 'resolverIvs', pokeUid: poke.uid, aceitar }, () => false)
    // Tambem em erro: outra aba pode ter resolvido antes.
    await queryClient.invalidateQueries({ queryKey: CHAVE })
  }
  const antes = porcento(poke.ivs)
  const depois = porcento(sorteio.ivs)
  return (
    <GameCard className="sorteio-ivs">
      <b className="block">{`IVs novos para ${nomeDe(poke)}`}</b>
      <table>
        <thead><tr><th scope="col">IV</th><th scope="col">Antigo</th><th scope="col">Novo</th></tr></thead>
        <tbody>
          {LINHAS.map(([chave, nome]) => {
            const dif = sorteio.ivs[chave] - poke.ivs[chave]
            return (
              <tr key={chave} data-dif={Math.sign(dif)}>
                <th scope="row">{nome}</th>
                <td>{poke.ivs[chave]}</td>
                <td>{sorteio.ivs[chave]} <small>{dif > 0 ? `▲${dif}` : dif < 0 ? `▼${-dif}` : '='}</small></td>
              </tr>
            )
          })}
        </tbody>
        <tfoot><tr data-dif={Math.sign(depois - antes)}><th scope="row">Média</th><td>{antes}%</td><td>{depois}%</td></tr></tfoot>
      </table>
      <div className="flex flex-wrap gap-[.4em]">
        <GameButton variant="primary" disabled={acao.pendingKey != null} carregando={acao.isPending('novos')}
          onClick={() => void acao.run('novos', () => resolver(true))}>Ficar com os novos</GameButton>
        <GameButton disabled={acao.pendingKey != null} carregando={acao.isPending('antigos')}
          onClick={() => void acao.run('antigos', () => resolver(false))}>Manter os antigos</GameButton>
      </div>
    </GameCard>
  )
}

/** Escolhas em aberto, no topo da aba Itens. Vazio na maior parte do tempo. */
export function SorteiosDeIvsEsperando() {
  const { data } = useSorteios()
  return data?.length ? <ListaDeSorteios sorteios={data} /> : null
}

function ListaDeSorteios({ sorteios }: { sorteios: SorteioDeIv[] }) {
  useMochila()
  const team = useGameStateStore((s) => s.team)
  const bag = useGameStateStore((s) => s.bagPokes)
  return sorteios.map((s) => {
    // POKE anunciado ou vendido com o sorteio em aberto: nao ha o que comparar.
    const poke = [...team, ...bag].find((p) => p.uid === s.pokeUid)
    return poke ? <Comparacao key={s.pokeUid} poke={poke} sorteio={s} /> : null
  })
}

/** Na ficha da Estrela: em quem usar. */
export function UsarEstrela() {
  const { carregada } = useMochila()
  const team = useGameStateStore((s) => s.team)
  const bag = useGameStateStore((s) => s.bagPokes)
  const trancada = useGameStateStore((s) => Boolean(s.lockedItems[ESTRELA_DE_NATAL]))
  const { data } = useSorteios()
  const [uid, setUid] = useState('')
  const acao = useAcaoPendente()
  const queryClient = useQueryClient()
  const esperando = new Set(data?.map((s) => s.pokeUid))
  const livres = (lista: PokeInstance[]) => lista.filter((p) => !esperando.has(p.uid))
  const daEquipe = livres(team)
  const daMochila = livres(bag)
  const escolhido = [...daEquipe, ...daMochila].some((p) => p.uid === uid)

  const sortear = async () => {
    await salvarCacada()
    await pedirAcao({ tipo: 'sortearIvs', pokeUid: uid }, () => false)
    await queryClient.invalidateQueries({ queryKey: CHAVE })
  }
  return (
    <div className="flex flex-col gap-[.4em]">
      <label className="flex flex-col gap-[.2em] text-[.78em] text-menu-ink">
        Qual POKE vai ter os IVs sorteados?
        <GameSelect aria-label="POKE que vai ter os IVs sorteados" value={escolhido ? uid : ''} onChange={(e) => setUid(e.target.value)}>
          <option value="">{carregada ? 'Escolha um POKE' : 'Carregando…'}</option>
          {daEquipe.length > 0 && <optgroup label="Equipe">{daEquipe.map((p) => <option key={p.uid} value={p.uid}>{rotulo(p)}</option>)}</optgroup>}
          {daMochila.length > 0 && <optgroup label="Mochila">{daMochila.map((p) => <option key={p.uid} value={p.uid}>{rotulo(p)}</option>)}</optgroup>}
        </GameSelect>
      </label>
      <p className="text-[.75em] text-menu-muted">
        {trancada ? 'Destranque a Estrela para usar.' : 'Gasta 1 Estrela. Depois do sorteio, você escolhe entre os IVs novos e os antigos.'}
      </p>
      <GameButton block variant="primary" disabled={!escolhido || trancada || acao.pendingKey != null}
        carregando={acao.isPending('sortear')} onClick={() => void acao.run('sortear', sortear)}>
        Sortear IVs
      </GameButton>
    </div>
  )
}
