// Modo Pesadelo: every regular hunt (Johto zones + Kanto bands) mirrored with
// every spawn level +100, plus one hunt per legendary where it spawns alone
// at level 300 and doesn't respawn (see `noRespawn`, consumed by
// main.js#stepWorld's respawn check) — the only way to encounter a legendary
// at all now that the "Camara dos Lendarios" farmable hunt is gone.
//
// Hand-authored at runtime rather than routed through
// scripts/sync-planilha.js: this is a mechanical transform of data that's
// already been synced (level-shift a clone), not new spreadsheet content, so
// extending the codegen pipeline for it would be overkill and would risk the
// next `npm run planilha:aplicar` clobbering it. Confirmed with the user:
// totally free, no unlockCost anywhere in here.
import { SPECIES } from './pokes'
import { arenaDoTipo } from './arenasDeDuelo'
import { GEOMETRIA, GRUPOS_DO_LANCE, GRUPOS_INICIAIS } from './biomas'
import { LEGENDARY_SPECIES_IDS } from './legendaries'
import { ESTAGIOS_POR_BIOMA, NIVEIS_DO_PROFUNDO, parseEstagioIdOuEspelho } from './estagios'
import type { ElementType, SpeciesDataEntry } from './generated/types'
import { ESPERA_DE_TROCA_SEGUNDOS, type HuntMapDef, type HuntEncounter, type StatBlock } from './huntTypes'
import type { RarityKey } from './rarity'

// Same all-18-types real per-type background art as the regular hunts —
// atualizado em 2026-08-15 com a leva de backgrounds novos (so 7 imagens
// genericas existiam antes; agora cada tipo pega o arquivo tematicamente mais
// proximo entre os 27 novos, em vez de reaproveitar so 7). Duplicado aqui em
// vez de compartilhado com biomas.ts: nenhum dos 12 biomas cobre TODOS os 18
// tipos (BUG/POISON/FLYING/STEEL/DARK/DRAGON/FAIRY nao tem bioma-tipo
// dedicado — o roster deles se espalha por sub-biomas de varios biomas via
// generated/subBiomas.generated.ts), entao nao ha uma unica fonte "tipo ->
// bioma" pra derivar disso sem inventar cobertura que o dado nao tem.
const TYPE_BACKGROUND_IMAGE: Partial<Record<ElementType, string>> = {
  FIRE: 'assets/hunt-backgrounds/volcano.jpg',
  WATER: 'assets/hunt-backgrounds/sea.jpg',
  GRASS: 'assets/hunt-backgrounds/forest.jpg',
  ROCK: 'assets/hunt-backgrounds/mountain.jpg',
  FIGHTING: 'assets/hunt-backgrounds/dojo.jpg',
  ELECTRIC: 'assets/hunt-backgrounds/industrial.jpg',
  DRAGON: 'assets/hunt-backgrounds/dragon.jpg',
  BUG: 'assets/hunt-backgrounds/jungle.jpg',
  NORMAL: 'assets/hunt-backgrounds/plains.jpg',
  POISON: 'assets/hunt-backgrounds/swamp.jpg',
  FLYING: 'assets/hunt-backgrounds/mountain.jpg',
  GROUND: 'assets/hunt-backgrounds/desert.jpg',
  ICE: 'assets/hunt-backgrounds/ice-mountain.jpg',
  STEEL: 'assets/hunt-backgrounds/construction-site.jpg',
  PSYCHIC: 'assets/hunt-backgrounds/temple.jpg',
  GHOST: 'assets/hunt-backgrounds/abyss.jpg',
  DARK: 'assets/hunt-backgrounds/burnt-forest.jpg',
  FAIRY: 'assets/hunt-backgrounds/fairy-cave.jpg',
}

// BOSS hunts have no "bracket" of mixed types to average like regular hunts
// do — just the one legendary's own typing. Every real type now has an
// entry in TYPE_BACKGROUND_IMAGE, so this always resolves to a real image;
// the secondary-type fallback stays as a defensive backstop only.
function bossBackgroundImage(species: SpeciesDataEntry): string | null {
  return TYPE_BACKGROUND_IMAGE[species.type] || (species.type2 ? TYPE_BACKGROUND_IMAGE[species.type2] : undefined) || null
}

