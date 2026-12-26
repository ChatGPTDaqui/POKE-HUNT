// Hunts: abas de continente, busca, filtro de elemento, e um card por local.
//
// O tooltip `?` que duplicava a lista de especies foi removido (item 7 da
// auditoria): a MESMA lista aparecia em duas superficies, e a versao expandida
// no card e a que da pra ler com calma e rolar.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CaretRight, ListBullets, MapTrifold } from '@phosphor-icons/react'
import { JornadaDoTreinador } from './JornadaDoTreinador'
import { MapaDoMundo } from './MapaDoMundo'
import { PONTOS_DO_MAPA, type IdDoPonto, type PontoDoMapa } from '@/data/mapaDoMundo'
import { aindaNaRota46 } from '@/data/primeirosPassos'
import { textoDoRequisito } from '@/data/desbloqueios'
import { usePassoQueTranca } from '@/features/primeirosPassos/useDesbloqueio'
import { TRAINING_MAP_ID } from '@/data/trainingDummy'
import { pedirAcao } from '@/data/remote/autoridade'
// `MAPS` guarda HuntMapDef (a definicao crua). `MapDef` e a forma RESOLVIDA que
// getMap() devolve (collisionGrid ja aplicado/anulado, respawnDelay ja
// multiplicado) — so o unlockMap do engine exige essa forma, por isso a chamada
// de getMap() abaixo em vez de repassar o objeto cru.
import { MAPS, getMap } from '@/data/maps'
import {
  BIOMA_POR_CHAVE, GRUPOS_INICIAIS, SUB_BIOMA_POR_CHAVE, grupoLiberado,
  type SubBiomaDef,
} from '@/data/biomas'
import { parseEstagioId, parseEstagioIdOuEspelho, quantidadeDeSalas } from '@/data/estagios'
import { bloqueioDoEstagio, bloqueioDoLance, type ProgressoPorBioma } from '@/data/progressoDeBioma'
import { LANCE_MAP_ID } from '@/data/nightmareMaps'
import { MapaDeBiomas, TrilhaDoBioma } from './TrilhaDeEstagios'
import { POOL_POR_SALA, STARTER_HUNT_ID } from '@/data/huntSpawnOverrides'
import { contextoDeSpawn, distribuicaoDeSala } from '@/engine/systems/salaSystem'
import type { HuntMapDef } from '@/data/huntTypes'
import { getEncounter } from '@/data/enemies'
import { SPECIES, type Species } from '@/data/pokes'
import { colorForType, TYPE_COLORS } from '@/data/typeColors'
import type { ElementType } from '@/data/generated/types'
import { unlockMap } from '@/engine/systems/economySystem'
import { controller } from '@/engine/controller'
import { useGameStateStore } from '@/stores/gameStateStore'
import { deviceModeDe, useDeviceMode, useUiStore } from '@/stores/uiStore'
import { useWorldStore } from '@/stores/worldStore'
import { useToastStore } from '@/stores/toastStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { LinhaDeEspecie } from './LinhaDeEspecie'
import { GameButton, GameCard, GameInput, GameSelect, SectionLabel, SegmentedTabs, StickyHeader } from '@/components/game/controls'
import { Explicacao } from '@/components/shared/Explicacao'
import { GinasiosMenu } from '@/features/ginasios/GinasiosMenu'
import { IconeDeGinasio } from '@/features/ginasios/IconeDeGinasio'
import { FolhaDeDetalhe } from '@/components/celular/FolhaDeDetalhe'
import { cn } from '@/lib/utils'
// As abas do menu de hunts. `continent` deixou de ser regiao e virou o grupo de
// gate; com a PH-432 sobraram DOIS (ver data/biomas.ts): o que nasce aberto e o
// Modo Pesadelo, que sai do Campeao Lance.
const CONTINENT_LABELS: Record<string, string> = {
  biomas: "Mundo",
  nightmare: "Modo Pesadelo",
}
// Ginasios (23/10/2026, pedido do dono): aba da Hunt, depois dos grupos de mapa.
const ABA_GINASIOS = 'ginasios'
const TYPE_LIST = (Object.keys(TYPE_COLORS) as ElementType[]).sort()
const fmt = new Intl.NumberFormat('pt-BR')

/**
 * Mensagem de bloqueio do gate de estagio (PH-430).
 *
 * ELA ENCOLHEU PORQUE A REGRA ENCOLHEU. Ate a PH-429 esta funcao espelhava a
 * do servidor a mao — cada lado montava o indice na ordem dos biomas, olhava a
 * faixa certa do progresso e escrevia a MESMA string, com um comentario em
 * cada arquivo pedindo que ninguem os deixasse divergir. Agora as duas pontas
 * chamam `bloqueioDoEstagio` (data/progressoDeBioma.ts), que e um modulo puro
 * e importavel dos dois lados: a regra e o texto passaram a ter uma fonte so.
 */
function bloqueioDeBiomaClient(mapId: string, progresso: ProgressoPorBioma): string | null {
  // PH-432: o Campeao Lance tem gate proprio — progresso 5 nos 12 biomas.
  if (mapId === LANCE_MAP_ID) return bloqueioDoLance(progresso)
  // PH-523: parser PERMISSIVO — o espelho do Modo Pesadelo passa pelo MESMO
  // gate sequencial do Mundo, so que contra o progresso PROPRIO dele
  // (`doMapa.pesadelo`, ver `progressoDeBioma.ts`).
  const doMapa = parseEstagioIdOuEspelho(mapId)
  // Hunt sem estagio (inicial, BOSS, Lance) nao passa por este gate.
  if (!doMapa) return null
  return bloqueioDoEstagio(progresso, doMapa.bioma, doMapa.estagio, doMapa.pesadelo)
}

/**
 * Entra na hunt. De dentro de outra cacada, conta os mesmos 3 s do Hospital:
 * trocar de hunt na hora tirava o POKE de uma luta perdida sem custo.
 */
async function entrarNaHunt(map: HuntMapDef): Promise<void> {
  const atual = useWorldStore.getState().mapDef
  if (atual && !atual.encarada) {
    useUiStore.getState().closeScreen()
    useUiStore.getState().iniciarViagemPara({
      chamada: 'Viajando para',
      titulo: map.name,
      subtitulo: `Lv ${map.levelRange[0]}-${map.levelRange[1]}`,
      arte: map.bg?.image ?? null,
      corDeFundo: map.bg?.primary ?? '#0b0b12',
      aoChegar: () => { void controller.enterMap(map.id) },
    })
    return
  }
  if (await controller.enterMap(map.id)) useUiStore.getState().closeScreen()
}

