// ITENS SEGURAVEIS (16/12/2026): o que o POKE leva na mao e o que isso faz.
//
// Nomes e efeitos de Pokemon Ultra Sun. O efeito e DADO (`EfeitoSeguravel`), e
// nao codigo por item: o motor le os campos nos mesmos pontos em que ja
// consulta as habilidades (data/traitEffects.ts), e item novo entra aqui sem
// tocar em combatSystem. O teste `itensSeguraveis.test.ts` reprova item sem
// efeito e efeito sem teste.
//
// FICARAM DE FORA, de proposito: Grip Claw e Binding Band (aqui "prender" so
// trava a troca de POKE, nao causa dano, entao os dois nao fariam nada), os
// itens que se gastam, Lucky Punch (Chansey nao esta no elenco), Mega Stones, Z-Crystals e o que depende de sistema que o
// jogo nao tem. Ver docs/planos/2026-12-16-itens-seguraveis-brainstorm.md.
import type { ElementType } from './generated/types'
import type { ClimaTipo } from '@/engine/types'
import { nomeDoTipo } from './nomesDosTipos'
import { RARITIES } from './rarity'

export type DegrauDoSeguravel = 'comum' | 'incomum' | 'raro' | 'epico'
export const NOME_DO_DEGRAU: Record<DegrauDoSeguravel, string> = {
  comum: 'Comum', incomum: 'Incomum', raro: 'Raro', epico: 'Épico',
}
export const ORDEM_DOS_DEGRAUS: readonly DegrauDoSeguravel[] = ['comum', 'incomum', 'raro', 'epico']
export const corDoDegrau = (d: DegrauDoSeguravel): string => RARITIES[d === 'epico' ? 'legendary' : d].color
type Atributo = 'atkFis' | 'atkEsp' | 'def' | 'defEsp' | 'speed'

export interface EfeitoSeguravel {
  /** So funciona nestas especies. Ausente = qualquer uma. */
  especies?: readonly string[]
  /** So funciona em quem ainda pode evoluir (Eviolite). */
  soQuemEvolui?: boolean
  /** Multiplica o PODER dos golpes destes tipos. */
  poderPorTipo?: { tipos: readonly ElementType[]; mult: number }
  poderFisico?: number
  poderEspecial?: number
  /** Multiplica o atributo cru, como os jogos fazem. */
  atributos?: Partial<Record<Atributo, number>>
  danoSuperEfetivo?: number
  dano?: number
  /** Fracao do HP maximo paga uma vez por golpe que causou dano (Life Orb). */
  custoPorGolpe?: number
  /**
   * Choice Band/Specs: so golpes desta categoria. Nos jogos eles prendem a UM
   * golpe, mas aqui cada golpe tem recarga de 3 a 21 s: preso a um so, o POKE
   * passava a luta parado (medido em 16/12/2026).
   */
  soCategoria?: 'physical' | 'special'
  semGolpeDeStatus?: boolean
  /**
   * Metronome: +passo a cada vez que o golpe volta contra o MESMO alvo, ate
   * +teto. Nao exige usos seguidos: a recarga impede repetir em sequencia.
   */
  repeticao?: { passo: number; teto: number }
  estagiosDeCritico?: number
  precisao?: number
  /** Precisao extra quando o portador e mais lento que o alvo. */
  precisaoSeMaisLento?: number
  /** Multiplica a precisao de quem ataca o portador. */
  precisaoDoInimigo?: number
  /** Chance (%) de agir na frente de um alvo mais rapido. */
  chanceDeAgirPrimeiro?: number
  chanceDeFlinch?: number
  /** Fracao do HP maximo curada por turno; `soTipo` fere os outros. */
  curaPorTurno?: { fracao: number; soTipo?: ElementType; danoNosOutros?: number }
  /** Fracao do dano causado que volta como HP. */
  curaDoDano?: number
  dreno?: number
  /** Fracao do HP maximo que o atacante perde ao encostar. */
  danoDeContato?: number
  /** Chance (%) de aguentar com 1 HP um golpe que mataria. */
  chanceDeAguentar?: number
  imuneAClimaEPo?: boolean
  ignoraContato?: boolean
  /** Estes climas, ligados pelo portador, duram 8 turnos a cada 5. */
  prolongaClima?: readonly ClimaTipo[]
  prolongaEscudos?: boolean
  statusNoPortador?: 'poison' | 'burn'
  /**
   * BERRY (leva 12/2026): comida UMA vez por luta, no fim do turno em que o HP
   * cai ate `limiar` (fracao do maximo) ou, com `curaStatus`, quando ha status.
   * Nao some do save: a luta seguinte comeca com ela de novo. Sem isso cada
   * mordida teria de ser gravada pelo servidor, e o item que se gasta ficou de
   * fora da onda 1 exatamente por isso.
   */
  berry?: { cura?: number; curaStatus?: boolean; limiar: number; tipoDoPresente: ElementType }
  ouro?: number
  expDoPoke?: number
}