// OS TRES SAO `export` DESDE A PH-507 porque a Wiki os LE em vez de digitar os
// numeros no texto. Eram privados, e a consequencia era previsivel: a Wiki
// afirmava "11 hunts BOSS" e "os 11 lendarios" muito depois de a Geracao III
// ter subido esse numero pra 21. Numero digitado a mao em copy nao tem quem o
// corrija — `LEGENDARY_SPECIES_IDS.length` tem.
// Offset FIXO por estagio (nao mais so por nivel bruto), decidido em 19/09
// pra alinhar cada um dos 10 estagios do Pesadelo a uma regua propria de
// Lv150-250 (antes: +100 flat com piso 150, que colapsava os estagios 1-5
// TODOS no mesmo Lv150 sem faixa nenhuma — bug real, achado ao medir
// `niveisDoEstagio` de 1-50 contra o piso).
//
// +149 e o unico offset constante que crava o PISO em Lv150 exato (Lv1 normal
// + 149) — requisito explicito do dono do projeto, mais importante que os
// numeros do meio baterem redondo. Efeito colateral: cada estagio sai 1
// abaixo do arredondado "de 10 em 10" (estagio1 vira 150-159 em vez de
// 150-160, estagio10 vira 240-249 em vez de 241-250). Offset variavel por
// estagio bateria os redondos mas quebraria a garantia de que o espelho
// preserva a ORDEM relativa de nivel entre especies dentro do mesmo estagio
// — nao vale a troca por estetica de numero.
export const LEVEL_OFFSET = 149
export const BOSS_LEVEL = 400
/** Lendario de covil: raridade Mythic e IV cheio (31 em tudo), nao capturavel. */
const BOSS_RARITY: RarityKey = 'mythic'
const BOSS_IVS: StatBlock = { hp: 31, atkFis: 31, atkEsp: 31, def: 31, defEsp: 31, speed: 31 }
const shiftLevel = (level: number) => level + LEVEL_OFFSET

// Recebe as hunts normais em vez de ler `MAPS_DATA` direto: o espelho tem
// que ser tirado do resultado FINAL (depois do recorte por regiao e das
// hunts-irmas criadas em huntSpawnOverrides.ts), senao o Modo Pesadelo
// congelaria a composicao antiga — POKE de Kanto numa hunt de Johto — e as
// hunts novas nao teriam espelho nenhum.
/**
 * `sourcePorSala` e o cadastro de salas das hunts espelhadas
 * (huntSpawnOverrides.ts#POOL_POR_SALA). Ele entra aqui porque o espelho e quem
 * conhece a convencao do prefixo `nightmare_` — e porque sem ele o Modo Pesadelo
 * era a UNICA familia de hunt de bioma sem sistema de salas.
 *
 * O QUE ISSO CONSERTA. O espelho copiava mapa e encontros e paravam ai: as 36
 * hunts do Pesadelo nasciam fora de `POOL_POR_SALA`, entao `temSalas()` dizia
 * `false` e elas rodavam como hunt de BOSS — um mapa unico, sem sub-bioma, sem
 * chip de sala, sem aviso de nova area, sem janela de nivel por sala e com o
 * pool inteiro da hunt spawnando de uma vez. As irmas normais (as mesmas 36, um
 * `nightmare_` de diferenca no id) rodavam com as 10 salas. Nada disso dava
 * erro: era so uma feature que nao existia em metade do conteudo de bioma.
 */