async function acionarHunt(
  map: HuntMapDef, unlocked: boolean, continentGated: boolean, bloqueioDeBioma: string | null,
) {
  if (unlocked) {
    // A tela so fecha se o jogador REALMENTE entrou. Fechar antes
    // esconderia a recusa do servidor e deixaria o jogador olhando um
    // combate que nao rende nada.
    await entrarNaHunt(map)
    return
  }
  if (continentGated) {
    const mapContinent = map.continent || GRUPOS_INICIAIS[0]
    useToastStore.getState().pushToast(
      `Derrote o Campeão Lance antes de acessar ${CONTINENT_LABELS[mapContinent] || mapContinent}.`,
      'error', 'world',
    )
    return
  }
  // PH-229: mesma ordem de prioridade do servidor (PH-227) — continente
  // primeiro, bioma depois, custo em ouro por ultimo. Sem isto o clique
  // tentava comprar o desbloqueio (unlockMap) num bioma so travado por
  // progresso, gastando ouro numa acao que o servidor ia recusar de
  // qualquer jeito.
  if (bloqueioDeBioma) {
    useToastStore.getState().pushToast(bloqueioDeBioma, 'error', 'world')
    return
  }
  const resolved = getMap(map.id)
  if (!resolved) {
    // Nao deveria acontecer (a lista sai de MAPS), mas era o terceiro `return`
    // mudo deste caminho — e um botao que nao faz nada e sempre lido como
    // clique perdido, nunca como erro.
    useToastStore.getState().pushToast(`Hunt "${map.id}" não existe mais.`, 'error', 'world')
    return
  }
  const desbloqueou = await pedirAcao(
    { tipo: 'desbloquearHunt', mapId: map.id },
    () => unlockMap(useGameStateStore.getState(), resolved).success,
  )
  if (!desbloqueou) {
    useToastStore.getState().pushToast(
      `Recursos insuficientes para desbloquear ${map.name}.`, 'error', 'world',
    )
    return
  }
  await entrarNaHunt(map)
}

// Chamado pela Pokedex antes de trocar de tela — pre-preenche a aba de
// continente + a busca pra hunt alvo ja aparecer filtrada assim que o painel
// renderiza. Escreve no uiStore porque e estado que dois paineis tocam (ver
// nota la), nao no useState local daqui.
export function focusHunt(map: HuntMapDef) {
  const ui = useUiStore.getState()
  // Em pé o estágio abre direto na trilha: a vista fica como estava, para o
  // Voltar cair no mapa ou na lista de onde o jogador saiu.
  if (parseEstagioIdOuEspelho(map.id) && deviceModeDe(ui.viewportWidth, ui.viewportHeight, ui.coarsePointer, ui.tecladoPx).mode === 'compacto') {
    ui.setHuntContinent(map.continent ?? GRUPOS_INICIAIS[0])
    ui.setHuntSearchTerm('')
    ui.setHuntType('all')
    ui.pedirEstagio(map.id)
    return
  }
  // A busca filtra a LISTA; no mapa ela so apagaria as regioes, e quem chega
  // pela Pokedex quer ver o cartao da hunt.
  ui.setHuntVista('lista')
  ui.setHuntContinent(map.continent ?? GRUPOS_INICIAIS[0])
  ui.setHuntSearchTerm(map.name)
  ui.setHuntType('all')
}

export interface HuntOdds {
  species: { id: string; species: Species; pct: number }[]
  dominantTypes: [ElementType, number][]
}

/** As salas desta hunt, com o pool de cada uma. Vazio se a hunt nao tem salas. */
function salasDaHunt(mapId: string): { sub: SubBiomaDef; pool: string[] }[] {
  const porSala = POOL_POR_SALA[mapId]
  if (!porSala) return []
  return Object.entries(porSala)
    .map(([chave, pool]) => ({ sub: SUB_BIOMA_POR_CHAVE[chave]?.sub, pool }))
    .filter((x): x is { sub: SubBiomaDef; pool: string[] } => x.sub != null && x.pool.length > 0)
}

/**
 * Chance de cada encontro na hunt.
 *
 * A "dominancia" de um tipo e a soma das odds de toda especie que o carrega.
 *
 * COM SALAS, A CHANCE E UMA MEDIA SOBRE AS SALAS DO ESTAGIO, e a conta passa
 * pelo MESMO `contextoDeSpawn` que o motor usa pra sortear:
 *
 *   P(especie) = (1/SALAS) x SOMA_indice SOMA_sub  P(sub) x peso(sub, indice)
 *
 * Cada indice de sala pesa igual porque o ciclo passa uma vez por cada um.
 *
 * O `P(sub)` VEM DE `distribuicaoDeSala`, E ISSO E O CONSERTO DA PH-497. Ate
 * aqui ele saia de `sub.peso` — o peso BASE de data/biomas.ts, que e uma media
 * de bioma inteiro ("10 = corriqueiro, 3 = o lugar raro"). Mas quem sorteia a
 * sala e `salaSystem#sortearSala`, e ele usa a CURVA DE PROFUNDIDADE de
 * data/estagios.ts, que muda do estagio 1 ao 10. Sao dois numeros diferentes, e
 * o cartao anunciava o que o motor nao faz.
 *
 * MEDIDO NOS 120 ESTAGIOS ANTES DO CONSERTO: divergencia media de 19,6 pontos
 * percentuais, e 41 pares (estagio, sub-bioma) que a tela anunciava e o motor
 * NUNCA sorteia. Os piores:
 *
 *   subterraneo_e1       Caverna         tela 63%  x  motor  0%
 *   gelido_e1            Caverna de Gelo tela 63%  x  motor  0%
 *   aguas_interiores_e10 Lago            tela 63%  x  motor  0%
 *   marinho_e10          Leito Oceanico  tela 16%  x  motor 79%
 *
 * `estagios.ts#pesosDoEstagio` diz, no proprio comentario, que a tela e o
 * sorteio precisam ler a MESMA funcao "senao a tela promete uma composicao e a
 * sala entrega outra". A tela era quem estava fora. Como este mesmo `huntOdds`
 * decide a cor do cartao (`huntSwatchColor`, pelo tipo dominante), a cor tambem
 * saia do numero errado.
 *
 * POR QUE NENHUM TESTE PEGOU: `hunts.test.ts` tinha "as chances mostradas em
 * cada hunt somam 100%", e somar 100 nao diz nada sobre estar certo — uma
 * distribuicao errada normalizada tambem soma 100. E o mesmo modo de falha da
 * PH-476 (a trilha comparava a si mesma com a tabela de dados, e as duas
 * concordavam porque nenhuma das duas era o sorteio), um nivel acima. A guarda
 * nova compara `P(sub)` da tela com `distribuicaoDeSala` par por par.
 *
 * O INDICE ENTRA NA CONTA, E ELE NAO ENTRAVA. A versao anterior somava
 * `P(sala) x peso do encontro / soma do pool` uma vez por sub-bioma, e isso
 * errava por dois motivos que so pioraram com a chance vindo do tier:
 *
 *   1. Ignorava a JANELA DE NIVEL. A hunt afunda conforme as salas sao limpas
 *      (salaSystem#janelaDaSala), entao metade do pool de um sub-bioma nem
 *      existe na sala 1 — e o cartao contava esse pedaco como se existisse.
 *   2. Lia `encounter.weight`, que desde a chance-por-tier e o peso do
 *      FALLBACK (hunt inicial, BOSS, Lance) e nao o peso que vale dentro de uma
 *      sala. O cartao anunciaria uma distribuicao que o jogo nao produz.
 *
 * Hunt sem salas (inicial, BOSS, Lance) cai na conta simples de sempre, que la
 * e a certa: sem sala, `encounter.weight` E o peso do sorteio.
 */