/** 8 turnos em vez de 5, a proporcao dos jogos, sobre a duracao deste jogo. */
export const PROLONGAMENTO = 8 / 5

export interface OndeCai {
  /** Cai em qualquer sala destes biomas. */
  biomas?: readonly string[]
  /** Exclusivo destes sub-biomas / salas especiais. */
  subBiomas?: readonly string[]
}

export interface ItemSeguravel {
  id: string
  name: string
  kind: 'held'
  degrau: DegrauDoSeguravel
  description: string
  sellPrice: number
  efeito: EfeitoSeguravel
  onde: OndeCai
}

/** Preco unico de venda ao NPC: o valor de verdade e o do Mercado. */
export const PRECO_VENDA_SEGURAVEL = 2000

type Linha = Omit<ItemSeguravel, 'id' | 'kind' | 'sellPrice'>

const deTipo = (name: string, tipo: ElementType, ...biomas: string[]): Linha => ({
  name, degrau: 'comum', efeito: { poderPorTipo: { tipos: [tipo], mult: 1.2 } }, onde: { biomas },
  description: `Aumenta em 20% o poder dos golpes de ${nomeDoTipo(tipo)}.`,
})
const pedraDeClima = (name: string, climas: ClimaTipo[], nomeDoClima: string, ...biomas: string[]): Linha => ({
  name, degrau: 'incomum', efeito: { prolongaClima: climas }, onde: { biomas },
  description: `${nomeDoClima} que o POKE provocar dura 60% mais.`,
})