export function buildNightmareMirror(
  sourceMaps: Record<string, HuntMapDef>,
  sourceEncounters: Record<string, HuntEncounter>,
  sourcePorSala: Record<string, Record<string, string[]>> = {},
): {
  maps: Record<string, HuntMapDef>
  encounters: Record<string, HuntEncounter>
  porSala: Record<string, Record<string, string[]>>
} {
  const maps: Record<string, HuntMapDef> = {}
  const encounters: Record<string, HuntEncounter> = {}
  const porSala: Record<string, Record<string, string[]>> = {}

  for (const map of Object.values(sourceMaps)) {
    const newId = `nightmare_${map.id}`
    const enemyPool: string[] = []
    // O espelho de um encontro da origem. Existe separado do laco do
    // `enemyPool` porque nem todo encontro de SALA esta no `enemyPool`: as salas
    // especiais (onda 2) tem pool proprio e ficam fora dele de proposito (ver
    // `huntSpawnOverrides#montarHunt`). Espelhar so o `enemyPool` deixava o
    // Concurso de Insetos do Pesadelo sem nenhum encontro, e a Mansao Celadon do
    // Pesadelo sem a Eevee.
    const espelhar = (encId: string): string | null => {
      const enc = sourceEncounters[encId]
      if (!enc) return null
      const newEncId = `nightmare_${encId}`
      if (encounters[newEncId]) return newEncId
      encounters[newEncId] = {
        ...enc,
        id: newEncId,
        minLevel: shiftLevel(enc.minLevel),
        maxLevel: shiftLevel(enc.maxLevel),
        // BUG REAL: o espelho deslocava `minLevel`/`maxLevel` mas nao os
        // `levelWeights`, que sao o sorteio de nivel de FATO quando existem
        // (`spawnEnemyAt` prefere eles ao `randInt`). Efeito: o Modo Pesadelo da
        // hunt inicial anunciava Lv150 e spawnava POKE de nivel 1 e 2 — a hunt
        // mais dificil do inicio do jogo era a mais facil dele. Achado pelo
        // teste de faixa (`hunts.test.ts`), nao por leitura.
        ...(enc.levelWeights
          ? { levelWeights: enc.levelWeights.map((lw) => ({ ...lw, level: shiftLevel(lw.level) })) }
          : {}),
      }
      return newEncId
    }
    for (const encId of map.enemyPool) {
      const novo = espelhar(encId)
      if (novo) enemyPool.push(novo)
    }
    maps[newId] = {
      ...map,
      id: newId,
      name: `${map.name} (Pesadelo)`,
      continent: 'nightmare',
      levelRange: [shiftLevel(map.levelRange[0]), shiftLevel(map.levelRange[1])],
      unlockCost: null,
      // Lotacao PADRAO, mesmo espelhando uma hunt que tenha menos. A unica com
      // menos hoje e a inicial, que poe dois inimigos em campo porque um POKE
      // Lv1 nao sobrevive a seis — protecao de iniciante que nao faz sentido
      // nenhum num espelho de Lv150+. Herdar sem querer deixaria a versao
      // Pesadelo dela mais lenta que todas as irmas, sem ninguem ter escolhido
      // isso.
      maxEnemies: GEOMETRIA.maxEnemies,
      enemyPool,
    }

    // As salas do espelho sao as MESMAS chaves de sub-bioma da hunt de origem
    // (mesmo bioma, mesma arte, mesmo body-block pintado — o que muda e o nivel
    // dos encontros). So os ids de encontro trocam pro par espelhado.
    const salasDaOrigem = sourcePorSala[map.id]
    if (salasDaOrigem) {
      const salas: Record<string, string[]> = {}
      for (const [chave, ids] of Object.entries(salasDaOrigem)) {
        // Filtra pelo que o espelho de fato criou: encontro da origem sem par
        // (a fonte nao tinha a especie) nao pode virar id fantasma no pool, ou
        // o spawn pediria um encontro que nao existe.
        salas[chave] = ids.map((id) => espelhar(id)).filter((id): id is string => id != null)
      }
      porSala[newId] = salas
    }
  }

  return { maps, encounters, porSala }
}

/**
 * Pesadelo Profundo: os 5 graus de cada bioma, tirados do estagio 10 do ESPELHO
 * (mesmo elenco e mesmas salas; so o nivel sobe). Forca, raridade e premio ficam
 * em data/pesadeloProfundo.ts.
 */