export function huntOdds(map: HuntMapDef): HuntOdds {
  const encounters = map.enemyPool.map(getEncounter).filter((e) => e != null)
  const pesoPorEncontro = new Map<string, number>()

  const salas = salasDaHunt(map.id)
  if (salas.length > 0) {
    // PH-427: quantas salas o estagio tem, e nao 10 fixas. Alem de errar a
    // media, a constante antiga avaliava indices de sala que NAO EXISTEM (0 a 9
    // num estagio de 3 salas): `janelaDaSala` devolvia janelas de nivel fora do
    // caminho do jogador, entao o cartao anunciava especie que aquele estagio
    // nunca sorteia. A soma continuava dando 100%, o que esconde o erro.
    const totalDeSalas = quantidadeDeSalas(map.id)
    // A MESMA distribuicao que `sortearSala` aplica, e ja normalizada pra somar
    // 1 sobre os sub-biomas ALCANCAVEIS neste estagio — nao ha o que
    // renormalizar aqui, e sub-bioma que a curva zerou simplesmente nao vem.
    const distribuicao = distribuicaoDeSala(map.id)
    for (const { sub } of salas) {
      const pSala = (distribuicao[sub.chave] ?? 0) / totalDeSalas
      // Peso zero e AUSENCIA (ver `pesoDeSorteioDaSala`): o sub-bioma nao existe
      // neste estagio, e somar 0 seria so gastar 3 a 8 chamadas de
      // `contextoDeSpawn` por sub-bioma pra nao mudar nada.
      if (!(pSala > 0)) continue
      for (let indice = 0; indice < totalDeSalas; indice++) {
        const ctx = contextoDeSpawn(
          map.id, map.levelRange, { chave: sub.chave, indice, abates: 0, ciclos: 0 }, map.enemyPool,
        )
        const soma = ctx.pool.reduce((s, id) => s + ctx.peso(id), 0)
        if (!(soma > 0)) continue
        for (const id of ctx.pool) {
          pesoPorEncontro.set(id, (pesoPorEncontro.get(id) ?? 0) + pSala * (ctx.peso(id) / soma))
        }
      }
    }
  } else {
    const total = encounters.reduce((sum, enc) => sum + enc.weight, 0)
    for (const enc of encounters) pesoPorEncontro.set(enc.id, total > 0 ? enc.weight / total : 0)
  }

  // A chave e o id do ENCONTRO, nao o da especie: a hunt do Campeao Lance tem
  // tres Dragonites (composicao real dele), e keyar por especie fazia o React
  // reclamar de chave duplicada e arriscar omitir linhas da lista.
  const species = encounters
    .map((enc) => ({ id: enc.id, species: SPECIES[enc.speciesId], pct: (pesoPorEncontro.get(enc.id) ?? 0) * 100 }))
    .filter((entry) => entry.species != null)
    // CHANCE ZERO SAI DA LISTA (PH-497). `map.enemyPool` e a uniao dos pools de
    // TODOS os sub-biomas do bioma, e a curva de profundidade zera parte deles
    // em cada estagio — entao ha especie no pool da hunt que este estagio nao
    // pode produzir. Ate aqui ela aparecia com um numero errado e diferente de
    // zero, o que escondia o problema; com o P(sala) certo ela apareceria como
    // "0.0%", que e uma linha pior: uma lista chamada "Pokemons de Marinho 10"
    // anunciando um Krabby que aquele estagio nunca sorteia.
    .filter((entry) => entry.pct > 0)
    .sort((a, b) => b.pct - a.pct)

  const typeTotals = new Map<ElementType, number>()
  for (const { species: sp, pct } of species) {
    for (const type of [sp.type, sp.type2].filter((t) => t != null)) {
      typeTotals.set(type, (typeTotals.get(type) || 0) + pct)
    }
  }
  return { species, dominantTypes: [...typeTotals.entries()].sort((a, b) => b[1] - a[1]) }
}

// Cor do circulo do card: o tipo elemental que domina as odds reais de spawn.
// Substitui a antiga cor de tema (map.bg.primary, so 3 valores distintos no
// jogo inteiro).
function huntSwatchColor(map: HuntMapDef): string {
  const { dominantTypes } = huntOdds(map)
  return dominantTypes.length > 0 ? colorForType(dominantTypes[0][0]) : map.bg.primary
}

