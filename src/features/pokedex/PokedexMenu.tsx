// Pokedex: toda especie registrada no jogo, independente de o jogador ja ter
// possuido uma. Status base, learnset completo, em quais hunts aparece, e um
// contador de abates por especie.
//
// Correcao da auditoria (item 8): clicar no card SO expande. Antes o mesmo
// clique expandia o card E abria o modal de perfil, que cobria justamente o
// detalhe que tinha acabado de abrir. Abrir o perfil agora e um botao explicito
// dentro do detalhe.
import { useCallback, useMemo, useState } from 'react'
import { JourneyPokeArt } from '@/components/game/JourneyPokeArt'
import {
  SPECIES, createPokeInstance, SPECIAL_EVOLUTION_LEVEL, SPECIAL_EVOLUTION_STONE_COUNT,
  type Species,
} from '@/data/pokes'
import { stoneName } from '@/data/stones'
import { evolutionStoneRequirement } from '@/engine/systems/progressionSystem'
import { traitsDaEspecie, nomeDaTrait } from '@/data/traits'
import { especieCombina, palavrasDaBusca } from '@/data/buscaDeEspecies'
import { descricaoDaTrait, motivoSemEfeito } from '@/data/traitInfo'
import { GROWTH_LABEL } from '@/data/statLabels'
import { verbeteDoStat } from '@/data/glossario'
// Preview da Pokedex nao e simulacao: usa uma sequencia DERIVADA do id da
// especie em vez da do mundo. Consumir a sequencia principal pra desenhar um
// cartao dessincronizaria o replay que o servidor verifica (Fase D) — e de
// quebra, assim o mesmo POKE aparece igual toda vez que o cartao abre.
import { deriveRng } from '@/core/rng'
import { getAbility } from '@/data/abilities'
import { MAPS } from '@/data/maps'
import type { HuntMapDef } from '@/data/huntTypes'
import { getEncounter } from '@/data/enemies'
import { regionOfSpecies, REGION_LABEL, type Region } from '@/data/regions'
import { useGameStateStore, type PokedexKillCount } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { useDeviceMode, useUiStore } from '@/stores/uiStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { TypeChip } from '@/components/shared/TypeChip'
import { DescricaoDaEspecie } from '@/components/shared/DescricaoDaEspecie'
import { Explicacao, Palavra } from '@/components/shared/Explicacao'
import { TypeWeaknessSection } from '@/components/shared/TypeWeaknessSection'
import { GameButton, GameInput, PilulasDeFiltro, SegmentedTabs, StickyHeader } from '@/components/game/controls'
import { FolhaDeDetalhe } from '@/components/celular/FolhaDeDetalhe'
import { LinhaDeGolpe } from '@/components/celular/LinhaDeGolpe'
import { useRevelacaoIncremental } from '@/components/game/Paginacao'
import { focusHunt } from '@/features/hunt/HuntMenu'
import { salasEspeciaisDaEspecie } from '@/data/atlasDosBiomas'

// Instancia so-pra-exibicao do botao "Ver perfil completo": uma especie sozinha
// (sem poke possuido) nao alimenta o modal de perfil, que espera uma instancia
// real (nivel/HP/EXP/IVs/raridade). Deterministica e fixa, puramente visual —
// nunca entra em bagPokes/team e nunca e salva.
const DEX_PREVIEW_LEVEL = 50
const DEX_PREVIEW_IVS = { hp: 31, atkFis: 31, atkEsp: 31, def: 31, defEsp: 31, speed: 31 }

// O campo `description` de cada especie e texto da planilha tipo "Pokedex Nº4 -
// tipo FIRE." — o dado gerado nao tem um campo numerico de dex separado, entao
// esse e o unico lugar onde esse numero vive. Usado so pra uma ordem de
// listagem estavel/familiar.
function dexNumber(species: Species): number {
  const match = /N[ºo]\s*(\d+)/.exec(species.description || '')
  return match ? parseInt(match[1], 10) : 99999
}