export function buildPesadeloProfundo(espelho: ReturnType<typeof buildNightmareMirror>): ReturnType<typeof buildNightmareMirror> {
  const saida: ReturnType<typeof buildNightmareMirror> = { maps: {}, encounters: {}, porSala: {} }
  for (const origem of Object.values(espelho.maps)) {
    if (parseEstagioIdOuEspelho(origem.id)?.estagio !== ESTAGIOS_POR_BIOMA) continue
    NIVEIS_DO_PROFUNDO.forEach((piso, i) => {
      const id = origem.id.replace(/_e\d+$/, `_e${ESTAGIOS_POR_BIOMA + i + 1}`)
      const sobe = piso - origem.levelRange[0]
      const copiar = (encId: string) => {
        const novo = `profundo${i + 1}_${encId}`
        const enc = espelho.encounters[encId]
        saida.encounters[novo] ??= { ...enc, id: novo, minLevel: enc.minLevel + sobe, maxLevel: enc.maxLevel + sobe }
        return novo
      }
      saida.maps[id] = {
        ...origem, id,
        name: origem.name.replace(/\(Pesadelo\)$/, `(Profundo ${i + 1})`),
        levelRange: [origem.levelRange[0] + sobe, origem.levelRange[1] + sobe],
        enemyPool: origem.enemyPool.map(copiar),
      }
      saida.porSala[id] = Object.fromEntries(
        Object.entries(espelho.porSala[origem.id] ?? {}).map(([sala, ids]) => [sala, ids.map(copiar)]),
      )
    })
  }
  return saida
}

function buildBossHunts(): { maps: Record<string, HuntMapDef>; encounters: Record<string, HuntEncounter> } {
  const maps: Record<string, HuntMapDef> = {}
  const encounters: Record<string, HuntEncounter> = {}

  for (const speciesId of LEGENDARY_SPECIES_IDS) {
    const species = SPECIES[speciesId]
    if (!species) continue
    const mapId = `boss_${speciesId}`
    const encId = `${mapId}_encounter`
    encounters[encId] = {
      id: encId, speciesId, minLevel: BOSS_LEVEL, maxLevel: BOSS_LEVEL,
      aggroRadius: 175, wanderRadius: 60, weight: 1,
      rarity: BOSS_RARITY, ivs: BOSS_IVS, chefe: true,
    }
    maps[mapId] = {
      id: mapId,
      name: `BOSS ${species.name}`,
      description: `Covil do lendário ${species.name} (nível ${BOSS_LEVEL}) — aparece uma única vez, sem respawn e sem captura.`,
      levelRange: [BOSS_LEVEL, BOSS_LEVEL],
      unlockCost: null,
      continent: 'nightmare',
      bounds: { width: 1400, height: 900 },
      playerSpawn: { x: 700, y: 450 },
      bg: { primary: '#3e2f23', secondary: '#4a3829', image: bossBackgroundImage(species) },
      maxEnemies: 1,
      noRespawn: true,
      noCatch: true,
      // PH-397: covil de um lendario e um duelo 1x1 — o par se encara e gira
      // entre um golpe e o outro. Ver data/huntTypes.ts#encarada.
      encarada: true,
      respawnDelay: 6,
      spawnPoints: [{ x: 700, y: 450 }],
      enemyPool: [encId],
      itemDrops: [],
    }
  }

  return { maps, encounters }
}

// Champion Lance: a single hunt with an ORDERED 6-POKE team fought one at a
// time (real trainer-battle style), not the single-legendary-no-respawn
// shape every other BOSS hunt uses — see main.js#spawnSequenceEnemy/
// stepWorld's respawn block (`mapDef.sequence`, generic enough for any
// future sequence-boss, not hardcoded to Lance by name there) and
// `autoSwitchTeamOnFaint` (main.js's playerJustFainted handling): the next
// team member fields automatically on a faint instead of the usual BOSS
// "you're done, walk back to the Hospital" modal — only when the WHOLE team
// is down does that modal show. `noRespawn: true` (shared with every other
// BOSS hunt) already disables auto-pot/auto-revive via AutoSystem.js, which
// covers "proibido auto-pot e revive" for free.
export const LANCE_MAP_ID = 'boss_lance'
// Per explicit user request: every Lance POKE is raridade Lendario with a
// FIXED (not rolled) IV of 23 on all 6 stats — deliberately not the 31 max,
// and not random like a normal wild encounter.
const LANCE_RARITY: RarityKey = 'legendary'
const LANCE_IVS: StatBlock = { hp: 23, atkFis: 23, atkEsp: 23, def: 23, defEsp: 23, speed: 23 }
// Exact composition and order from the user's spec — index 0 fights first.
const LANCE_TEAM: { speciesId: string; level: number }[] = [
  { speciesId: 'gyarados', level: 60 },
  { speciesId: 'dragonite', level: 55 },
  { speciesId: 'charizard', level: 60 },
  { speciesId: 'dragonite', level: 56 },
  { speciesId: 'aerodactyl', level: 60 },
  { speciesId: 'dragonite', level: 65 },
]