const LINHAS: Record<string, Linha> = {
  // --- tipo (comum) ---
  silk_scarf: deTipo('Silk Scarf', 'NORMAL', 'campo_aberto'),
  charcoal: deTipo('Charcoal', 'FIRE', 'igneo'),
  mystic_water: deTipo('Mystic Water', 'WATER', 'marinho', 'aguas_interiores'),
  magnet: deTipo('Magnet', 'ELECTRIC', 'industrial'),
  miracle_seed: deTipo('Miracle Seed', 'GRASS', 'mata'),
  never_melt_ice: deTipo('Never-Melt Ice', 'ICE', 'gelido'),
  black_belt: deTipo('Black Belt', 'FIGHTING', 'urbano'),
  poison_barb: deTipo('Poison Barb', 'POISON', 'urbano'),
  soft_sand: deTipo('Soft Sand', 'GROUND', 'aridos'),
  sharp_beak: deTipo('Sharp Beak', 'FLYING', 'mata', 'aridos'),
  twisted_spoon: deTipo('Twisted Spoon', 'PSYCHIC', 'sagrado'),
  silver_powder: deTipo('Silver Powder', 'BUG', 'mata'),
  hard_stone: deTipo('Hard Stone', 'ROCK', 'subterraneo'),
  spell_tag: deTipo('Spell Tag', 'GHOST', 'sombrio'),
  dragon_fang: deTipo('Dragon Fang', 'DRAGON', 'sagrado'),
  black_glasses: deTipo('Black Glasses', 'DARK', 'sombrio'),
  metal_coat: deTipo('Metal Coat', 'STEEL', 'industrial'),
  // Ultra Sun nao tem item de Fada fora as Plates.
  pixie_plate: deTipo('Pixie Plate', 'FAIRY', 'sagrado'),

  // --- incomum ---
  muscle_band: {
    name: 'Muscle Band', degrau: 'incomum', efeito: { poderFisico: 1.1 }, onde: { biomas: ['campo_aberto', 'sagrado'] },
    description: 'Aumenta em 10% o poder dos golpes físicos.',
  },
  wise_glasses: {
    name: 'Wise Glasses', degrau: 'incomum', efeito: { poderEspecial: 1.1 }, onde: { biomas: ['urbano', 'industrial'] },
    description: 'Aumenta em 10% o poder dos golpes especiais.',
  },
  wide_lens: {
    name: 'Wide Lens', degrau: 'incomum', efeito: { precisao: 1.1 }, onde: { biomas: ['marinho'] },
    description: 'Aumenta em 10% a precisão dos golpes.',
  },
  zoom_lens: {
    name: 'Zoom Lens', degrau: 'incomum', efeito: { precisaoSeMaisLento: 1.2 }, onde: { biomas: ['campo_aberto'] },
    description: 'Aumenta em 20% a precisão contra alvos mais rápidos que o POKE.',
  },
  quick_claw: {
    name: 'Quick Claw', degrau: 'incomum', efeito: { chanceDeAgirPrimeiro: 20 }, onde: { biomas: ['aguas_interiores', 'aridos'] },
    description: '20% de chance de o golpe sair na frente de um alvo mais rápido.',
  },
  heat_rock: pedraDeClima('Heat Rock', ['sol'], 'O sol forte', 'igneo'),
  damp_rock: pedraDeClima('Damp Rock', ['chuva'], 'A chuva', 'marinho', 'aguas_interiores'),
  smooth_rock: pedraDeClima('Smooth Rock', ['areia'], 'A tempestade de areia', 'aridos'),
  icy_rock: pedraDeClima('Icy Rock', ['granizo', 'neve'], 'O granizo ou a neve', 'gelido'),
  light_clay: {
    name: 'Light Clay', degrau: 'incomum', efeito: { prolongaEscudos: true }, onde: { biomas: ['subterraneo'] },
    description: 'Reflect, Light Screen e Aurora Veil do POKE duram 60% mais.',
  },
  big_root: {
    name: 'Big Root', degrau: 'incomum', efeito: { dreno: 1.3 }, onde: { biomas: ['mata'] },
    description: 'Golpes que drenam HP curam 30% mais.',
  },
  bright_powder: {
    name: 'Bright Powder', degrau: 'incomum', efeito: { precisaoDoInimigo: 0.9 }, onde: { biomas: ['mata', 'sombrio'] },
    description: 'Reduz em 10% a precisão de quem ataca o POKE.',
  },
  safety_goggles: {
    name: 'Safety Goggles', degrau: 'incomum', efeito: { imuneAClimaEPo: true }, onde: { biomas: ['aridos', 'industrial'] },
    description: 'Protege do dano do clima e dos golpes de pó.',
  },
  protective_pads: {
    name: 'Protective Pads', degrau: 'incomum', efeito: { ignoraContato: true }, onde: { biomas: ['subterraneo'] },
    description: 'O POKE não sofre os efeitos de encostar no alvo.',
  },

  // --- raro ---
  scope_lens: {
    name: 'Scope Lens', degrau: 'raro', efeito: { estagiosDeCritico: 1 }, onde: { subBiomas: ['factory', 'silph-co'] },
    description: 'Triplica a chance de acerto crítico.',
  },
  razor_claw: {
    name: 'Razor Claw', degrau: 'raro', efeito: { estagiosDeCritico: 1 }, onde: { subBiomas: ['badlands'] },
    description: 'Triplica a chance de acerto crítico.',
  },
  kings_rock: {
    name: "King's Rock", degrau: 'raro', efeito: { chanceDeFlinch: 10 }, onde: { subBiomas: ['waterfall'] },
    description: 'Golpes de dano têm 10% de chance de fazer o alvo perder a vez.',
  },
  razor_fang: {
    name: 'Razor Fang', degrau: 'raro', efeito: { chanceDeFlinch: 10 }, onde: { subBiomas: ['coral-reef'] },
    description: 'Golpes de dano têm 10% de chance de fazer o alvo perder a vez.',
  },
  expert_belt: {
    name: 'Expert Belt', degrau: 'raro', efeito: { danoSuperEfetivo: 1.2 }, onde: { subBiomas: ['dojo'] },
    description: 'Golpes superefetivos causam 20% mais dano.',
  },
  shell_bell: {
    name: 'Shell Bell', degrau: 'raro', efeito: { curaDoDano: 1 / 8 }, onde: { subBiomas: ['shoal-cave'] },
    description: 'Recupera HP igual a 1/8 do dano causado.',
  },
  rocky_helmet: {
    name: 'Rocky Helmet', degrau: 'raro', efeito: { danoDeContato: 1 / 6 }, onde: { subBiomas: ['canyon'] },
    description: 'Quem acerta o POKE com golpe físico perde 1/6 do HP máximo.',
  },
  focus_band: {
    name: 'Focus Band', degrau: 'raro', efeito: { chanceDeAguentar: 10 }, onde: { subBiomas: ['meditation-shrine'] },
    description: '10% de chance de aguentar com 1 de HP um golpe que derrubaria o POKE.',
  },
  metronome: {
    name: 'Metronome', degrau: 'raro', efeito: { repeticao: { passo: 0.2, teto: 1 } }, onde: { subBiomas: ['town'] },
    description: 'Cada vez que um golpe se repete contra o mesmo alvo, causa 20% mais dano, até dobrar.',
  },
  black_sludge: {
    name: 'Black Sludge', degrau: 'raro', onde: { subBiomas: ['swamp'] },
    efeito: { curaPorTurno: { fracao: 1 / 16, soTipo: 'POISON', danoNosOutros: 1 / 8 } },
    description: 'Cura 1/16 do HP por turno em POKE Venenoso. Qualquer outro tipo perde 1/8.',
  },
  toxic_orb: {
    name: 'Toxic Orb', degrau: 'raro', efeito: { statusNoPortador: 'poison' }, onde: { subBiomas: ['mushroom-glade'] },
    description: 'Envenena o próprio POKE durante a luta.',
  },
  flame_orb: {
    name: 'Flame Orb', degrau: 'raro', efeito: { statusNoPortador: 'burn' }, onde: { subBiomas: ['burned-tower'] },
    description: 'Queima o próprio POKE durante a luta.',
  },
  light_ball: {
    name: 'Light Ball', degrau: 'raro', onde: { subBiomas: ['pikachu-colony'] },
    efeito: { especies: ['pikachu'], atributos: { atkFis: 2, atkEsp: 2 } },
    description: 'Dobra o Ataque e o Ataque Especial do Pikachu.',
  },
  thick_club: {
    name: 'Thick Club', degrau: 'raro', onde: { subBiomas: ['pokemon-tower'] },
    efeito: { especies: ['cubone', 'marowak'], atributos: { atkFis: 2 } },
    description: 'Dobra o Ataque de Cubone e Marowak.',
  },
  stick: {
    name: 'Stick', degrau: 'raro', onde: { subBiomas: ['ilex-forest'] },
    efeito: { especies: ['farfetch_d'], estagiosDeCritico: 2 },
    description: "Aumenta muito a chance de acerto crítico do Farfetch'd.",
  },
  metal_powder: {
    name: 'Metal Powder', degrau: 'raro', onde: { subBiomas: ['pokemon-mansion'] },
    efeito: { especies: ['ditto'], atributos: { def: 2 } },
    description: 'Dobra a Defesa do Ditto.',
  },
  quick_powder: {
    name: 'Quick Powder', degrau: 'raro', onde: { subBiomas: ['pokemon-mansion'] },
    efeito: { especies: ['ditto'], atributos: { speed: 2 } },
    description: 'Dobra a Velocidade do Ditto.',
  },
  deep_sea_tooth: {
    name: 'Deep Sea Tooth', degrau: 'raro', onde: { subBiomas: ['abandoned-ship'] },
    efeito: { especies: ['clamperl'], atributos: { atkEsp: 2 } },
    description: 'Dobra o Ataque Especial do Clamperl.',
  },
  deep_sea_scale: {
    name: 'Deep Sea Scale', degrau: 'raro', onde: { subBiomas: ['abandoned-ship'] },
    efeito: { especies: ['clamperl'], atributos: { defEsp: 2 } },
    description: 'Dobra a Defesa Especial do Clamperl.',
  },
  soul_dew: {
    name: 'Soul Dew', degrau: 'raro', onde: { subBiomas: ['mirage-island'] },
    efeito: { especies: ['latios', 'latias'], poderPorTipo: { tipos: ['PSYCHIC', 'DRAGON'], mult: 1.2 } },
    description: 'Aumenta em 20% os golpes Psíquicos e de Dragão de Latios e Latias.',
  },

  // --- epico ---
  life_orb: {
    name: 'Life Orb', degrau: 'epico', efeito: { dano: 1.3, custoPorGolpe: 1 / 10 },
    onde: { subBiomas: ['victory-road', 'mt-silver-summit'] },
    description: 'Golpes causam 30% mais dano, mas cada um custa 1/10 do HP máximo.',
  },
  choice_band: {
    name: 'Choice Band', degrau: 'epico', efeito: { atributos: { atkFis: 1.5 }, soCategoria: 'physical', semGolpeDeStatus: true }, onde: { subBiomas: ['dojo'] },
    description: 'Aumenta o Ataque em 50%, mas o POKE só usa golpes físicos.',
  },
  choice_specs: {
    name: 'Choice Specs', degrau: 'epico', efeito: { atributos: { atkEsp: 1.5 }, soCategoria: 'special', semGolpeDeStatus: true }, onde: { subBiomas: ['laboratory'] },
    description: 'Aumenta o Ataque Especial em 50%, mas o POKE só usa golpes especiais.',
  },
  choice_scarf: {
    name: 'Choice Scarf', degrau: 'epico', efeito: { atributos: { speed: 1.5 }, semGolpeDeStatus: true }, onde: { subBiomas: ['cycling-road'] },
    description: 'Aumenta a Velocidade em 50%, mas impede golpes de status.',
  },
  // --- berries (leva 12/2026) ---
  oran_berry: {
    name: 'Oran Berry', degrau: 'comum', efeito: { berry: { cura: 0.15, limiar: 0.5, tipoDoPresente: 'POISON' } },
    onde: { biomas: ['campo_aberto', 'mata'] },
    description: 'Uma vez por luta, com metade do HP ou menos, recupera 15% do HP máximo.',
  },
  sitrus_berry: {
    name: 'Sitrus Berry', degrau: 'incomum', efeito: { berry: { cura: 0.25, limiar: 0.5, tipoDoPresente: 'PSYCHIC' } },
    onde: { biomas: ['mata', 'aguas_interiores', 'sagrado'] },
    description: 'Uma vez por luta, com metade do HP ou menos, recupera 25% do HP máximo.',
  },
  lum_berry: {
    name: 'Lum Berry', degrau: 'raro', efeito: { berry: { curaStatus: true, limiar: 1, tipoDoPresente: 'FLYING' } },
    onde: { biomas: ['sagrado', 'gelido', 'igneo'] },
    description: 'Uma vez por luta, cura qualquer problema de status assim que ele aparece.',
  },
  leftovers: {
    name: 'Leftovers', degrau: 'epico', efeito: { curaPorTurno: { fracao: 1 / 16 } }, onde: { subBiomas: ['celadon-mansion'] },
    description: 'Recupera 1/16 do HP máximo por turno.',
  },
  eviolite: {
    name: 'Eviolite', degrau: 'epico', onde: { subBiomas: ['mt-moon'] },
    efeito: { soQuemEvolui: true, atributos: { def: 1.5, defEsp: 1.5 } },
    description: 'Aumenta em 50% as duas Defesas de um POKE que ainda pode evoluir.',
  },
  assault_vest: {
    name: 'Assault Vest', degrau: 'epico', efeito: { atributos: { defEsp: 1.5 }, semGolpeDeStatus: true }, onde: { subBiomas: ['rocket-hideout'] },
    description: 'Aumenta a Defesa Especial em 50%, mas impede golpes de status.',
  },
  amulet_coin: {
    // Nos jogos dobra. Aqui +25% (decisao de 16/12/2026): o dobro viraria item
    // obrigatorio e inflacionaria o Mercado.
    name: 'Amulet Coin', degrau: 'epico', efeito: { ouro: 1.25 }, onde: { subBiomas: ['celadon-mansion'] },
    description: 'Aumenta em 25% o ouro dos inimigos derrotados.',
  },
  lucky_egg: {
    name: 'Lucky Egg', degrau: 'epico', efeito: { expDoPoke: 1.5 }, onde: { subBiomas: ['safari-zone'] },
    description: 'O POKE ganha 50% mais EXP.',
  },
}

export const ITENS_SEGURAVEIS: Record<string, ItemSeguravel> = Object.fromEntries(
  Object.entries(LINHAS).map(([id, linha]) => [id, { id, kind: 'held' as const, sellPrice: PRECO_VENDA_SEGURAVEL, ...linha }]),
)

export function itemSeguravel(id: string | null | undefined): ItemSeguravel | null {
  return id ? ITENS_SEGURAVEIS[id] ?? null : null
}
