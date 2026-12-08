// Laboratorio de VFX de golpe (lab-vfx.html) — `vite dev` e staging, nunca producao.
//
// E a cena do lab v2 aprovado pelo dono (28/09), agora usando os MODULOS REAIS:
// coreografia do registro de tipo, pele, pixelizador. Mostra o golpe INTEIRO —
// atacante, viagem, impacto, reacao do alvo, numero de dano, o que sobra — ao
// lado da tira PNG atual. A licao da sessao: impacto solto, sem cena, nao
// emociona e engana a avaliacao.
//
// Um tipo por sessao: cada sessao acrescenta o seu tipo em TIPOS_DO_LAB.
import { AOE_RADIUS, getAbility } from '@/data/abilities'
import { BATTLE_SPRITE_ANIMS, type AnimName } from '@/data/battleSpriteAnims'
import type { ElementType } from '@/data/generated/types'
import { vfxDoGolpe } from '@/data/moveVfx'
import { orientacaoDaTira, tiraDeAreaDoElemento, tiraDoElemento, type TiraDeVfx } from '@/data/vfxTiras'
import { hashTexto, rngSemeado } from '@/render/vfx/aleatorio'
import { AGUA_AREA, AGUA_SINGLE, VITRINE_DA_AGUA } from '@/render/vfx/coreografias/agua'
import { ELETRICO_AREA, ELETRICO_SINGLE, VITRINE_DO_ELETRICO } from '@/render/vfx/coreografias/eletrico'
import { FOGO_SINGLE, VITRINE_DO_FOGO } from '@/render/vfx/coreografias/fogo'
import { FOGO_AREA, FOGO_EM_AREA_POR_GOLPE } from '@/render/vfx/coreografias/fogoEmArea'
import { GRAMA_AREA, GRAMA_SINGLE, VITRINE_DA_GRAMA } from '@/render/vfx/coreografias/grama'
import { LUTADOR_AREA, LUTADOR_SINGLE, VITRINE_DO_LUTADOR } from '@/render/vfx/coreografias/lutador'
import { NORMAL_AREA, NORMAL_SINGLE, VITRINE_DO_NORMAL } from '@/render/vfx/coreografias/normal'
import { TERRA_AREA, TERRA_SINGLE, VITRINE_DA_TERRA } from '@/render/vfx/coreografias/terra'
import { VENENO_AREA, VENENO_SINGLE, VITRINE_DO_VENENO } from '@/render/vfx/coreografias/veneno'
import { VITRINE_DO_VOADOR, VOADOR_AREA, VOADOR_SINGLE } from '@/render/vfx/coreografias/voador'
import { PSIQUICO_AREA, PSIQUICO_SINGLE, VITRINE_DO_PSIQUICO } from '@/render/vfx/coreografias/psiquico'
import { INSETO_AREA, INSETO_SINGLE, VITRINE_DO_INSETO } from '@/render/vfx/coreografias/inseto'
import { ROCHA_AREA, ROCHA_SINGLE, VITRINE_DA_ROCHA } from '@/render/vfx/coreografias/rocha'
import { FADA_AREA, FADA_SINGLE, VITRINE_DA_FADA } from '@/render/vfx/coreografias/fada'
import { SOMBRIO_AREA, SOMBRIO_SINGLE, VITRINE_DO_SOMBRIO } from '@/render/vfx/coreografias/sombrio'
import { ACO_AREA, ACO_SINGLE, VITRINE_DO_ACO } from '@/render/vfx/coreografias/aco'
import { GELO_AREA, GELO_SINGLE, VITRINE_DO_GELO } from '@/render/vfx/coreografias/gelo'
import { FANTASMA_AREA, FANTASMA_SINGLE, VITRINE_DO_FANTASMA } from '@/render/vfx/coreografias/fantasma'
import { DRAGAO_AREA, DRAGAO_SINGLE, VITRINE_DO_DRAGAO } from '@/render/vfx/coreografias/dragao'
import { semAcabamento } from '@/render/vfx/acabamento'
import { SOCOS_POR_GOLPE } from '@/render/vfx/coreografias/socos'
import { BEAMS_POR_GOLPE, BEAMS_COM_IMPACTO_ANTERIOR } from '@/render/vfx/coreografias/beams'
import { MORDIDAS_POR_GOLPE } from '@/render/vfx/coreografias/mordidas'
import { AUMENTOS_DEFENSIVOS_POR_GOLPE } from '@/render/vfx/coreografias/aumentosDefensivos'
import { AUMENTOS_MISTOS_POR_GOLPE } from '@/render/vfx/coreografias/aumentosMistos'
import { AUMENTOS_OFENSIVOS_POR_GOLPE } from '@/render/vfx/coreografias/aumentosOfensivos'
import { BARREIRAS_POR_GOLPE } from '@/render/vfx/coreografias/barreiras'
import { ARMADILHAS_POR_GOLPE } from '@/render/vfx/coreografias/armadilhas'
import { MANHAS_POR_GOLPE } from '@/render/vfx/coreografias/manhas'
import { REDUCOES_HOSTIS_POR_GOLPE } from '@/render/vfx/coreografias/reducoesHostis'
import { STATUS_EM_AREA_POR_GOLPE } from '@/render/vfx/coreografias/statusEmArea'
import { TRAVAS_POR_GOLPE } from '@/render/vfx/coreografias/travas'
import { PRAGAS_POR_GOLPE } from '@/render/vfx/coreografias/pragas'
import { PREPAROS_POR_GOLPE } from '@/render/vfx/coreografias/preparos'
import { SONO_POR_GOLPE } from '@/render/vfx/coreografias/sono'
import { CONDICOES_POR_GOLPE } from '@/render/vfx/coreografias/condicoes'
import { CONFUSAO_POR_GOLPE } from '@/render/vfx/coreografias/confusao'
import { LIGEIREZA_POR_GOLPE } from '@/render/vfx/coreografias/ligeireza'
import { ENERGIAS_POR_GOLPE } from '@/render/vfx/coreografias/energias'
import { CLIMA_POR_GOLPE } from '@/render/vfx/coreografias/clima'
import { PUNHOS_PESADOS_POR_GOLPE } from '@/render/vfx/coreografias/punhosPesados'
import { VENTOS_EM_AREA_POR_GOLPE, VENTOS_POR_GOLPE } from '@/render/vfx/coreografias/ventos'
import { ONDAS_EM_AREA_POR_GOLPE, ONDAS_POR_GOLPE } from '@/render/vfx/coreografias/ondas'
import { EXPLOSOES_EM_AREA_POR_GOLPE, EXPLOSOES_POR_GOLPE } from '@/render/vfx/coreografias/explosoes'
import { LUZES_EM_AREA_POR_GOLPE, LUZES_POR_GOLPE } from '@/render/vfx/coreografias/luzes'
import { MENTES_POR_GOLPE } from '@/render/vfx/coreografias/mentes'
import { SONS_EM_AREA_POR_GOLPE, SONS_POR_GOLPE } from '@/render/vfx/coreografias/sons'
import { NEVOAS_EM_AREA_POR_GOLPE, NEVOAS_POR_GOLPE } from '@/render/vfx/coreografias/nevoas'
import { SOPROS_POR_GOLPE } from '@/render/vfx/coreografias/sopros'
import { PEDRAS_EM_AREA_POR_GOLPE, PEDRAS_POR_GOLPE } from '@/render/vfx/coreografias/pedras'
import { RAJADAS_POR_GOLPE } from '@/render/vfx/coreografias/rajadas'
import { ESFERAS_POR_GOLPE } from '@/render/vfx/coreografias/esferas'
import { LUTA_EM_AREA_POR_GOLPE, LUTA_POR_GOLPE } from '@/render/vfx/coreografias/lutaCorpo'
import { TRUQUES_POR_GOLPE } from '@/render/vfx/coreografias/truques'
import { PERFURAR_POR_GOLPE } from '@/render/vfx/coreografias/perfurar'
import { APERTOS_POR_GOLPE } from '@/render/vfx/coreografias/apertos'
import { CAUDAS_POR_GOLPE } from '@/render/vfx/coreografias/caudas'
import { SOME_E_VOLTA_POR_GOLPE } from '@/render/vfx/coreografias/someEVolta'
import { INVESTIDAS_POR_GOLPE } from '@/render/vfx/coreografias/investidas'
import { GARRAS_POR_GOLPE } from '@/render/vfx/coreografias/garras'
import { LAMINAS_POR_GOLPE } from '@/render/vfx/coreografias/laminas'
import { CHUTES_POR_GOLPE } from '@/render/vfx/coreografias/chutes'
import { CABECADAS_POR_GOLPE, INVESTIDAS_ELEMENTAIS_POR_GOLPE } from '@/render/vfx/coreografias/cargas'
import { ROLAMENTOS_POR_GOLPE } from '@/render/vfx/coreografias/rolamentos'
import { FURIAS_POR_GOLPE } from '@/render/vfx/coreografias/furias'
import { tierDoPoder } from '@/data/tierDoVfx'
import { REGISTRO_DE_AREA, REGISTRO_SINGLE } from '@/render/vfx/registro'
import { retanguloDoEfeito } from '@/render/vfx/desenharVfx'
import { PELES, paletaDaPele } from '@/render/vfx/paletas'
import { desenharPixelizado } from '@/render/vfx/pixelizador'
import { desenharLuz } from '@/render/vfx/luz'
import type { EntradaDeCoreografia, Tier } from '@/render/vfx/tipos'