// Toda hunt (Johto/Kanto/BOSS) cujo enemyPool pode spawnar essa especie —
// exclui os espelhos do Modo Pesadelo (prefixo `nightmare_`), que sao as mesmas
// hunts em nivel maior, nao um local distinto; hunts BOSS ficam, ja que sao a
// UNICA fonte de um lendario.
function huntsForSpecies(speciesId: string): HuntMapDef[] {
  return Object.values(MAPS).filter((map) => {
    if (map.id.startsWith('nightmare_')) return false
    return map.enemyPool.some((encId) => {
      const enc = getEncounter(encId)
      return enc != null && enc.speciesId === speciesId
    })
  })
}

// Recebe o slice `pokedexKills` ja assinado por selector, em vez do store
// inteiro: chamar getState()
// no meio do render leria o valor certo mas NAO re-renderizaria quando um abate
// novo chegasse.
function killCountFrom(kills: Record<string, PokedexKillCount>, speciesId: string, shinyOnly: boolean): number {
  const entry = kills[speciesId]
  if (!entry) return 0
  return shinyOnly ? entry.shiny : entry.normal + entry.shiny
}

/** De quem esta especie EVOLUI. Derivado, porque o dado so aponta pra frente. */
function evoluiDe(speciesId: string): Species | null {
  return Object.values(SPECIES).find((s) => s.evolvesTo === speciesId
    || s.evolutionOptions?.some((o) => o.to === speciesId)) ?? null
}

/**
 * A condicao de evolucao, em texto.
 *
 * Sao DUAS regras neste jogo, e a segunda nao existe em lugar nenhum da tela
 * hoje: alem da evolucao por nivel normal (`evolvesAtLevel`), as 9 especies que
 * nos jogos reais evoluiam por TROCA usam Nivel 80 + pedras do tipo primario
 * (ver o patch de SPECIAL_EVOLUTIONS em data/pokes.ts). Quem tem um Kadabra Nv75
 * nao tinha como saber que faltava juntar pedra.
 */
function condicaoDeEvolucao(species: Species): string | null {
  if (!species.evolvesTo || species.evolvesAtLevel == null) return null
  if (species.isSpecialEvolution) {
    return `Nível ${SPECIAL_EVOLUTION_LEVEL} + ${SPECIAL_EVOLUTION_STONE_COUNT} ${stoneName(evolutionStoneRequirement(species)?.type ?? species.type)}`
  }
  return `Nível ${species.evolvesAtLevel}`
}

/** A linha evolutiva inteira, do primeiro estagio ao ultimo. */
function linhaEvolutiva(species: Species): Species[] {
  let raiz = species
  // Guarda de ciclo: o dado e hand-patched (SPECIAL_EVOLUTIONS) e um dia pode
  // ganhar um A->B->A por engano. Sem o teto isso trava a tela inteira.
  for (let i = 0; i < 10; i++) {
    const anterior = evoluiDe(raiz.id)
    if (!anterior || anterior.id === species.id) break
    raiz = anterior
  }
  const linha = [raiz]
  for (let i = 0; i < 10; i++) {
    const proximo = linha[linha.length - 1].evolvesTo
    if (!proximo || !SPECIES[proximo] || linha.some((s) => s.id === proximo)) break
    linha.push(SPECIES[proximo])
  }
  return linha
}

const BASE_STAT_ROWS = [
  ['HP', 'hp'], ['Atk Fis', 'atkFis'], ['Atk Esp', 'atkEsp'],
  ['Defesa', 'def'], ['Def Esp', 'defEsp'], ['Velocidade', 'speed'],
] as const