// As salas da hunt e a chance de cada uma cair. O jogador precisa disso pra
// saber se vale entrar caçando um sub-bioma especifico — e a chance de sala e
// o unico numero do sistema que ele nao consegue deduzir de nada na tela.
function SalasDaHunt({ mapId }: { mapId: string }) {
  const salas = salasDaHunt(mapId)
  if (salas.length === 0) return null
  const total = salas.reduce((s, x) => s + x.sub.peso, 0)

  return (
    <div className="flex flex-col gap-[.25em] rounded-[.5em] bg-menu-wash/50 p-[.45em]">
      <div className="text-[.75em] text-menu-muted">
        {quantidadeDeSalas(mapId)} salas · cada uma sorteia um sub-bioma
      </div>
      <div className="flex flex-wrap gap-[.35em]">
        {salas
          .slice()
          .sort((a, b) => b.sub.peso - a.sub.peso)
          .map(({ sub, pool }) => (
            // ERA `title=` NATIVO (PH-511) — invisivel no toque. A porcentagem
            // aparece no chip, mas "quantas especies" e "que loot" so existiam
            // no hover, e sao os dois dados que dizem se o sub-bioma vale.
            <Explicacao
              key={sub.chave}
              conteudo={(
                <span>
                  <b>{sub.nome}</b> — {pool.length} espécie{pool.length === 1 ? '' : 's'} podem nascer aqui,
                  com loot <b>{sub.loot}</b>. A porcentagem é a chance de uma sala deste estágio
                  sortear este sub-bioma.
                </span>
              )}
              rotulo={sub.nome}
              className="rounded-[.35em] border border-menu-line px-[.45em] py-[.2em] text-[.72em]"
              tabIndex={0}
            >
              {sub.nome}{' '}
              <b className="tabular-nums font-medium text-menu-ink">{((sub.peso / total) * 100).toFixed(0)}%</b>
            </Explicacao>
          ))}
      </div>
    </div>
  )
}

// A LINHA DE ESPECIE SAIU DAQUI (PH-470), junto com `badgeEfetividade`.
//
// Ela mostrava face, tipo, efetividade e chance — e a navegacao em dois niveis
// (PH-431) tirou as 120 hunts de bioma desta lista, deixando essas quatro
// informacoes so pro conteudo de fim de jogo. A trilha, que e onde o jogador de
// fato escolhe onde cacar, listava o elenco por NOME e mais nada.
//
// Agora as duas telas usam `LinhaDeEspecie`, que ganhou a tag de protetor.

// Uma hunt "bate" na busca pelo proprio nome OU por qualquer especie que possa
// aparecer nela.
function huntMatches(map: HuntMapDef, term: string): boolean {
  if (!term) return true
  if (map.name.toLowerCase().includes(term)) return true
  return map.enemyPool.some((id) => {
    const enc = getEncounter(id)
    const species = enc && SPECIES[enc.speciesId]
    return species != null && species.name.toLowerCase().includes(term)
  })
}

// Se alguma especie spawnavel nessa hunt carrega o tipo dado (primario ou
// secundario).
function huntHasType(map: HuntMapDef, type: string): boolean {
  if (type === 'all') return true
  return map.enemyPool.some((id) => {
    const enc = getEncounter(id)
    const species = enc && SPECIES[enc.speciesId]
    return species != null && (species.type === type || species.type2 === type)
  })
}