// ---------------------------------------------------------------------------
// Catalogo do lab: tipo -> 7 golpes-vitrine
// ---------------------------------------------------------------------------

interface GolpeDoLab {
  id: string; tipo: ElementType; area: boolean; tier: Tier; entrada: EntradaDeCoreografia; atacante: string
  /** Piloto de metodo novo: a esquerda mostra ESTA coreografia (a atual) no lugar da tira. */
  antes?: EntradaDeCoreografia
  soco?: boolean
  beam?: boolean
  /** Família de golpes (09/10): aparece no seletor como "Família: <nome>". */
  familia?: string
}

// Chave = tipo (ElementType) ou "Família: <nome>" (golpes com efeito próprio, por forma).
const TIPOS_DO_LAB: Partial<Record<string, GolpeDoLab[]>> = {
  FIRE: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_FOGO.single[t], tipo: 'FIRE' as const, area: false, tier: t, entrada: FOGO_SINGLE[t], atacante: 'charmander' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_FOGO.area[t], tipo: 'FIRE' as const, area: true, tier: t, entrada: FOGO_AREA[t], atacante: 'charmander' })),
    { id: 'lava_plume', tipo: 'FIRE' as const, area: true, tier: 2 as const, entrada: FOGO_EM_AREA_POR_GOLPE.lava_plume, atacante: 'charmander' },
  ],
  ELECTRIC: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_ELETRICO.single[t], tipo: 'ELECTRIC' as const, area: false, tier: t, entrada: ELETRICO_SINGLE[t], atacante: 'pikachu' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_ELETRICO.area[t], tipo: 'ELECTRIC' as const, area: true, tier: t, entrada: ELETRICO_AREA[t], atacante: 'pikachu' })),
  ],
  WATER: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DA_AGUA.single[t], tipo: 'WATER' as const, area: false, tier: t, entrada: AGUA_SINGLE[t], atacante: 'squirtle' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DA_AGUA.area[t], tipo: 'WATER' as const, area: true, tier: t, entrada: AGUA_AREA[t], atacante: 'squirtle' })),
  ],
  GRASS: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DA_GRAMA.single[t], tipo: 'GRASS' as const, area: false, tier: t, entrada: GRAMA_SINGLE[t], atacante: 'bulbasaur' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DA_GRAMA.area[t], tipo: 'GRASS' as const, area: true, tier: t, entrada: GRAMA_AREA[t], atacante: 'bulbasaur' })),
  ],
  NORMAL: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_NORMAL.single[t], tipo: 'NORMAL' as const, area: false, tier: t, entrada: NORMAL_SINGLE[t], atacante: 'eevee' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_NORMAL.area[t], tipo: 'NORMAL' as const, area: true, tier: t, entrada: NORMAL_AREA[t], atacante: 'eevee' })),
  ],
  // Sem A1: nenhum golpe de lutador cai nele (ver coreografias/lutador.ts).
  FIGHTING: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_LUTADOR.single[t], tipo: 'FIGHTING' as const, area: false, tier: t, entrada: LUTADOR_SINGLE[t], atacante: 'machop' })),
    ...([2, 3] as const).map(t => ({ id: VITRINE_DO_LUTADOR.area[t], tipo: 'FIGHTING' as const, area: true, tier: t, entrada: LUTADOR_AREA[t]!, atacante: 'machop' })),
  ],
  FLYING: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_VOADOR.single[t], tipo: 'FLYING' as const, area: false, tier: t, entrada: VOADOR_SINGLE[t], atacante: 'pidgey' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_VOADOR.area[t], tipo: 'FLYING' as const, area: true, tier: t, entrada: VOADOR_AREA[t], atacante: 'pidgey' })),
  ],
  POISON: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_VENENO.single[t], tipo: 'POISON' as const, area: false, tier: t, entrada: VENENO_SINGLE[t], atacante: 'ekans' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_VENENO.area[t], tipo: 'POISON' as const, area: true, tier: t, entrada: VENENO_AREA[t], atacante: 'ekans' })),
  ],
  GROUND: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DA_TERRA.single[t], tipo: 'GROUND' as const, area: false, tier: t, entrada: TERRA_SINGLE[t], atacante: 'sandshrew' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DA_TERRA.area[t], tipo: 'GROUND' as const, area: true, tier: t, entrada: TERRA_AREA[t], atacante: 'sandshrew' })),
  ],
  PSYCHIC: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_PSIQUICO.single[t], tipo: 'PSYCHIC' as const, area: false, tier: t, entrada: PSIQUICO_SINGLE[t], atacante: 'espeon' })),
    ...([2, 3] as const).map(t => ({ id: VITRINE_DO_PSIQUICO.area[t], tipo: 'PSYCHIC' as const, area: true, tier: t, entrada: PSIQUICO_AREA[t]!, atacante: 'espeon' })),
  ],
  BUG: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_INSETO.single[t], tipo: 'BUG' as const, area: false, tier: t, entrada: INSETO_SINGLE[t], atacante: 'scyther' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_INSETO.area[t], tipo: 'BUG' as const, area: true, tier: t, entrada: INSETO_AREA[t], atacante: 'scyther' })),
  ],
  ROCK: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DA_ROCHA.single[t], tipo: 'ROCK' as const, area: false, tier: t, entrada: ROCHA_SINGLE[t], atacante: 'geodude' })),
    ...([2, 3] as const).map(t => ({ id: VITRINE_DA_ROCHA.area[t], tipo: 'ROCK' as const, area: true, tier: t, entrada: ROCHA_AREA[t]!, atacante: 'geodude' })),
  ],
  FAIRY: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DA_FADA.single[t], tipo: 'FAIRY' as const, area: false, tier: t, entrada: FADA_SINGLE[t], atacante: 'clefairy' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DA_FADA.area[t], tipo: 'FAIRY' as const, area: true, tier: t, entrada: FADA_AREA[t], atacante: 'clefairy' })),
  ],
  DARK: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_SOMBRIO.single[t], tipo: 'DARK' as const, area: false, tier: t, entrada: SOMBRIO_SINGLE[t], atacante: 'umbreon' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_SOMBRIO.area[t], tipo: 'DARK' as const, area: true, tier: t, entrada: SOMBRIO_AREA[t], atacante: 'umbreon' })),
  ],
  STEEL: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_ACO.single[t], tipo: 'STEEL' as const, area: false, tier: t, entrada: ACO_SINGLE[t], atacante: 'magnemite' })),
    ...([2, 3] as const).map(t => ({ id: VITRINE_DO_ACO.area[t], tipo: 'STEEL' as const, area: true, tier: t, entrada: ACO_AREA[t]!, atacante: 'magnemite' })),
  ],
  ICE: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_GELO.single[t], tipo: 'ICE' as const, area: false, tier: t, entrada: GELO_SINGLE[t], atacante: 'jynx' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_GELO.area[t], tipo: 'ICE' as const, area: true, tier: t, entrada: GELO_AREA[t], atacante: 'jynx' })),
  ],
  GHOST: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_FANTASMA.single[t], tipo: 'GHOST' as const, area: false, tier: t, entrada: FANTASMA_SINGLE[t], atacante: 'gengar' })),
    ...([2, 3] as const).map(t => ({ id: VITRINE_DO_FANTASMA.area[t], tipo: 'GHOST' as const, area: true, tier: t, entrada: FANTASMA_AREA[t]!, atacante: 'gengar' })),
  ],
  DRAGON: [
    ...([1, 2, 3, 4] as const).map(t => ({ id: VITRINE_DO_DRAGAO.single[t], tipo: 'DRAGON' as const, area: false, tier: t, entrada: DRAGAO_SINGLE[t], atacante: 'dratini' })),
    ...([1, 2, 3] as const).map(t => ({ id: VITRINE_DO_DRAGAO.area[t], tipo: 'DRAGON' as const, area: true, tier: t, entrada: DRAGAO_AREA[t], atacante: 'dratini' })),
  ],
}