function SpeciesDetail({ species }: { species: Species }) {
  const emPe = useDeviceMode().mode === 'compacto'
  const hunts = huntsForSpecies(species.id)
  const especiais = salasEspeciaisDaEspecie(species.id)
  const openScreen = useUiStore((s) => s.openScreen)
  const showProfile = usePokeProfileStore((s) => s.showProfile)
  const linha = linhaEvolutiva(species)
  const anterior = evoluiDe(species.id)
  const traits = traitsDaEspecie(species.id)
  const bst = BASE_STAT_ROWS.reduce((soma, [, key]) => soma + species.base[key], 0)

  const moves = species.abilities
    .map((entry) => ({ entry, ability: getAbility(entry.key) }))
    .filter((r): r is { entry: typeof r.entry; ability: NonNullable<typeof r.ability> } => r.ability != null)
    .sort((a, b) => a.entry.levelReq - b.entry.levelReq)

  // Sem instancia especifica na Pokedex (visao so-de-especie) — aproxima a
  // categoria do golpe AoE dinamico pelos stats BASE da especie, em vez dos de
  // uma instancia real.
  const categoriaDoGolpe = (categoria: string) => {
    if (categoria === 'status') return 'Status'
    const fisico = categoria === 'dynamic' ? species.base.atkFis >= species.base.atkEsp : categoria === 'physical'
    return fisico ? 'Físico' : 'Especial'
  }

  // No celular em pé abre a ficha: é o que se vem procurar, e a lista de golpes
  // empurrava a resposta para o fim da rolagem.
  const ondeEncontrar = (
    <div>
      <div className="mb-[.4em] font-medium">Onde encontrar</div>
      {hunts.length === 0 ? (
        <span className="text-[.8em] text-menu-muted">
          {especiais.length > 0
            ? 'Não aparece nas salas comuns: só nas salas especiais abaixo.'
            : anterior
              ? `Não aparece em caçada: evolua ${anterior.name} para conseguir. A evolução já registra na Pokédex.`
              : 'Nenhuma hunt conhecida ainda.'}
        </span>
      ) : (
        <div className="flex flex-wrap gap-[.4em]">
          {hunts.map((map) => (
            <GameButton
              key={map.id}
              onClick={(e) => {
                e.stopPropagation()
                focusHunt(map)
                openScreen('hunts')
              }}
            >
              {map.name} (Lv {map.levelRange[0]}-{map.levelRange[1]})
            </GameButton>
          ))}
        </div>
      )}
      {/* SALAS ESPECIAIS (onda 2): elas nao estao no `enemyPool` das hunts
          (de proposito, ver huntSpawnOverrides#montarHunt), entao a lista de
          cima nunca as mostraria. Eevee, Porygon e os iniciais de Kanto so
          nascem nelas. */}
      {especiais.length > 0 && (
        <div className="mt-[.5em] flex flex-col gap-[.25em] text-[.8em]">
          <span className="font-medium text-amber-200">✨ Salas especiais</span>
          {especiais.map(({ sala, bioma }) => (
            <span key={sala.sala.chave}>
              <b>{sala.sala.nome}</b>
              <span className="text-menu-muted">
                {' '}— sala rara do bioma {bioma.nome}
                {sala.sala.estagioMinimo > 1 ? `, a partir do estágio ${sala.sala.estagioMinimo}` : ''}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <div className="flex flex-col gap-[.55em] border-t border-menu-line p-[.55em]">
      <DescricaoDaEspecie speciesId={species.id} />
      {emPe && ondeEncontrar}
      <div>
        <div className="mb-[.4em] font-medium">Ficha</div>
        <div className="grid grid-cols-2 gap-[.4em] sm:grid-cols-3">
          {([
            ['Pokédex', `#${dexNumber(species)}`],
            ['Total base', String(bst)],
            ['EXP base', String(species.baseExp)],
            ['Curva de EXP', GROWTH_LABEL[species.growthCurve] ?? species.growthCurve],
            // `catchRate` e 0-255 e nao significa nada pro jogador nessa escala.
            // Convertido pra rotulo, que e o que ele usa pra decidir bola.
            ['Captura', `${species.catchRate}/255`],
            ['Região', REGION_LABEL[regionOfSpecies(species.id)] ?? '—'],
          ] as const).map(([label, valor]) => (
            <div key={label} className="flex justify-between rounded-[.4em] border border-menu-line bg-menu-paper px-[.5em] py-[.35em] text-[.8em]">
              <span className="text-menu-muted">{label}</span>
              <b className="min-w-0 truncate pl-[.3em] font-medium">{valor}</b>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-[.4em] font-medium">Evolução</div>
        {linha.length === 1 ? (
          <span className="text-[.8em] text-menu-muted">Não evolui e não vem de nenhuma evolução.</span>
        ) : (
          <div className="flex flex-col gap-[.3em] text-[.8em]">
            {linha.map((etapa, i) => {
              const condicao = condicaoDeEvolucao(etapa)
              const proximo = etapa.evolvesTo ? SPECIES[etapa.evolvesTo] : null
              const atual = etapa.id === species.id
              return (
                <div key={etapa.id} className="flex flex-wrap items-center gap-[.35em]">
                  <span className={atual ? 'font-medium text-menu-ink' : 'text-menu-muted'}>
                    {i + 1}. {etapa.name}{atual && ' (este)'}
                  </span>
                  {proximo && condicao && (
                    <>
                      <span className="text-menu-muted">→</span>
                      <span className="text-menu-muted">{proximo.name}</span>
                      <span className={etapa.isSpecialEvolution ? 'text-warn' : 'text-menu-muted'}>({condicao})</span>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {traits && (
        <div>
          <div className="mb-[.4em] font-medium">
            <Palavra verbete="habilidade">Habilidades</Palavra> possíveis
          </div>
          {/* So o NOME fica na ficha (pedido do dono, 16/10/2026): a descricao
              virou bolha, aberta com o mouse em cima ou com um toque. A ficha
              ficava longa com tres paragrafos de habilidade antes dos status. */}
          <div className="flex flex-wrap gap-[.35em] text-[.8em]">
            {[...traits.normais.map((k) => [k, false] as const), ...(traits.oculta ? [[traits.oculta, true] as const] : [])]
              .map(([chave, oculta]) => {
                const nome = nomeDaTrait(chave) ?? chave
                const semEfeito = Boolean(motivoSemEfeito(chave))
                return (
                  <Explicacao
                    key={chave}
                    rotulo={`${nome}: ver o que faz`}
                    classeDoConteudo="max-w-[18em]"
                    conteudo={
                      <span className="flex flex-col gap-[.25em]">
                        <b>{nome}{oculta ? ' (oculta)' : ''}</b>
                        <span>{descricaoDaTrait(chave)}</span>
                        {semEfeito && <span className="text-amber-500">Sem efeito neste jogo.</span>}
                      </span>
                    }
                  >
                    <span
                      className={`inline-flex cursor-help items-center gap-[.3em] rounded-[.4em] border border-menu-line bg-menu-paper px-[.5em] py-[.25em] ${semEfeito ? 'opacity-60' : ''}`}
                    >
                      <b className="font-medium">{nome}</b>
                      {oculta && <span className="text-[.85em] text-amber-400">oculta</span>}
                      <span aria-hidden className="text-menu-muted">ⓘ</span>
                    </span>
                  </Explicacao>
                )
              })}
          </div>
        </div>
      )}

      <div>
        <div className="mb-[.4em] flex items-baseline justify-between font-medium">
          <span>Status base</span>
          <span className="text-[.85em]"><span className="font-normal text-menu-muted">Total base</span> <b>{bst}</b></span>
        </div>
        <div className="grid grid-cols-3 gap-[.4em]">
          {BASE_STAT_ROWS.map(([label, key]) => (
            <div key={key} className="flex justify-between rounded-[.4em] border border-menu-line bg-menu-paper px-[.5em] py-[.35em] text-[.8em]">
              <Palavra verbete={verbeteDoStat(key)} className="text-menu-muted">{label}</Palavra>
              <b className="font-medium">{species.base[key]}</b>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-[.4em] font-medium">Fraquezas e resistências</div>
        <TypeWeaknessSection species={species} />
      </div>

      <div>
        <div className="mb-[.4em] font-medium">Golpes aprendidos</div>
        {emPe ? (
          <ul>
            {moves.map(({ entry, ability }) => (
              <LinhaDeGolpe key={`${species.id}-${entry.key}`} ability={ability} nivel={entry.levelReq} categoria={categoriaDoGolpe(ability.category)} />
            ))}
          </ul>
        ) : (
        <div className="journey-dex-moves overflow-x-auto rounded-[.4em] border border-menu-line text-[.8em]">
          <div className="grid grid-cols-[2.4em_1fr_3.4em_4em_3em_3em_2.4em] gap-[.4em] border-b border-menu-line bg-menu-wash/60 px-[.5em] py-[.3em] font-medium">
            <span>Nv</span><span>Golpe</span><span>Tipo</span><span>Cat.</span><span>Dano</span><span>Prec.</span><span>AOE</span>
          </div>
          <div className="max-h-[16em] overflow-y-auto">
            {moves.map(({ entry, ability }) => {
              return (
                <div
                  key={entry.key}
                  className="grid grid-cols-[2.4em_1fr_3.4em_4em_3em_3em_2.4em] items-center gap-[.4em] border-b border-menu-line px-[.5em] py-[.3em] last:border-b-0"
                >
                  <span className="text-menu-muted">{entry.levelReq}</span>
                  <span className="truncate">{ability.name}</span>
                  <span><TypeChip type={ability.type} /></span>
                  <span className="text-menu-muted">{categoriaDoGolpe(ability.category)}</span>
                  <span>{ability.power > 0 ? ability.power : '—'}</span>
                  {/* Mesma regra da ficha do POKE: precisao so pra golpe de
                      dano, e em amarelo quando erra. */}
                  <span className={ability.power > 0 && (ability.accuracy ?? 100) < 100 ? 'text-warn' : 'text-menu-muted'}>
                    {ability.power > 0 ? `${ability.accuracy ?? 100}%` : '—'}
                  </span>
                  <span className="text-menu-muted">{ability.target === 'aoe' ? '✓' : '—'}</span>
                </div>
              )
            })}
          </div>
        </div>
        )}
      </div>

      {!emPe && ondeEncontrar}

      <GameButton
        variant="primary"
        className="self-start"
        onClick={(e) => {
          e.stopPropagation()
          showProfile(
            createPokeInstance(deriveRng(0, species.id), species.id, DEX_PREVIEW_LEVEL, {
              ivs: DEX_PREVIEW_IVS,
              rarity: 'comum',
            }),
            species,
          )
        }}
      >
        Ver perfil completo
      </GameButton>
    </div>
  )
}

// "Continente" era um escopo so, e a regiao vinha da hunt em que o jogador
// estava. Hunt deixou de ter regiao (as hunts sao biomas tematicos agora, ver
// data/biomas.ts), entao a regiao virou escolha explicita. A ESPECIE continua
// tendo regiao — e o numero da Pokedex, ver data/regions.ts.
//
// Abas e filtro sao coisas diferentes (pendencias da auditoria dos menus,
// 26/11/2026): a aba escolhe DE ONDE vem a lista (Pokedex inteira ou a hunt
// atual); a regiao so estreita a Pokedex inteira, em pilulas abaixo, na ordem
// do numero (Kanto antes de Johto).
type Escopo = 'tudo' | 'hunt'
type FiltroDeRegiao = 'todas' | Region

const ESCOPOS: { value: Escopo; label: string }[] = [
  { value: 'tudo', label: 'Pokédex' },
  { value: 'hunt', label: 'Hunt Atual' },
]

const FILTROS_DE_REGIAO: { value: FiltroDeRegiao; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'kanto', label: 'Kanto' },
  { value: 'johto', label: 'Johto' },
]

/** Ids das especies que podem aparecer numa hunt. */
function especiesDaHunt(map: HuntMapDef): Set<string> {
  const ids = new Set<string>()
  for (const encId of map.enemyPool) {
    const enc = getEncounter(encId)
    if (enc) ids.add(enc.speciesId)
  }
  return ids
}

export function PokedexMenu() {
  const pokedexKills = useGameStateStore((s) => s.pokedexKills)
  // A hunt em que o jogador esta AGORA. No Hospital nao ha nenhuma — o escopo
  // "Hunt Atual" fica desabilitado em vez de mostrar uma lista vazia sem dizer
  // por que.
  const mapaAtual = useWorldStore((w) => w.mapDef)
  const [search, setSearch] = useState('')
  const [escopo, setEscopo] = useState<Escopo>('tudo')
  const [expandedSpeciesId, setExpandedSpeciesId] = useState<string | null>(null)
  const [shinyView, setShinyView] = useState(false)
  const [filtroDeRegiao, setFiltroDeRegiao] = useState<FiltroDeRegiao>('todas')

  const allSpecies = useMemo(
    () => Object.values(SPECIES).sort((a, b) => dexNumber(a) - dexNumber(b)),
    [],
  )

  const escopoAtivo: Escopo = escopo === 'hunt' && !mapaAtual ? 'tudo' : escopo
  const regiaoAtual: Region | null = escopoAtivo === 'tudo' && filtroDeRegiao !== 'todas' ? filtroDeRegiao : null

  const visible = useMemo(() => {
    const palavras = palavrasDaBusca(search)
    const doEscopo = (() => {
      if (escopoAtivo === 'hunt' && mapaAtual) {
        const ids = especiesDaHunt(mapaAtual)
        return allSpecies.filter((s) => ids.has(s.id))
      }
      if (regiaoAtual) {
        return allSpecies.filter((s) => regionOfSpecies(s.id) === regiaoAtual)
      }
      return allSpecies
    })()
    return palavras.length ? doEscopo.filter((s) => especieCombina(s.id, palavras)) : doEscopo
  }, [allSpecies, search, escopoAtivo, mapaAtual, regiaoAtual])
  const revelacao = useRevelacaoIncremental(visible, visible, 48)
  // A ficha mostra a especie escolhida mesmo que ela nao esteja na lista (as
  // setas saem do filtro de proposito, ver `navegar`). Digitar na busca e o que
  // reconcilia: ver `aoDigitarBusca`.
  // No celular em pé a ficha é uma folha: só abre quando alguém toca numa espécie.
  const emPe = useDeviceMode().mode === 'compacto'
  const selected = (expandedSpeciesId ? SPECIES[expandedSpeciesId] : undefined) ?? (emPe ? undefined : visible[0])
  const fecharFicha = useCallback(() => setExpandedSpeciesId(null), [])
  // As setas andam pela Pokedex INTEIRA, na ordem do numero, e nao pelo que o
  // filtro deixou visivel: buscar "char" e apertar → tem que ir para a proxima
  // especie da Pokedex, nao para a proxima que contem "char".
  function navegar(delta: number) {
    if (!selected) return
    const index = allSpecies.findIndex((species) => species.id === selected.id)
    setExpandedSpeciesId(allSpecies[(index + delta + allSpecies.length) % allSpecies.length].id)
  }

  // Digitar mexe no filtro, e a ficha nunca fica numa especie que a NOVA busca
  // esconde: se a escolhida nao casa mais, solta a escolha e a ficha cai na
  // primeira da lista. So as setas podem sair do filtro.
  function aoDigitarBusca(valor: string) {
    setSearch(valor)
    const palavras = palavrasDaBusca(valor)
    if (palavras.length && selected && !especieCombina(selected.id, palavras)) setExpandedSpeciesId(null)
  }

  // Em pé, aba e região viram uma fileira só: as duas respondem "quais espécies".
  const recorte = escopoAtivo === 'hunt' ? 'hunt' : filtroDeRegiao
  const recortes: { value: FiltroDeRegiao | 'hunt'; label: string; contagem?: number }[] = [
    ...FILTROS_DE_REGIAO, ...(mapaAtual ? [{ value: 'hunt' as const, label: 'Hunt Atual' }] : []),
  ].map((r) => (r.value === recorte ? { ...r, contagem: visible.length } : r))
  const cabecaDaFicha = selected && (
    <div className="journey-research-heading">
      <GameButton variant="secondary" className="journey-dex-seta" aria-label="← Anterior" title="Pokémon anterior" onClick={() => navegar(-1)}>←</GameButton>
      <JourneyPokeArt species={selected} />
      <div><small>#{String(dexNumber(selected)).padStart(3, '0')}</small><h3>{selected.name}</h3><TypeChip type={selected.type} /> {selected.type2 && <TypeChip type={selected.type2} />}</div>
      <GameButton variant="secondary" className="journey-dex-seta" aria-label="Próximo →" title="Próximo Pokémon" onClick={() => navegar(1)}>→</GameButton>
    </div>
  )

  return (
    <div className="flex flex-col gap-[.3em]" data-encaixe={emPe || undefined}>
      <StickyHeader>
        {/* Busca na mesma linha dos filtros (10/12/2026): em linha propria o
            cabecalho comia quase um terco da tela do celular. */}
        <div className="flex flex-wrap items-center gap-[.4em]">
          <GameInput
            className="min-w-[6em] flex-[1_1_7em]"
            placeholder="Nome, tipo, habilidade, golpe..."
            aria-label="Buscar Pokémon"
            value={search}
            onChange={(e) => aoDigitarBusca(e.target.value)}
          />
          <GameButton aria-pressed={shinyView} title="Mostrar só as vitórias shiny" onClick={() => setShinyView((v) => !v)}>
            ✨ Shiny
          </GameButton>
          {!emPe && <><SegmentedTabs
            value={escopoAtivo}
            onChange={setEscopo}
            options={ESCOPOS.map((e) => (
              e.value === 'hunt' && !mapaAtual ? { ...e, label: 'Hunt Atual (fora)' } : e
            ))}
          />
          <span className="text-[.75em] text-menu-muted">
            {escopoAtivo === 'hunt' && mapaAtual && `${mapaAtual.name} · ${visible.length}`}
            {regiaoAtual && `${REGION_LABEL[regiaoAtual]} · ${visible.length}`}
            {escopoAtivo === 'tudo' && !regiaoAtual && `${visible.length} espécies`}
          </span></>}
        </div>
        {emPe && (
          <PilulasDeFiltro rotulo="Quais espécies" value={recorte} options={recortes}
            onChange={(r) => { setEscopo(r === 'hunt' ? 'hunt' : 'tudo'); if (r !== 'hunt') setFiltroDeRegiao(r) }} />
        )}
        {!emPe && escopoAtivo === 'tudo' && (
          <PilulasDeFiltro rotulo="Região" value={filtroDeRegiao} onChange={setFiltroDeRegiao} options={FILTROS_DE_REGIAO} />
        )}
      </StickyHeader>

      {visible.length === 0 && <p className="text-menu-muted">Nenhum Pokémon encontrado.</p>}

      <div className="journey-dex-workspace">
      <div className="journey-dex-grid" role="group" aria-label="Espécies da Pokédex" ref={revelacao.containerRef} onScroll={revelacao.aoRolar}>
      {revelacao.mostrados.map((species) => {
        const kills = killCountFrom(pokedexKills, species.id, shinyView)
        const expanded = selected?.id === species.id

        return (
            <button key={species.id} type="button" aria-label={`Selecionar ${species.name}`} aria-pressed={expanded}
              onClick={() => setExpandedSpeciesId(species.id)}
              className="journey-dex-choice"
            >
              <PokeSwatch species={species} size={2.4} />
              {/* Nome numa linha so (reticencias) e tipos na de baixo: com a quebra
                  livre, nome comprido empurrava os tipos e os cards saiam com
                  alturas diferentes, desalinhando a grade. */}
              <div className="min-w-0 flex-1">
                <div className="journey-dex-nome">
                  <span className="text-menu-muted">#{dexNumber(species)}</span>{' '}
                  <span className="font-medium">{species.name}</span>
                </div>
                <div className="journey-dex-tipos">
                  <TypeChip type={species.type} />
                  {species.type2 && <TypeChip type={species.type2} />}
                </div>
              </div>
              <span className="shrink-0 text-[.8em] text-menu-muted">
                {shinyView ? `✨ ${kills}` : `Vitórias: ${kills}`}
              </span>
            </button>
        )
      })}
      </div>
      {selected && !emPe && <section className="journey-dex-focus" aria-label={`Ficha de ${selected.name}`}>
        {cabecaDaFicha}
        <SpeciesDetail species={selected} />
      </section>}
      </div>
      {emPe && (
        <FolhaDeDetalhe winKey="ficha-dex" titulo={selected?.name ?? ''} aberta={selected != null} onFechar={fecharFicha}>
          {cabecaDaFicha}
          {selected && <SpeciesDetail key={selected.id} species={selected} />}
        </FolhaDeDetalhe>
      )}
    </div>
  )
}