export function HuntMenu() {
  const team = useGameStateStore((s) => s.team)
  const activeIndex = useGameStateStore((s) => s.activeIndex)
  const unlockedMaps = useGameStateStore((s) => s.unlockedMaps)
  const unlockedContinents = useGameStateStore((s) => s.unlockedContinents)
  const biomaProgress = useGameStateStore((s) => s.biomaProgress)
  // Uma fonte só de "por onde começar" (Primeiros Passos): até os 10 primeiros
  // abates o selo é da Rota 46; depois, do Campo Aberto.
  const naRota46 = useGameStateStore((s) => aindaNaRota46(s.pokedexKills))

  const continent = useUiStore((s) => s.huntContinent)
  const setContinent = useUiStore((s) => s.setHuntContinent)
  const search = useUiStore((s) => s.huntSearchTerm)
  const setSearch = useUiStore((s) => s.setHuntSearchTerm)
  const typeFilter = useUiStore((s) => s.huntType)
  const setTypeFilter = useUiStore((s) => s.setHuntType)

  const [expandedMapId, setExpandedMapId] = useState<string | null>(null)
  // Qual bioma o jogador abriu — `null` e o nivel 1 (os 12 cartoes). Estado
  // LOCAL: ele nao precisa sobreviver a troca de tela, e o `focusHunt` da
  // Pokedex, que e o unico caminho externo pra ca, aponta pra hunt especial ou
  // pro bioma pelo uiStore.
  const [biomaAberto, setBiomaAberto] = useState<string | null>(null)
  const [pontoAberto, setPontoAberto] = useState<IdDoPonto | null>(null)
  const fecharPonto = useCallback(() => setPontoAberto(null), [])
  const acao = useAcaoPendente()
  const emPe = useDeviceMode().mode === 'compacto'

  // Quem pede um estágio cai nele. A lista só tem os 12 biomas: chegar nela com
  // "Marinho 4" na busca deixava o jogador procurando o que ele tinha acabado de tocar.
  const pedido = useUiStore((s) => s.huntEstagioPedido)
  useEffect(() => {
    if (!pedido) return
    useUiStore.getState().pedirEstagio(null)
    const estagio = parseEstagioIdOuEspelho(pedido)
    if (!estagio) return
    setPontoAberto(null)
    setExpandedMapId(pedido)
    setBiomaAberto(estagio.bioma)
  }, [pedido])

  // PH-244: qual hunt esta rodando AGORA.
  //
  // Vem do `worldStore` (efemero) e nao de `gameState.currentMapId`: aquele e
  // estado persistido que o servidor zera no fim do flush quando a sessao para
  // cedo (ver progresso.ts), entao ele pode dizer "nenhuma" com o jogador
  // parado dentro da hunt. `mapDef` e o que o canvas esta desenhando — se ha
  // mapa, o jogador esta la.
  const mapaAtivoId = useWorldStore((s) => s.mapDef?.id ?? null)
  const mapaAtivo = mapaAtivoId ? MAPS[mapaAtivoId] : null

  const continents = useMemo(
    () => [...new Set(Object.values(MAPS).map((m) => m.continent ?? GRUPOS_INICIAIS[0])), ABA_GINASIOS],
    [],
  )
  const abas = (
    <SegmentedTabs
      value={continent}
      onChange={(aba) => { if (emPe) setPontoAberto(null); setContinent(aba) }}
      className="abas-cheias"
      options={continents.map((c) => (c === ABA_GINASIOS
        ? { value: c, label: 'Ginásios', icone: <IconeDeGinasio className="mr-[.3em] inline align-[-.3em]" /> }
        : { value: c, label: CONTINENT_LABELS[c] || c }))}
    />
  )

  const activePoke = team[activeIndex] ?? null
  const emHunt = useWorldStore((s) => s.mapDef != null)
  const trancaDoTreino = usePassoQueTranca('treinamento')
  const activeSpecies = activePoke ? (SPECIES[activePoke.speciesId] ?? null) : null

  // A LISTA DE CARDS SO MOSTRA O QUE NAO E ESTAGIO DE BIOMA (PH-431/523).
  //
  // As 120 hunts de bioma sairam daqui e viraram a navegacao de dois niveis
  // (`MapaDeBiomas` -> `TrilhaDoBioma`) — e o mesmo vale agora pro espelho do
  // Modo Pesadelo (PH-523: era jogado aqui inteiro, 120 cartoes soltos em
  // "Hunts especiais" em vez da mesma trilha por bioma do Mundo). O parser
  // PERMISSIVO (`parseEstagioIdOuEspelho`) tira os dois. O que sobra na lista
  // e o que de fato nao tem trilha: a hunt inicial, as 11 BOSS e o Campeao
  // Lance.
  const visibleMaps = useMemo(() => {
    const term = search.trim().toLowerCase()
    return Object.values(MAPS)
      .filter((m) => parseEstagioIdOuEspelho(m.id) == null)
      .filter((m) => (m.continent ?? GRUPOS_INICIAIS[0]) === continent)
      .filter((m) => huntHasType(m, typeFilter))
      .filter((m) => huntMatches(m, term))
      .sort((a, b) => a.levelRange[0] - b.levelRange[0] || a.name.localeCompare(b.name))
  }, [continent, typeFilter, search])

  /**
   * A Rota 46 inicial, separada do resto da lista (PH-448).
   *
   * Ela e renderizada ACIMA dos 12 biomas, e as outras hunts de cartao (as 11
   * BOSS, o Campeao Lance, o espelho do Pesadelo) continuam embaixo. O motivo
   * e a ordem de leitura de quem acabou de escolher o inicial: a Rota 46 e a
   * PRIMEIRA cacada do jogo, Lv 1 a 2, e estava no mesmo balde do conteudo de
   * fim de jogo — abaixo dos 12 biomas, exigindo rolar a tela inteira.
   *
   * SAI DE `visibleMaps`, E NAO DE `MAPS`: assim ela obedece a aba de
   * continente, a busca e o filtro de elemento como qualquer outro card. Um
   * card fixo no topo que ignora o filtro ativo e um card que o jogador nao
   * entende por que continua ali depois de filtrar.
   *
   * `?? null` e nao `undefined`: o JSX abaixo testa a variavel direto, e
   * `undefined` renderizaria igual — mas `null` diz "procurei e nao esta na
   * lista filtrada", que e a unica razao pela qual ela pode faltar.
   */
  const huntInicial = useMemo(
    () => visibleMaps.find((m) => m.id === STARTER_HUNT_ID) ?? null,
    [visibleMaps],
  )
  const huntsEspeciais = useMemo(
    () => visibleMaps.filter((m) => m.id !== STARTER_HUNT_ID),
    [visibleMaps],
  )

  // ------------------------------------------------------------------------
  // MAPA DO MUNDO (30/11/2026). Os hooks ficam aqui, antes dos `return` cedo.
  // ------------------------------------------------------------------------
  const vista = useUiStore((s) => s.huntVista)
  const setVista = useUiStore((s) => s.setHuntVista)
  const detalheRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // `?.` na chamada: o jsdom dos testes nao implementa scrollIntoView.
    if (pontoAberto) detalheRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [pontoAberto])

  const pesadelo = continent === 'nightmare'
  const mapasDoContinente = useMemo(
    () => Object.values(MAPS).filter((m) => (m.continent ?? GRUPOS_INICIAIS[0]) === continent),
    [continent],
  )
  const filtroAtivo = search.trim() !== '' || typeFilter !== 'all'
  // Quais regioes casam com a busca e o filtro de elemento — a MESMA regra dos
  // cartoes (`huntMatches`/`huntHasType`), aplicada aos dez estagios do bioma,
  // mais o nome do proprio bioma.
  const biomasQueBatem = useMemo(() => {
    const term = search.trim().toLowerCase()
    // Sem acento dos dois lados: o catalogo grava "Gelido", o mapa escreve
    // "Gélido", e o jogador digita qualquer um dos dois.
    const semAcento = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '')
    const batem = new Set<string>()
    for (const m of mapasDoContinente) {
      const doMapa = parseEstagioIdOuEspelho(m.id)
      if (!doMapa || batem.has(doMapa.bioma)) continue
      const nome = semAcento(BIOMA_POR_CHAVE[doMapa.bioma]?.nome.toLowerCase() ?? '')
      if (huntHasType(m, typeFilter) && (!term || nome.includes(semAcento(term)) || huntMatches(m, term))) batem.add(doMapa.bioma)
    }
    return batem
  }, [mapasDoContinente, search, typeFilter])
  // Cidade e Ginasios aparecem sempre; os pontos de hunt so na aba que tem a hunt.
  const pontosVisiveis = useMemo(
    () => PONTOS_DO_MAPA
      .filter((p) => p.id === 'cidade' || p.id === 'ginasios' || mapasDoContinente.some((m) => p.hunts(m.id)))
      .map((p) => p.id),
    [mapasDoContinente],
  )
  const pontoBate = (p: PontoDoMapa) => !filtroAtivo || p.id === 'cidade' || p.id === 'ginasios'
    || visibleMaps.some((m) => p.hunts(m.id))

  if (continent === ABA_GINASIOS) {
    return (
      <div className="flex flex-col gap-[.5em]">
        <StickyHeader>{abas}</StickyHeader>
        <GinasiosMenu />
      </div>
    )
  }

  if (team.length === 0) {
    return (
      <GameCard className="p-[.6em]">
        Volte ao Hospital e escolha seu primeiro POKE antes de sair para caçar.
      </GameCard>
    )
  }
  if (activePoke && activePoke.hp <= 0) {
    return (
      // A AÇÃO MORA NO AVISO (10/10). Antes era só texto: o novato que já
      // estava DENTRO do Hospital lia "volte ao Hospital" e não achava o que
      // fazer — a cura é tocar na enfermeira, e nada dizia isso.
      <GameCard className="flex flex-col items-start gap-[.5em] p-[.6em]">
        <span>Seu POKE está desmaiado. A cura no Hospital é grátis, quantas vezes quiser.</span>
        {emHunt ? (
          <GameButton variant="primary" onClick={() => { useUiStore.getState().closeScreen(); useUiStore.getState().iniciarViagemAoHospital() }}>
            Ir ao Hospital
          </GameButton>
        ) : (
          <GameButton variant="primary" onClick={() => controller.healTeam()}>Curar a equipe</GameButton>
        )}
      </GameCard>
    )
  }

  // NIVEL 2: o jogador escolheu um bioma e esta na trilha dele. A tela inteira
  // troca — sem abas de faixa, sem busca, sem filtro de elemento: dentro de um
  // bioma sao dez estagios em ordem, e filtrar dez itens nao ajuda ninguem.
  if (biomaAberto) {
    return (
        <TrilhaDoBioma
          biomaChave={biomaAberto}
          progresso={biomaProgress}
          pesadelo={continent === 'nightmare'}
          mapaAtivoId={mapaAtivoId}
          abertoId={expandedMapId}
          entrandoId={acao.pendingKey?.startsWith('map:') ? acao.pendingKey.slice(4) : null}
          pokeEmCampo={activeSpecies}
          onAbrir={setExpandedMapId}
          onEntrar={(mapId) => {
            const map = MAPS[mapId]
            if (!map) return
            const mapContinent = map.continent ?? GRUPOS_INICIAIS[0]
            // PH-447: `grupoLiberado`, e nao `includes` na mao — era esta linha
            // que fazia o estagio 1 de todo bioma pedir o Campeao Lance.
            const continentGated = !grupoLiberado(mapContinent, unlockedContinents)
            const bloqueio = continentGated ? null : bloqueioDeBiomaClient(mapId, biomaProgress)
            const liberado = !continentGated && !bloqueio
              && (map.unlockCost == null || unlockedMaps.includes(mapId))
            if (mapId === mapaAtivoId) {
              useUiStore.getState().closeScreen()
              return
            }
            void acao.run(`map:${mapId}`, () => acionarHunt(map, liberado, continentGated, bloqueio))
          }}
          onVoltar={() => { setBiomaAberto(null); setExpandedMapId(null) }}
        />
    )
  }

  // PH-448: O CORPO DO CARD SAIU DO `.map()` E VIROU FUNCAO, e a razao e a
  // ordem da tela, nao estetica. A Rota 46 inicial passou a ser renderizada
  // ACIMA dos 12 biomas, e o resto das hunts de cartao continua embaixo — sao
  // duas posicoes com o MESMO card. Duplicar ~135 linhas de marcacao pra isso
  // seria garantir que as duas versoes divergem na primeira mudanca.
  //
  // Funcao no corpo do componente, e nao componente proprio: ela fecha sobre
  // dez pecas de estado (`acao`, `expandedMapId`, `mapaAtivoId`,
  // `unlockedContinents`, `biomaProgress`, `activeSpecies`, ...) que um
  // componente extraido teria que receber como prop uma por uma. Nao e hook,
  // entao nao ha ordem de hook pra respeitar.
  const cardDeHunt = (map: HuntMapDef) => {
    // Gate por continente (hoje: so o Modo Pesadelo, premio do Campeao
    // Lance) — separado do gate de custo em ouro por mapa, e checado antes
    // dele.
    //
    // PH-447: por `grupoLiberado`, e nao por `includes` na mao. O grupo que
    // nasce aberto e liberado por definicao; perguntar se a coluna do banco
    // o contem foi o que trancou o jogo inteiro quando a PH-434 renomeou o
    // grupo e nenhuma migration reescreveu a coluna.
    const mapContinent = map.continent ?? GRUPOS_INICIAIS[0]
    const continentGated = !grupoLiberado(mapContinent, unlockedContinents)
    // PH-229: gate de bioma (PH-207/226/227) — checado DEPOIS do
    // continente e ANTES do custo em ouro, mesma prioridade do servidor.
    const bloqueioDeBioma = continentGated ? null : bloqueioDeBiomaClient(map.id, biomaProgress)
      // Primeiros Passos: o Treinamento (Lv 60) só abre no fim da cadeia. Trava
      // só de interface; o servidor não conhece esta regra.
      ?? (map.id === TRAINING_MAP_ID && trancaDoTreino ? textoDoRequisito(trancaDoTreino) : null)
    const temProtetor = parseEstagioId(map.id) != null
    // Mesma regra do servidor (server/src/app.ts#abrirSessao): hunt sem
    // custo nasce liberada. Checar so a lista trancava visualmente as hunts
    // do Modo Pesadelo e as BOSS, que sao geradas em runtime e nunca entram
    // na coluna `unlocked_maps` do banco.
    const unlocked = !continentGated && !bloqueioDeBioma
      && (map.unlockCost == null || unlockedMaps.includes(map.id))
    const odds = huntOdds(map)
    const expanded = expandedMapId === map.id
    const key = `map:${map.id}`
    const pending = acao.isPending(key)

    // PH-244: esta e a hunt em que o jogador esta agora.
    const ehAtiva = map.id === mapaAtivoId

    return (
      <div
        key={map.id}
        className={cn(
          'overflow-hidden rounded-[.7em] border bg-menu-card',
          // Borda, e nao so o selo: a borda le de relance na lista rolando,
          // e o selo responde "por que este esta diferente" quando o olho
          // para nele. Um canal sozinho obriga a ler cada card.
          ehAtiva ? 'border-ok' : 'border-menu-line',
        )}
      >
        <div
          onClick={() => setExpandedMapId(expanded ? null : map.id)}
          className="flex cursor-pointer items-center gap-[.5em] px-[.5em] py-[.4em] hover:bg-menu-wash"
        >
          <span
            className="h-[2.2em] w-[2.2em] shrink-0 rounded-full"
            style={{
              background: huntSwatchColor(map),
              boxShadow: `0 0 10px ${huntSwatchColor(map)}66`,
            }}
          />
          <div className="min-w-0 flex-1">
            {/* Quebra em vez de cortar: "Route 46 (Inicial) (L…" escondia
                justamente a faixa de nivel. */}
            <div className="break-words font-medium">
              {map.name}{' '}
              <span className="whitespace-nowrap font-normal text-menu-muted">(Lv {map.levelRange[0]}-{map.levelRange[1]})</span>
              {/* PH-229/236: selo de protetor — motor exige Guardian/Lord
                  em toda sala de todo bioma (PH-225), entao vale pra
                  qualquer hunt que pertenca a ORDEM_DOS_BIOMAS. Selo
                  generico ("PROTETOR", nao "GUARDIAN"/"LORD"): este card
                  e da tela de SELEÇÃO de hunt, uma hunt inteira tem os
                  DOIS tipos (Guardian nas salas 1-9, Lord na 10) — nao
                  ha um "tipo" unico pra condicionar aqui, so a tag
                  dentro da hunt ativa (drawNameLevelTag, sprites.ts)
                  sabe qual protetor esta na tela agora. */}
              {temProtetor && (
                <span className="ml-[.4em] rounded-[.3em] bg-[#ff4d4d33] px-[.35em] py-[.05em] align-middle text-[.65em] font-bold text-[#ff4d4d]">
                  ★ PROTETOR
                </span>
              )}
              {/* PH-244: o segundo canal da hunt ativa. Depois do selo de
                  boss porque os dois podem coexistir, e "onde eu estou" e
                  a informacao mais recente das duas. */}
              {map.id === STARTER_HUNT_ID && naRota46 && !ehAtiva && (
                <span className="ml-[.4em] rounded-[.3em] bg-ok/20 px-[.35em] py-[.05em] align-middle text-[.65em] font-bold text-ok">
                  COMECE AQUI
                </span>
              )}
              {ehAtiva && (
                <span className="ml-[.4em] rounded-[.3em] bg-ok/20 px-[.35em] py-[.05em] align-middle text-[.65em] font-bold text-ok">
                  EM CAÇADA
                </span>
              )}
            </div>
            {/* A linha de custo/gate so aparece quando ha bloqueio: com a
                hunt liberada, "Desbloqueado" seria ruido — o proprio botao
                "Entrar" ja diz isso. */}
            {!unlocked && (
              <div className="mt-[.15em] text-[.75em] text-warn">
                {continentGated
                  ? 'Derrote o Campeão Lance para desbloquear'
                  : bloqueioDeBioma
                    ? bloqueioDeBioma
                    : `Custo: ${fmt.format(map.unlockCost ?? 0)} ouro`}
              </div>
            )}
          </div>
          {/* PH-244: na hunt ATIVA o botao volta pro campo em vez de
              "entrar" de novo.
              Nao e so o rotulo: `controller.enterMap` no MESMO mapa abre uma
              sessao nova no servidor, remonta o mundo e chama `resetStats`
              — ou seja, zera o painel de taxa de farm sem o jogador ter
              pedido nada. Um botao "Entrar" ao lado de um selo "EM CAÇADA"
              e uma contradicao que convida exatamente a esse clique. */}
          {ehAtiva ? (
            <GameButton variant="primary" onClick={(e) => {
              e.stopPropagation()
              useUiStore.getState().closeScreen()
            }}>
              Voltar ao campo
            </GameButton>
          ) : (
            <GameButton
              data-alvo={`entrar-${map.id}`}
              variant={unlocked ? 'primary' : 'ghost'}
              disabled={pending || acao.pendingKey != null}
              onClick={(e) => {
                e.stopPropagation()
                void acao.run(key, () => acionarHunt(map, unlocked, continentGated, bloqueioDeBioma))
              }}
            >
              {pending ? 'Entrando...' : unlocked ? 'Entrar' : continentGated || bloqueioDeBioma ? 'Bloqueado' : 'Desbloquear'}
            </GameButton>
          )}
        </div>

        {expanded && (
          <div className="flex flex-col gap-[.4em] border-t border-menu-line p-[.55em]">
            <SalasDaHunt mapId={map.id} />
            <div className="text-[.75em] text-menu-muted">
              Pokémon de {map.name}
              {/* A % ja e a real: P(sala) x P(especie | sala). Sem dizer
                  isso, o jogador soma as porcentagens do card com as da
                  sala em que esta e nao fecham. */}
              <span className="text-menu-muted"> — chance considerando o sorteio de sala</span>
            </div>
            {odds.species.map(({ id, species: sp, pct }) => (
              <LinhaDeEspecie key={id} species={sp} pct={pct} ativo={activeSpecies} />
            ))}
          </div>
        )}
      </div>
    )
  }

  // O cartao que aparece embaixo do mapa quando um ponto e tocado.
  const cartaoDoPonto = (id: IdDoPonto) => {
    if (id === 'cidade') {
      return (
        <GameCard className="flex flex-col gap-[.5em] p-[.6em]">
          {!emPe && <div className="font-medium text-menu-ink">Cidade</div>}
          <p className="text-[.8em] text-menu-muted">
            Cura grátis no Hospital, compras na Loja e trocas no Mercado.
          </p>
          <div className="flex flex-wrap gap-[.4em]">
            <GameButton
              variant="primary"
              onClick={() => {
                // Mesma regra do botao Hospital da barra: fora de uma hunt o
                // jogador ja esta la; dentro, marca a viagem.
                useUiStore.getState().closeScreen()
                if (emHunt) useUiStore.getState().iniciarViagemAoHospital()
              }}
            >
              {emHunt ? 'Ir ao Hospital' : 'Hospital'}
            </GameButton>
            <GameButton variant="ghost" onClick={() => useUiStore.getState().openScreen('loja')}>Loja</GameButton>
            <GameButton variant="ghost" onClick={() => useUiStore.getState().openScreen('mercado')}>Mercado</GameButton>
          </div>
        </GameCard>
      )
    }
    const ponto = PONTOS_DO_MAPA.find((p) => p.id === id)
    const hunts = ponto
      ? mapasDoContinente
        .filter((m) => ponto.hunts(m.id))
        .sort((a, b) => a.levelRange[0] - b.levelRange[0] || a.name.localeCompare(b.name))
      : []
    return (
      <>
        {ponto && !emPe && hunts.length > 1 && <SectionLabel>{ponto.nome}</SectionLabel>}
        {hunts.map(cardDeHunt)}
      </>
    )
  }

  const corpoDoMapa = (
    <>
      <MapaDoMundo
        progresso={biomaProgress}
        pesadelo={pesadelo}
        trancado={pesadelo && !grupoLiberado('nightmare', unlockedContinents)}
        mapaAtivoId={mapaAtivoId}
        pontosVisiveis={pontosVisiveis}
        pontoSelecionado={pontoAberto}
        regiaoBate={(bioma) => !filtroAtivo || biomasQueBatem.has(bioma)}
        pontoBate={pontoBate}
        destacarRota46={naRota46}
        onBioma={(bioma) => { setPontoAberto(null); setExpandedMapId(null); setBiomaAberto(bioma) }}
        onPonto={(id) => {
          if (id === 'ginasios') { setContinent(ABA_GINASIOS); return }
          setExpandedMapId(null)
          setPontoAberto((atual) => (atual === id ? null : id))
        }}
      />
      {emPe && (
        <FolhaDeDetalhe winKey="ponto-do-mapa" titulo={PONTOS_DO_MAPA.find((p) => p.id === pontoAberto)?.nome ?? ''}
          aberta={pontoAberto != null && pontosVisiveis.includes(pontoAberto)} onFechar={fecharPonto}>
          {pontoAberto && cartaoDoPonto(pontoAberto)}
        </FolhaDeDetalhe>
      )}
      {!emPe && pontoAberto && pontosVisiveis.includes(pontoAberto) ? (
        <div ref={detalheRef} className="flex flex-col gap-[.5em]">
          {cartaoDoPonto(pontoAberto)}
        </div>
      ) : (
        <p className="text-center text-[.75em] text-menu-muted">
          Toque numa região para ver os estágios, ou num ponto para os desafios.
        </p>
      )}
    </>
  )

  const corpoDaLista = (
    <>
      {/* PH-448: A ROTA 46 VEM ANTES DOS BIOMAS.
          Ela e a PRIMEIRA cacada do jogo (Lv 1 a 2, so tipo Normal) e estava
          no mesmo balde das hunts de fim de jogo, embaixo dos 12 biomas:
          quem acabava de escolher o inicial tinha que rolar a tela inteira
          pra achar a unica hunt feita pra ele.

          Ela continua sujeita a busca e ao filtro de elemento — sai de
          `visibleMaps`, e nao de `MAPS` — porque um card que ignora o filtro
          ativo e um card que o jogador nao entende por que esta ali. */}
      {huntInicial && cardDeHunt(huntInicial)}

      {/* Os 12 biomas — o nivel 1 da navegacao. Vem ANTES da lista de cartao
          porque e onde o jogador vai 99% das vezes: o que sobra na lista sao
          as hunts de fim de jogo. */}
      <SectionLabel>Biomas</SectionLabel>
      <MapaDeBiomas
        progresso={biomaProgress}
        onEscolher={setBiomaAberto}
        pesadelo={pesadelo}
        semRecomendacao={naRota46}
      />

      {huntsEspeciais.length > 0 && <SectionLabel>Hunts especiais</SectionLabel>}
      {huntsEspeciais.length === 0 && !huntInicial && (
        <p className="text-[.8em] text-menu-muted">
          Nenhuma hunt especial nesta aba (as hunts de bioma estão acima, na trilha de cada um).
        </p>
      )}

      {huntsEspeciais.map(cardDeHunt)}
    </>
  )

  // NIVEL 1: o mapa do mundo (ou a lista), com cabecalho de busca e filtro.
  return (
    <div className="flex flex-col gap-[.5em]">
      <StickyHeader>
        {abas}

        {/* Uma fileira (auditoria dos menus, 26/11/2026): no celular o filtro
            caia sozinho numa segunda linha. Sao 18 tipos — pilulas seriam tres
            fileiras —, entao fica o select, curto e rotulado. */}
        <div className="flex flex-nowrap gap-[.5em]">
          <GameInput
            className="min-w-0 flex-1"
            placeholder={emPe ? 'Local ou POKE' : 'Buscar local ou POKE...'}
            aria-label="Buscar local ou POKE"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <GameSelect aria-label="Elemento" className="shrink-0" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value || 'all')}>
            <option value="all">{emPe ? 'Elemento' : 'Elemento: todos'}</option>
            {TYPE_LIST.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </GameSelect>
          {/* Mapa <-> lista. So icone: a fileira ja e apertada no celular, e o
              rotulo vai no aria-label. */}
          <GameButton
            variant="ghost"
            className="shrink-0"
            aria-label={vista === 'mapa' ? 'Ver em lista' : 'Ver no mapa'}
            onClick={() => { setVista(vista === 'mapa' ? 'lista' : 'mapa'); setPontoAberto(null) }}
          >
            {vista === 'mapa' ? <ListBullets size="1.2em" weight="bold" /> : <MapTrifold size="1.2em" weight="bold" />}
          </GameButton>
        </div>

        {/* PH-244: a hunt em andamento, no cabecalho FIXO.
            O selo no card sozinho nao resolve: o card so aparece se a aba de
            faixa, a busca e o filtro de elemento deixarem — e o jogador chega
            aqui justamente pra procurar OUTRA hunt, com os filtros mexidos. A
            linha aqui responde "onde eu estou" sem depender de nada disso.
            O botao leva ate o card (mesmo `focusHunt` que a Pokedex usa), senao
            o aviso diz onde voce esta e nao ajuda a chegar la. */}
        {mapaAtivo && emPe && (
          <button type="button" className="hunt-ativa-em-pe" onClick={() => focusHunt(mapaAtivo)}>
            <b>EM CAÇADA</b><span>{mapaAtivo.name}</span><CaretRight weight="bold" aria-hidden />
          </button>
        )}
        {mapaAtivo && !emPe && (
          <div className="flex flex-wrap items-center gap-[.4em] text-[.8em]">
            <span className="rounded-[.3em] bg-ok/20 px-[.35em] py-[.05em] text-[.85em] font-bold text-ok">
              EM CAÇADA
            </span>
            <span className="min-w-0 truncate text-menu-ink">{mapaAtivo.name}</span>
            <GameButton variant="ghost" onClick={() => focusHunt(mapaAtivo)}>
              Ver na lista
            </GameButton>
          </div>
        )}
      </StickyHeader>

      {vista === 'mapa' ? corpoDoMapa : corpoDaLista}

      {/* A JORNADA DESCEU PRA DEPOIS DAS HUNTS (10/10). Ela abria em cima de
          tudo, com sete marcos em 0/12 — o novato rolava uma parede de metas de
          fim de jogo antes de achar onde caçar. O "o que fazer agora" mora no
          cartão de Primeiros Passos da HUD; aqui fica o mapa do longo prazo. */}
      <JornadaDoTreinador
        onBioma={(chave, pesadeloDaJornada) => { setContinent(pesadeloDaJornada ? 'nightmare' : 'biomas'); setSearch(''); setTypeFilter('all'); if (emPe) setPontoAberto(null); setBiomaAberto(chave); setExpandedMapId(null) }}
        onLance={() => { const lance = MAPS[LANCE_MAP_ID]; if (lance) { focusHunt(lance); setExpandedMapId(lance.id) } }}
      />
    </div>
  )
}