// Os socos ficam no tipo do catálogo, comparados com a coreografia anterior.
for (const [id, entrada] of Object.entries(SOCOS_POR_GOLPE)) {
  const g = getAbility(id)!
  const tier = tierDoPoder(g.power, false)
  ;(TIPOS_DO_LAB[g.type] ??= []).push({ id, tipo: g.type, area: false, tier, entrada,
    atacante: 'hitmonchan', antes: REGISTRO_SINGLE[g.type]?.[tier], soco: true })
}

// Beams preservam o comparativo anterior e usam espaço para ler a viagem.
const ATACANTES_DE_BEAM: Record<string, string> = { ice_beam: 'lapras', aurora_beam: 'dewgong',
  psybeam: 'espeon', signal_beam: 'venomoth', charge_beam: 'magnemite',
  bubble_beam: 'squirtle', solar_beam: 'bulbasaur', hyper_beam: 'gyarados' }
for (const [id, entrada] of Object.entries(BEAMS_POR_GOLPE)) {
  const g = getAbility(id)!, tier = tierDoPoder(g.power, false)
  ;(TIPOS_DO_LAB[g.type] ??= []).push({ id, tipo: g.type, area: false, tier, entrada,
    atacante: ATACANTES_DE_BEAM[id], antes: BEAMS_COM_IMPACTO_ANTERIOR[id], beam: true })
}

// Famílias por forma (09/10, docs/planos/2026-10-09-familias-de-golpes.md):
// a esquerda mostra o efeito ATUAL do jogo (coreografia do tipo no tier do
// golpe), a direita o efeito próprio do golpe, ainda fora do registro.
function familiaNoLab(nome: string, golpes: Record<string, EntradaDeCoreografia>, atacantes: Record<string, string>, area = false): void {
  for (const [id, entrada] of Object.entries(golpes)) {
    const g = getAbility(id)!, tier = tierDoPoder(g.power, area)
    ;(TIPOS_DO_LAB[`Família: ${nome}`] ??= []).push({ id, tipo: g.type, area, tier, entrada,
      atacante: atacantes[id], antes: (area ? REGISTRO_DE_AREA : REGISTRO_SINGLE)[g.type]?.[tier], familia: nome })
  }
}
familiaNoLab('Mordida', MORDIDAS_POR_GOLPE, { bite: 'umbreon', crunch: 'umbreon', hyper_fang: 'rattata',
  super_fang: 'rattata', thunder_fang: 'pikachu', ice_fang: 'jynx', fire_fang: 'charmander',
  poison_fang: 'ekans', bug_bite: 'scyther', leech_life: 'scyther' })
familiaNoLab('Investida', INVESTIDAS_POR_GOLPE, { tackle: 'eevee', quick_attack: 'rattata', extreme_speed: 'eevee',
  take_down: 'eevee', double_edge: 'eevee', body_slam: 'snorlax', giga_impact: 'snorlax', high_horsepower: 'sandshrew',
  last_resort: 'eevee', retaliate: 'rattata', chip_away: 'rattata', facade: 'rattata', return: 'eevee',
  frustration: 'eevee', strength: 'machop', heavy_slam: 'magnemite', u_turn: 'scyther', acrobatics: 'pidgey' })
familiaNoLab('Garra', GARRAS_POR_GOLPE, { scratch: 'charmander', fury_swipes: 'meowth', crush_claw: 'sandshrew',
  metal_claw: 'magnemite', shadow_claw: 'gengar', dragon_claw: 'dratini', false_swipe: 'scyther' })
familiaNoLab('Lâmina', LAMINAS_POR_GOLPE, { slash: 'scyther', night_slash: 'umbreon', karate_chop: 'machop',
  cross_chop: 'machop', psycho_cut: 'espeon', aerial_ace: 'pidgey', razor_shell: 'squirtle', fury_cutter: 'scyther',
  cross_poison: 'ekans' })