function buildLanceHunt(): { map: HuntMapDef; encounters: Record<string, HuntEncounter> } {
  const encounters: Record<string, HuntEncounter> = {}
  const enemyPool = LANCE_TEAM.map((entry, i) => {
    const encId = `${LANCE_MAP_ID}_${i}`
    encounters[encId] = {
      id: encId, speciesId: entry.speciesId, minLevel: entry.level, maxLevel: entry.level,
      aggroRadius: 175, wanderRadius: 60, weight: 1,
      rarity: LANCE_RARITY, ivs: LANCE_IVS,
    }
    return encId
  })

  const map: HuntMapDef = {
    id: LANCE_MAP_ID,
    name: 'BOSS Campeão Lance',
    description: 'Batalha contra o Campeão Lance — 6 POKEs Lendários em sequência (Gyarados, Dragonite, Charizard, Dragonite, Aerodactyl, Dragonite). Sem auto-pot/revive; ao desmaiar, o próximo POKE da equipe entra automaticamente. Captura desabilitada. Derrota-lo libera a Faixa III e o Modo Pesadelo.',
    levelRange: [55, 65],
    unlockCost: null,
    // PH-432: o Lance vive no grupo aberto — quem barra a entrada dele agora e
    // o progresso nos 12 biomas (`bloqueioDoLance`), nao o `continent`. Ate
    // aqui ele vivia num grupo que nascia aberto: o duelo de Lv 55-65
    // estava disponivel no dia 1, sem exigencia nenhuma.
    continent: GRUPOS_INICIAIS[0],
    bounds: { width: 1400, height: 900 },
    playerSpawn: { x: 700, y: 450 },
    bg: { primary: '#3e2f23', secondary: '#4a3829', image: arenaDoTipo('DRAGON') },
    maxEnemies: 1,
    noRespawn: true,
    noCatch: true, // explicit user request — no capturing Lance's team
    autoSwitchTeamOnFaint: true,
    sequence: enemyPool, // ordered encounter ids — main.js walks through them one at a time instead of picking randomly
    // Consumido genericamente por engine/simulation.ts#stepWorld quando a
    // sequencia inteira cai. Virou LISTA porque o Lance passou a abrir duas
    // coisas: a faixa de nivel seguinte e o Modo Pesadelo (com as 11 hunts
    // BOSS dentro dele).
    unlocksContinentOnClear: GRUPOS_DO_LANCE,
    // PH-552: a contagem de 5 s saiu — a abertura do duelo (bola, pose,
    // habilidade de entrada) e o que antecede o primeiro golpe.
    keepCorpses: true, // explicit user request — defeated POKEs here stay on the field as "bodies" instead of despawning after DEATH_ANIM_GRACE_PERIOD
    // PH-397: a arena de duelo do jogo. O par se encara e gira entre um golpe e
    // o outro; os cadaveres que `keepCorpses` deixa em campo nao participam
    // (`aplicarEncarada` conta so os vivos). Ver data/huntTypes.ts#encarada.
    encarada: true,
    respawnDelay: ESPERA_DE_TROCA_SEGUNDOS, // o lado do Lance da espera de troca; o do jogador esta em simulation.ts#trocarPorDesmaio
    spawnPoints: [{ x: 700, y: 450 }],
    enemyPool,
    itemDrops: [],
  }

  return { map, encounters }
}

const bosses = buildBossHunts()
const lance = buildLanceHunt()

// BOSS e Lance nao dependem das hunts normais (time/nivel proprios), entao
// continuam prontos aqui. O espelho do Modo Pesadelo e montado depois, em
// huntSpawnOverrides.ts, sobre as hunts ja recortadas por regiao.
export const BOSS_MAPS_DATA: Record<string, HuntMapDef> = { ...bosses.maps, [LANCE_MAP_ID]: lance.map }
export const BOSS_ENCOUNTERS_DATA: Record<string, HuntEncounter> = { ...bosses.encounters, ...lance.encounters }