familiaNoLab('Chute', CHUTES_POR_GOLPE, { jump_kick: 'hitmonlee', high_jump_kick: 'hitmonlee', rolling_kick: 'hitmonlee',
  triple_kick: 'hitmontop', low_kick: 'machop', low_sweep: 'machop', mega_kick: 'hitmonlee', blaze_kick: 'charmander',
  stomp: 'snorlax', stomping_tantrum: 'sandshrew' })
familiaNoLab('Investida elemental', INVESTIDAS_ELEMENTAIS_POR_GOLPE, { wild_charge: 'pikachu', spark: 'pikachu',
  volt_switch: 'magnemite', flare_blitz: 'charmander', flame_charge: 'charmander', aqua_jet: 'squirtle', dragon_rush: 'dratini' })
familiaNoLab('Cabeçada', CABECADAS_POR_GOLPE, { skull_bash: 'squirtle', zen_headbutt: 'espeon', iron_head: 'magnemite',
  head_smash: 'geodude', wood_hammer: 'bulbasaur' })
familiaNoLab('Rolamento', ROLAMENTOS_POR_GOLPE, { rollout: 'geodude', ice_ball: 'jynx', rapid_spin: 'squirtle',
  gyro_ball: 'magnemite', steamroller: 'scyther', flame_wheel: 'charmander' })
familiaNoLab('Fúria', FURIAS_POR_GOLPE, { thrash: 'snorlax', petal_dance: 'bulbasaur' })
familiaNoLab('Some e volta', SOME_E_VOLTA_POR_GOLPE, { 'fly': 'pidgey', 'bounce': 'pidgey', 'sky_drop': 'pidgey', 'dive': 'squirtle', 'dig': 'sandshrew', 'shadow_sneak': 'gengar', 'brave_bird': 'pidgey', 'feint_attack': 'umbreon', 'feint': 'eevee' })
familiaNoLab('Cauda', CAUDAS_POR_GOLPE, { 'power_whip': 'bulbasaur', 'slam': 'ekans', 'aqua_tail': 'squirtle', 'poison_tail': 'ekans', 'dragon_tail': 'dratini', 'steel_wing': 'pidgey', 'wing_attack': 'pidgey', 'needle_arm': 'bulbasaur' })
familiaNoLab('Aperto', APERTOS_POR_GOLPE, { 'wrap': 'ekans', 'bind': 'ekans', 'constrict': 'ekans', 'wring_out': 'snorlax', 'clamp': 'squirtle', 'vice_grip': 'scyther', 'crabhammer': 'squirtle' })
familiaNoLab('Perfurar', PERFURAR_POR_GOLPE, { 'horn_attack': 'nidoran_m', 'fury_attack': 'nidoran_m', 'peck': 'pidgey', 'pluck': 'pidgey', 'drill_run': 'sandshrew', 'poison_jab': 'ekans', 'twineedle': 'scyther', 'fell_stinger': 'scyther', 'smart_strike': 'magnemite' })
familiaNoLab('Truque sombrio', TRUQUES_POR_GOLPE, { 'covet': 'eevee', 'thief': 'umbreon', 'knock_off': 'umbreon', 'punishment': 'umbreon', 'payback': 'umbreon', 'assurance': 'umbreon', 'foul_play': 'umbreon' })
familiaNoLab('Luta corporal', LUTA_POR_GOLPE, { 'double_slap': 'jynx', 'wake_up_slap': 'machop', 'smelling_salts': 'machop', 'arm_thrust': 'machop', 'brick_break': 'machop', 'revenge': 'machop', 'counter': 'machop', 'reversal': 'machop', 'endeavor': 'rattata', 'flail': 'rattata', 'vital_throw': 'machop', 'circle_throw': 'machop', 'storm_throw': 'machop', 'seismic_toss': 'machop', 'submission': 'machop', 'superpower': 'machop', 'close_combat': 'machop', 'fake_out': 'meowth', 'double_hit': 'ekans', 'rage': 'rattata', 'final_gambit': 'machop' })
familiaNoLab('Luta corporal', LUTA_EM_AREA_POR_GOLPE, { brutal_swing: 'umbreon' }, true)
familiaNoLab('Esfera', ESFERAS_POR_GOLPE, { 'energy_ball': 'bulbasaur', 'aura_sphere': 'machop', 'focus_blast': 'machop', 'electro_ball': 'pikachu', 'weather_ball': 'eevee', 'mist_ball': 'espeon', 'luster_purge': 'espeon', 'seed_bomb': 'bulbasaur', 'egg_bomb': 'snorlax', 'mud_bomb': 'sandshrew', 'octazooka': 'squirtle', 'vacuum_wave': 'machop' })
familiaNoLab('Rajada', RAJADAS_POR_GOLPE, { 'bullet_seed': 'bulbasaur', 'rock_blast': 'geodude', 'spike_cannon': 'jynx', 'icicle_spear': 'jynx', 'barrage': 'snorlax', 'bone_rush': 'cubone', 'fling': 'umbreon', 'present': 'jynx', 'hidden_power': 'eevee', 'pay_day': 'meowth', 'bonemerang': 'cubone', 'bone_club': 'cubone' })
familiaNoLab('Pedra', PEDRAS_POR_GOLPE, { 'smack_down': 'geodude', 'ancient_power': 'geodude', 'avalanche': 'jynx' })
familiaNoLab('Pedra', PEDRAS_EM_AREA_POR_GOLPE, { precipice_blades: 'sandshrew' }, true)
familiaNoLab('Sopro', SOPROS_POR_GOLPE, { 'brine': 'squirtle', 'frost_breath': 'jynx', 'acid_spray': 'ekans', 'belch': 'snorlax', 'dragon_rage': 'dratini' })
familiaNoLab('Névoa', NEVOAS_POR_GOLPE, { 'smog': 'ekans', 'clear_smog': 'ekans', 'venoshock': 'ekans', 'astonish': 'gengar', 'hex': 'gengar', 'night_shade': 'gengar', 'ominous_wind': 'gengar', 'silver_wind': 'scyther' })
familiaNoLab('Névoa', NEVOAS_EM_AREA_POR_GOLPE, { powder_snow: 'jynx' }, true)
familiaNoLab('Som', SONS_POR_GOLPE, { 'uproar': 'jynx', 'echoed_voice': 'jynx', 'snore': 'snorlax', 'round': 'jynx', 'bug_buzz': 'scyther' })
familiaNoLab('Mente', MENTES_POR_GOLPE, { 'extrasensory': 'espeon', 'psyshock': 'espeon', 'psywave': 'espeon', 'psycho_boost': 'espeon', 'future_sight': 'espeon', 'stored_power': 'espeon', 'heart_stamp': 'jynx', 'mirror_coat': 'espeon', 'doom_desire': 'magnemite' })
familiaNoLab('Luz', LUZES_POR_GOLPE, { 'nuzzle': 'pikachu', 'tri_attack': 'eevee', 'sacred_fire': 'charmander' })
familiaNoLab('Som', SONS_EM_AREA_POR_GOLPE, { boomburst: 'jynx' }, true)
familiaNoLab('Luz', LUZES_EM_AREA_POR_GOLPE, { dazzling_gleam: 'clefairy' }, true)
familiaNoLab('Explosão', EXPLOSOES_POR_GOLPE, { 'overheat': 'charmander', 'burn_up': 'charmander', 'inferno': 'charmander' })
familiaNoLab('Onda', ONDAS_POR_GOLPE, { 'grass_knot': 'bulbasaur', 'waterfall': 'squirtle', 'freeze_dry': 'jynx', 'mirror_shot': 'magnemite', 'aeroblast': 'pidgey', 'zap_cannon': 'magnemite' })
familiaNoLab('Vento', VENTOS_POR_GOLPE, { 'sonic_boom': 'magnemite', 'hurricane': 'pidgey', 'leaf_tornado': 'bulbasaur', 'fire_spin': 'charmander', 'whirlpool': 'squirtle', 'sand_tomb': 'sandshrew', 'infestation': 'scyther', 'absorb': 'bulbasaur', 'mega_drain': 'bulbasaur', 'giga_drain': 'bulbasaur', 'dream_eater': 'espeon' })
familiaNoLab('Explosão', EXPLOSOES_EM_AREA_POR_GOLPE, { self_destruct: 'geodude', aoe50_fire: 'charmander',
  aoe50_water: 'squirtle', aoe50_electric: 'pikachu', aoe50_grass: 'bulbasaur', aoe50_normal: 'eevee' }, true)
familiaNoLab('Onda', ONDAS_EM_AREA_POR_GOLPE, { magnitude: 'sandshrew', muddy_water: 'squirtle', origin_pulse: 'squirtle' }, true)
familiaNoLab('Vento', VENTOS_EM_AREA_POR_GOLPE, { razor_wind: 'pidgey' }, true)
familiaNoLab('Soco pesado', PUNHOS_PESADOS_POR_GOLPE, { 'hammer_arm': 'machop', 'meteor_mash': 'magnemite' })
// Barreiras (12/11): primeira família de golpes de STATUS. O efeito acontece em
// quem usa; a esquerda fica vazia de propósito (hoje o jogo não desenha nada próprio).
familiaNoLab('Barreiras', BARREIRAS_POR_GOLPE, { protect: 'squirtle', detect: 'hitmonlee', endure: 'machop', wide_guard: 'geodude',
  reflect: 'espeon', light_screen: 'espeon', safeguard: 'clefairy', mist: 'jynx', lucky_chant: 'clefairy', aurora_veil: 'jynx' })
familiaNoLab('Clima', CLIMA_POR_GOLPE, { rain_dance: 'squirtle', sunny_day: 'espeon', hail: 'jynx', sandstorm: 'geodude' })
familiaNoLab('Armadilhas', ARMADILHAS_POR_GOLPE, { spikes: 'sandshrew', toxic_spikes: 'ekans', stealth_rock: 'geodude', sticky_web: 'scyther' })
familiaNoLab('Sono', SONO_POR_GOLPE, { sleep_powder: 'oddish', spore: 'paras', hypnosis: 'gengar', sing: 'clefairy', grass_whistle: 'oddish', lovely_kiss: 'jynx' })
familiaNoLab('Condições', CONDICOES_POR_GOLPE, { thunder_wave: 'pikachu', stun_spore: 'oddish', glare: 'ekans', poison_powder: 'oddish',
  toxic: 'ekans', toxic_thread: 'ekans', will_o_wisp: 'gengar' })
familiaNoLab('Confusão', CONFUSAO_POR_GOLPE, { supersonic: 'pidgey', confuse_ray: 'gengar', sweet_kiss: 'clefairy', swagger: 'machop', flatter: 'meowth' })
familiaNoLab('Aumentos ofensivos', AUMENTOS_OFENSIVOS_POR_GOLPE, { swords_dance: 'scyther', howl: 'growlithe', sharpen: 'porygon', meditate: 'machop',
  hone_claws: 'meowth', work_up: 'machop', nasty_plot: 'gengar' })
familiaNoLab('Aumentos defensivos', AUMENTOS_DEFENSIVOS_POR_GOLPE, { harden: 'geodude', withdraw: 'squirtle', defense_curl: 'sandshrew', iron_defense: 'magnemite',
  acid_armor: 'ekans', cotton_guard: 'oddish', amnesia: 'snorlax' })
familiaNoLab('Ligeireza', LIGEIREZA_POR_GOLPE, { agility: 'pidgey', rock_polish: 'geodude', autotomize: 'magnemite', double_team: 'pikachu', minimize: 'clefairy' })
familiaNoLab('Aumentos mistos', AUMENTOS_MISTOS_POR_GOLPE, { dragon_dance: 'dratini', quiver_dance: 'scyther', calm_mind: 'espeon', bulk_up: 'machop',
  coil: 'ekans', growth: 'oddish', shell_smash: 'squirtle' })
familiaNoLab('Energias', ENERGIAS_POR_GOLPE, { cosmic_power: 'clefairy', stockpile: 'snorlax', charge: 'pikachu', magnetic_flux: 'magnemite', barrier: 'espeon', tail_glow: 'scyther' })
familiaNoLab('Reduções hostis', REDUCOES_HOSTIS_POR_GOLPE, { scary_face: 'gengar', screech: 'meowth', metal_sound: 'magnemite', eerie_impulse: 'pikachu',
  smokescreen: 'charmander', sand_attack: 'sandshrew', kinesis: 'espeon', feather_dance: 'pidgey' })
familiaNoLab('Manhas', MANHAS_POR_GOLPE, { confide: 'meowth', memento: 'gengar', tickle: 'meowth', play_nice: 'pikachu',
  baby_doll_eyes: 'eevee', fake_tears: 'clefairy', tearful_look: 'eevee' })
familiaNoLab('Travas', TRAVAS_POR_GOLPE, { disable: 'espeon', torment: 'umbreon', spite: 'gengar', encore: 'clefairy' })
familiaNoLab('Preparos', PREPAROS_POR_GOLPE, { substitute: 'pikachu', focus_energy: 'machop', laser_focus: 'scyther', magnet_rise: 'magnemite', ingrain: 'oddish',
  aqua_ring: 'squirtle', belly_drum: 'snorlax', acupressure: 'machop', destiny_bond: 'gengar', psych_up: 'espeon', aromatherapy: 'oddish',
  heal_bell: 'clefairy', trick_room: 'espeon', haze: 'ekans', perish_song: 'gengar' })
familiaNoLab('Pragas', PRAGAS_POR_GOLPE, { leech_seed: 'oddish', nightmare: 'gengar', curse: 'gengar', embargo: 'umbreon', quash: 'umbreon', roar: 'growlithe',
  yawn: 'snorlax', soak: 'squirtle', lock_on: 'magnemite', mind_reader: 'machop', psycho_shift: 'espeon', guard_swap: 'espeon', power_swap: 'espeon' })
familiaNoLab('Status em área', STATUS_EM_AREA_POR_GOLPE, { growl: 'growlithe', leer: 'ekans', tail_whip: 'eevee', sweet_scent: 'oddish', cotton_spore: 'oddish',
  string_shot: 'scyther', captivate: 'clefairy', poison_gas: 'ekans', venom_drench: 'ekans', teeter_dance: 'clefairy', heal_block: 'espeon' }, true)

// Acabamento de impacto (01/10): fora o FIRE (que tem o dele dentro de cada
// golpe), a esquerda mostra a coreografia SEM o acabamento, pra comparar.
for (const [tipo, golpes] of Object.entries(TIPOS_DO_LAB)) {
  if (tipo === 'FIRE') continue
  for (const g of golpes!) {
    if (g.id === 'bullet_punch') continue
    const e = g.entrada
    g.antes ??= { ...e, desenhar: c => semAcabamento(() => e.desenhar(c)) }
  }
}

// ---------------------------------------------------------------------------
// Escala do jogo (ver render/escalaDoMundo.ts e subBiomaCollision de plains.jpg)
// ---------------------------------------------------------------------------

const ARTE = { escala: 0.8, x: -162.4, y: -149.6 }
const SPAWN = { x: 730, y: 830 }
const TURNO = 1700
/** Altura do "peito" acima do pe — o mesmo `radius * 0.6` do combatSystem. */
const PEITO = 12

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const opt: { velocidade: number; zoom: number; pixel: boolean; congelado: number | null } = { velocidade: 1, zoom: 2.5, pixel: true, congelado: null }

const imagens = new Map<string, HTMLImageElement>()
function imagem(url: string): HTMLImageElement {
  let i = imagens.get(url)
  if (!i) { i = new Image(); i.src = url; imagens.set(url, i) }
  return i
}
const fundo = imagem('/assets/hunt-backgrounds/plains.jpg')

/**
 * Linha da folha PMD pra quem olha na direcao (dx, dy). As 8 linhas sao:
 * baixo, baixo-dir, dir, cima-dir, cima, cima-esq, esq, baixo-esq.
 */
function linhaDaDirecao(dx: number, dy: number): number {
  const oitavo = Math.round(((Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8 // 0 dir, 2 baixo, 4 esq, 6 cima
  return [2, 1, 0, 7, 6, 5, 4, 3][oitavo]
}

// ---------------------------------------------------------------------------
// Entidade com sprite PMD real
// ---------------------------------------------------------------------------

const tinta = document.createElement('canvas')

class Ent {
  anim: AnimName = 'Idle'
  inicio = 0
  cor: string | null = null
  nome: string; x: number; y: number; linha: number
  constructor(nome: string, x: number, y: number, linha: number) {
    this.nome = nome; this.x = x; this.y = y; this.linha = linha
  }

  tocar(anim: AnimName, agora: number): void {
    if (BATTLE_SPRITE_ANIMS[this.nome]?.[anim]) { this.anim = anim; this.inicio = agora }
  }

  desenhar(ctx: CanvasRenderingContext2D, agora: number): void {
    const anims = BATTLE_SPRITE_ANIMS[this.nome]
    let meta = anims?.[this.anim]
    if (!anims || !meta) return
    let ticks = ((agora - this.inicio) * 60) / 1000
    const total = meta.durations.reduce((a, b) => a + b, 0)
    if (this.anim !== 'Idle' && ticks >= total) { this.anim = 'Idle'; this.inicio = agora; meta = anims.Idle!; ticks = 0 }
    if (this.anim === 'Idle') ticks %= meta.durations.reduce((a, b) => a + b, 0)
    let q = 0, acc = 0
    while (q < meta.durations.length - 1 && acc + meta.durations[q] <= ticks) acc += meta.durations[q++]
    ctx.fillStyle = 'rgba(30,50,20,.28)'
    ctx.beginPath(); ctx.ellipse(this.x, this.y + 11, 10, 3.5, 0, 0, 7); ctx.fill()
    const folha = imagem(`/assets/battle-sprites/${this.nome}/${this.anim}-Anim.png`)
    if (!folha.complete || !folha.naturalWidth) return
    const { frameWidth: fw, frameHeight: fh } = meta
    const x = Math.round(this.x - fw / 2), y = Math.round(this.y - fh / 2)
    if (!this.cor) { ctx.drawImage(folha, q * fw, this.linha * fh, fw, fh, x, y, fw, fh); return }
    // Silhueta chapada: o flash de impacto dos tiers 3 e 4.
    tinta.width = fw; tinta.height = fh
    const tc = tinta.getContext('2d')!
    tc.drawImage(folha, q * fw, this.linha * fh, fw, fh, 0, 0, fw, fh)
    tc.globalCompositeOperation = 'source-in'; tc.fillStyle = this.cor; tc.fillRect(0, 0, fw, fh)
    ctx.drawImage(tinta, x, y)
  }
}

// ---------------------------------------------------------------------------
// Cena
// ---------------------------------------------------------------------------

interface Numero { x: number; y: number; t0: number; v: string }
interface Tinta { ent: Ent; cor: string | null; em: number }

class Cena {
  canvas = document.createElement('canvas')
  t = 0 // relogio do par (congela no hit-stop)
  real = 0
  paradoAte = 0
  golpe!: GolpeDoLab
  atk!: Ent
  alvos: Ent[] = []
  figurantes: Ent[] = []
  numeros: Numero[] = []
  tintas: Tinta[] = []
  turnoT0 = 0
  proximoTurno = 0
  turnoId = 0
  impactosFeitos = 0
  Z = 1; vw = 0; vh = 0; cam = { x: 0, y: 0 }

  raiz: HTMLElement
  modo: 'tira' | 'anime'
  constructor(raiz: HTMLElement, modo: 'tira' | 'anime') {
    this.raiz = raiz; this.modo = modo
    raiz.append(this.canvas)
    new ResizeObserver(() => this.medir()).observe(raiz)
  }

  medir(): void {
    const r = this.raiz.getBoundingClientRect(), d = devicePixelRatio || 1
    this.canvas.width = Math.round(r.width * d); this.canvas.height = Math.round(r.height * d)
    // Beam longo precisa caber com os sprites nas telas estreitas do lab.
    const zoom = this.golpe?.beam ? Math.min(opt.zoom, r.width / (Number($<HTMLSelectElement>('distancia').value) + 100)) : opt.zoom
    this.Z = zoom * d
    this.vw = this.canvas.width / this.Z; this.vh = this.canvas.height / this.Z
    this.cam = { x: SPAWN.x - this.vw / 2, y: SPAWN.y - this.vh / 2 }
  }

  montar(golpe: GolpeDoLab): void {
    this.golpe = golpe
    this.t = 0; this.paradoAte = 0; this.numeros = []; this.tintas = []; this.proximoTurno = 0; this.turnoId = 0
    if (golpe.area) {
      // Area: quem lanca no meio, tres alvos espalhados DENTRO do raio real.
      this.atk = new Ent(golpe.atacante, SPAWN.x, SPAWN.y, 0)
      this.alvos = [
        new Ent('doduo', SPAWN.x - 70, SPAWN.y - 30, linhaDaDirecao(70, 30)),
        new Ent('pidgey', SPAWN.x + 80, SPAWN.y - 10, linhaDaDirecao(-80, 10)),
        new Ent('rattata', SPAWN.x + 20, SPAWN.y + 60, linhaDaDirecao(-20, -60)),
      ]
      this.figurantes = []
    } else {
      const metade = golpe.beam ? Number($<HTMLSelectElement>('distancia').value) / 2 : 23
      this.atk = new Ent(golpe.atacante, SPAWN.x - metade - 1, SPAWN.y - 4, linhaDaDirecao(2 * metade, 10))
      this.alvos = [new Ent('doduo', SPAWN.x + metade - 1, SPAWN.y + 6, linhaDaDirecao(-2 * metade, -10))]
      this.figurantes = [new Ent('doduo', SPAWN.x - 90, SPAWN.y - 50, 0), new Ent('pidgey', SPAWN.x + 95, SPAWN.y - 35, 7)]
    }
  }

  passo(dtReal: number): void {
    this.real += dtReal
    // Storyboard: o quadro exato de `congelado` ms, sem andar o relogio.
    if (opt.congelado !== null) this.t = this.turnoT0 + opt.congelado
    else this.t += this.real < this.paradoAte ? 0 : dtReal * opt.velocidade
    if (this.t >= this.proximoTurno) {
      this.turnoT0 = this.t; this.proximoTurno = this.t + TURNO; this.turnoId++; this.impactosFeitos = 0
      this.atk.tocar('Attack', this.t)
    }
    const ms = this.t - this.turnoT0
    const entrada = this.golpe.id === 'bullet_punch' ? undefined : this.modo === 'anime' ? this.golpe.entrada : this.golpe.antes
    const impactos = entrada ? (entrada.impactos?.[this.golpe.tier] ?? []) : [200]
    while (this.impactosFeitos < impactos.length && ms >= impactos[this.impactosFeitos]) {
      this.reagir(this.impactosFeitos === 0)
      this.impactosFeitos++
    }
    // Trocas de cor da silhueta no relogio REAL: o flash nao congela no hit-stop.
    this.tintas = this.tintas.filter(tt => { if (this.real >= tt.em) { tt.ent.cor = tt.cor; return false } return true })
    this.numeros = this.numeros.filter(n => this.t - n.t0 < 700)
  }

  /** A reacao do alvo: o que faz o golpe "doer" — Hurt, silhueta, hit-stop, numero. */
  reagir(primeiro: boolean): void {
    const tier = this.golpe.tier
    const forte = (this.modo === 'anime' || !!this.golpe.antes) && tier >= 3
    for (const a of this.alvos) {
      a.tocar('Hurt', this.t)
      if (forte) {
        a.cor = '#ffffff'
        this.tintas.push({ ent: a, cor: '#1a1024', em: this.real + 45 }, { ent: a, cor: null, em: this.real + 90 })
      } else if (primeiro) {
        a.cor = '#ffffff'
        this.tintas.push({ ent: a, cor: null, em: this.real + 60 })
      }
      if (primeiro) this.numeros.push({ x: a.x, y: a.y - 26, t0: this.t, v: '-' + (120 + (hashTexto(a.nome + this.turnoId) % 300)) })
    }
    if (forte && primeiro) this.paradoAte = this.real + (tier >= 4 ? 90 : 60)
  }

  desenhar(): void {
    const c = this.canvas.getContext('2d')!, Z = this.Z, cam = this.cam
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true
    if (fundo.complete && fundo.naturalWidth) {
      c.drawImage(fundo, (cam.x - ARTE.x) / ARTE.escala, (cam.y - ARTE.y) / ARTE.escala, this.vw / ARTE.escala, this.vh / ARTE.escala, 0, 0, this.canvas.width, this.canvas.height)
    }
    c.setTransform(Z, 0, 0, Z, -cam.x * Z, -cam.y * Z); c.imageSmoothingEnabled = false
    const todos = [...this.figurantes, this.atk, ...this.alvos].sort((a, b) => a.y - b.y)
    for (const e of todos) e.desenhar(c, this.figurantes.includes(e) ? this.real : this.t)

    const ms = this.t - this.turnoT0
    if (this.golpe.id === 'bullet_punch') this.desenharTira(c, ms)
    else if (this.modo === 'anime') this.desenharAnime(c, ms, this.golpe.entrada)
    else if (this.golpe.antes) this.desenharAnime(c, ms, this.golpe.antes)
    else this.desenharTira(c, ms)

    c.font = 'bold 9px system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'
    for (const n of this.numeros) {
      const f = (this.t - n.t0) / 700, y = n.y - 10 * (1 - (1 - f) ** 3)
      c.globalAlpha = 1 - f ** 3
      c.strokeStyle = '#000'; c.lineWidth = 2.5; c.strokeText(n.v, n.x, y)
      c.fillStyle = '#fff'; c.fillText(n.v, n.x, y)
    }
    c.globalAlpha = 1
  }

  pontos(): { origem: { x: number; y: number }; alvo: { x: number; y: number } } {
    const origem = { x: this.atk.x, y: this.atk.y - PEITO }
    const alvo = this.golpe.area ? origem : { x: this.alvos[0].x, y: this.alvos[0].y - PEITO }
    return { origem, alvo }
  }

  desenharAnime(c: CanvasRenderingContext2D, ms: number, entrada: EntradaDeCoreografia): void {
    const g = this.golpe
    const duracao = entrada.duracao[g.tier] ?? 1000
    if (ms > duracao) return
    const { origem, alvo } = this.pontos()
    const raio = g.area ? AOE_RADIUS : 0
    const pele = entrada.pele ?? PELES[g.tipo]
    const contexto = (ctx: CanvasRenderingContext2D) => ({
      ctx, ms, duracao, origem, alvo, raio, tier: g.tier, pele,
      acertos: Number($<HTMLSelectElement>('acertos').value),
      angulo: g.area ? 0 : Math.atan2(alvo.y - origem.y, alvo.x - origem.x),
      rng: rngSemeado(hashTexto(`lab-${this.turnoId}`)),
      pedir: (n: number) => n,
    })
    const pintar = (ctx: CanvasRenderingContext2D) => entrada.desenhar(contexto(ctx))
    const ret = retanguloDoEfeito(origem, alvo, entrada.alcance, raio, entrada.margem)
    if (opt.pixel) desenharPixelizado(c, ret, paletaDaPele(pele), pintar)
    else pintar(c)
    // Camada de luz aditiva (fogo em area no modelo do Effekseer, ver luz.ts).
    const luz = entrada.luz
    if (luz) desenharLuz(c, ret, ctx => luz(contexto(ctx)), { id: `lab-luz-${this.turnoId}`, versao: `${ms}` })
  }

  /** Aproximacao do `drawQuadroDeTira` atual: a tira do golpe, ou a do tipo, a 10 fps. */
  desenharTira(c: CanvasRenderingContext2D, ms: number): void {
    const g = this.golpe
    const tipo = g.tipo
    const arte = vfxDoGolpe(g.id)
    const tira: TiraDeVfx | null = g.area ? (arte?.aoe ?? tiraDeAreaDoElemento(tipo)) : (arte?.single ?? tiraDoElemento(tipo))
    if (!tira) return
    const img = imagem('/' + tira.url)
    if (!img.complete || !img.naturalWidth) return
    const q = Math.floor(ms / 100)
    if (q >= Math.max(tira.quadros, 10)) return
    const fw = img.naturalWidth / tira.quadros, fh = img.naturalHeight
    const tam = g.area ? AOE_RADIUS * 2 * 1.15 : 44 * 1.05 * (tira.escala ?? 1)
    const h = (tam * fh) / fw
    const { origem, alvo } = this.pontos()
    const dir = tira.direcional
    if (g.id === 'bullet_punch') {
      const o = orientacaoDaTira(tira, Math.atan2(alvo.y - origem.y, alvo.x - origem.x))
      const w = fw * o.recorteX
      c.save(); c.translate(alvo.x, alvo.y); c.rotate(o.giroParaOAlvo)
      if (o.espelharY) c.scale(1, -1)
      c.rotate(o.giroDaBase)
      c.drawImage(img, Math.min(q, tira.quadros - 1) * fw + fw - w, 0, w, fh,
        -tam * o.ancoraX + tam * (1 - o.recorteX), -h / 2, tam * o.recorteX, h)
      c.restore()
      return
    }
    const ang = dir ? Math.atan2(alvo.y - origem.y, alvo.x - origem.x) - (dir.anguloBaseGraus * Math.PI) / 180 : 0
    c.save(); c.translate(alvo.x, alvo.y); c.rotate(ang)
    c.drawImage(img, Math.min(q, tira.quadros - 1) * fw, 0, fw, fh, -tam * (dir?.ancoraX ?? 0.5), -h / 2, tam, h)
    c.restore()
  }
}

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------

const cenas = [new Cena($('cena-tira'), 'tira'), new Cena($('cena-anime'), 'anime')]
let tipoAtual = 'FIRE'
let golpeAtual = 2

function rotulo(g: GolpeDoLab): string {
  if (g.familia) return g.familia
  if (g.beam) return 'Beam'
  if (g.soco) return 'Soco'
  return g.area ? 'Área' : 'Single'
}

function montarBotoes(): void {
  const barra = $('golpes')
  barra.innerHTML = ''
  ;(TIPOS_DO_LAB[tipoAtual] ?? []).forEach((g, i) => {
    const b = document.createElement('button')
    b.textContent = `${rotulo(g)} T${g.tier} · ${getAbility(g.id)?.name ?? g.id}`
    b.className = i === golpeAtual ? 'on' : ''
    b.onclick = () => { golpeAtual = i; montarBotoes(); reiniciar() }
    barra.append(b)
  })
}

function reiniciar(): void {
  const g = TIPOS_DO_LAB[tipoAtual]![golpeAtual]
  const escolhido = Number($<HTMLSelectElement>('zoom').value)
  // Area com o raio real (175) nao cabe no zoom de perto: abre a camera.
  opt.zoom = g.area ? Math.min(escolhido, 1.2) : escolhido
  for (const c of cenas) { c.montar(g); c.medir() }
  $('titulo-tira').textContent = g.soco ? 'Anterior: coreografia por tipo' : g.antes ? 'Atual: sem acabamento de impacto' : 'Atual: tira PNG'
  $('titulo-anime').textContent = g.soco ? 'Novo: punho de energia' : g.antes ? 'Novo: com acabamento de impacto' : 'Proposta: coreografia anime pixel'
  if (g.beam) {
    $('titulo-tira').textContent = 'Anterior: impacto da 7.81'
    $('titulo-anime').textContent = 'Novo: colisão sustentada do Beam'
  }
  if (g.familia) {
    $('titulo-tira').textContent = 'Atual no jogo: efeito do tipo'
    $('titulo-anime').textContent = `Novo: família ${g.familia}`
  }
  if (g.id === 'bullet_punch') {
    $('titulo-tira').textContent = 'Bullet Punch: sprite original'
    $('titulo-anime').textContent = 'Bullet Punch: sprite original preservada'
  }
}

const tipoSel = $<HTMLSelectElement>('tipo')
for (const t of Object.keys(TIPOS_DO_LAB)) tipoSel.add(new Option(t, t))
tipoSel.onchange = () => { tipoAtual = tipoSel.value; golpeAtual = 0; montarBotoes(); reiniciar() }
$<HTMLSelectElement>('acertos').onchange = () => { reiniciar(); quadroCongelado() }
$<HTMLSelectElement>('distancia').onchange = () => { reiniciar(); quadroCongelado() }
$<HTMLSelectElement>('quadro').onchange = e => {
  const valor = (e.target as HTMLSelectElement).value
  opt.congelado = valor === '' ? null : Number(valor)
  reiniciar(); quadroCongelado()
}
function quadroCongelado(): void {
  if (opt.congelado !== null) for (const c of cenas) {
    c.passo(0); c.passo(0)
    for (const a of c.alvos) a.cor = null
    c.desenhar()
  }
}
$<HTMLSelectElement>('velocidade').onchange = e => { opt.velocidade = Number((e.target as HTMLSelectElement).value) }
$<HTMLSelectElement>('zoom').onchange = () => reiniciar()
$<HTMLSelectElement>('render').onchange = e => { opt.pixel = (e.target as HTMLSelectElement).value === 'pixel' }

montarBotoes()
reiniciar()

// Gancho do storyboard, por atributo (funciona de fora do mundo da pagina):
// <body data-lab-congelar="ms|vazio" data-lab-golpe="TIPO:indice">.
new MutationObserver(() => {
  const d = document.body.dataset
  opt.congelado = d.labCongelar ? Number(d.labCongelar) : null
  if (d.labGolpe) {
    // Último ":" separa o índice — a chave de família ("Família: Mordida") também tem ":".
    const corte = d.labGolpe.lastIndexOf(':')
    const tipo = d.labGolpe.slice(0, corte), i = d.labGolpe.slice(corte + 1)
    delete d.labGolpe
    tipoAtual = tipo; tipoSel.value = tipo; golpeAtual = Number(i); montarBotoes(); reiniciar()
  }
  // Desenha na hora: com a aba em segundo plano o requestAnimationFrame para.
  // Duas vezes: a primeira abre o turno, a segunda chega no ms pedido.
  if (opt.congelado !== null) for (const c of cenas) {
    c.passo(0); c.passo(0)
    // O flash da silhueta anda no relogio real, que parado nao anda: limpa.
    for (const a of c.alvos) a.cor = null
    c.desenhar()
  }
}).observe(document.body, { attributes: true })

let antes = performance.now()
function quadro(agora: number): void {
  const dt = Math.min(50, agora - antes); antes = agora
  for (const c of cenas) {
    const t0 = performance.now()
    c.passo(dt); c.desenhar()
    $(`stat-${c.modo}`).textContent = `${(performance.now() - t0).toFixed(2)} ms/quadro · câmera ${c.vw | 0}×${c.vh | 0} un.`
  }
  requestAnimationFrame(quadro)
}
requestAnimationFrame(quadro)
