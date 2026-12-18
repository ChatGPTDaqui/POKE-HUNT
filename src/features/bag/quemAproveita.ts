// Quem da equipe aproveita um item da Mochila, e por que. Alimenta a bolha que
// abre ao passar o mouse e a ficha do item. Le as mesmas regras do combate
// (arsenal ativo, categoria do golpe, aviso do item): a dica nunca recomenda o
// que a luta ignora.
import { CLIMA_DO_GOLPE, getAbility, isDamagingAbility } from '@/data/abilities'
import { resolveAbilityCategory } from '@/data/abilityCategory'
import { golpesUtilizaveis } from '@/data/activeAbilities'
import { ITEMS } from '@/data/items'
import { aceitaTm, TM_ITEMS } from '@/data/maquinas'
import { nomeDoTipo } from '@/data/nomesDosTipos'
import { SPECIES, opcoesDeEvolucao, type PokeInstance } from '@/data/pokes'
import { nomeDoStatus } from '@/data/statusEffects'
import { avisoDoItem } from '@/engine/systems/avisoDoItem'
import { efeitoDoItemDoPoke } from '@/engine/systems/itemSegurado'
import { evolutionStoneRequirement } from '@/engine/systems/progressionSystem'

export interface Aproveita {
  poke: PokeInstance
  motivo: string
  /** Quanto maior, mais o POKE ganha. So serve para ordenar. */
  nota: number
}

export interface DicaDoItem {
  titulo: string
  lista: Aproveita[]
  vazio: string
}

const ESCUDOS = new Set(['reflect', 'light_screen', 'aurora_veil'])
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

function proveitoDoSeguravel(poke: PokeInstance, itemId: string): Omit<Aproveita, 'poke'> | null {
  const efeito = efeitoDoItemDoPoke({ ...poke, itemSegurado: itemId })
  const especie = SPECIES[poke.speciesId]
  if (!efeito || !especie || avisoDoItem(poke, itemId)) return null
  if (efeito.especies) return { nota: 1000, motivo: `Feito para ${especie.name}` }
  if (efeito.soQuemEvolui) return { nota: poke.stats.def + poke.stats.defEsp, motivo: 'Ainda pode evoluir' }

  const golpes = golpesUtilizaveis(poke, especie, false)
    .filter((id) => !poke.disabledAbilities?.[id]).flatMap((id) => getAbility(id) ?? [])
  const deDano = golpes.filter((g) => isDamagingAbility(g))
  const porContagem = (n: number, motivo: string, atributo = 0) => (n > 0 ? { nota: n * 1000 + atributo, motivo } : null)

  if (efeito.poderPorTipo) {
    const { tipos } = efeito.poderPorTipo
    const n = deDano.filter((g) => tipos.includes(g.type)).length
    return porContagem(n, `${plural(n, 'golpe', 'golpes')} de ${tipos.map(nomeDoTipo).join(' ou ')}`)
  }
  const categoria = efeito.soCategoria
    ?? (efeito.poderFisico || efeito.atributos?.atkFis ? 'physical' : efeito.poderEspecial || efeito.atributos?.atkEsp ? 'special' : null)
  if (categoria) {
    const n = deDano.filter((g) => resolveAbilityCategory(g, poke) === categoria).length
    return categoria === 'physical'
      ? porContagem(n, plural(n, 'golpe físico', 'golpes físicos'), poke.stats.atkFis)
      : porContagem(n, plural(n, 'golpe especial', 'golpes especiais'), poke.stats.atkEsp)
  }
  if (efeito.prolongaClima) {
    const g = golpes.find((x) => efeito.prolongaClima!.includes(CLIMA_DO_GOLPE[x.id]))
    return g ? { nota: 1, motivo: `Usa ${g.name}` } : null
  }
  if (efeito.prolongaEscudos) {
    const g = golpes.find((x) => ESCUDOS.has(x.id))
    return g ? { nota: 1, motivo: `Usa ${g.name}` } : null
  }
  if (efeito.dreno) {
    const g = golpes.find((x) => x.drainPercent)
    return g ? { nota: 1, motivo: `Usa ${g.name}` } : null
  }
  if (efeito.precisao || efeito.precisaoSeMaisLento) {
    const n = golpes.filter((g) => g.accuracy > 0 && g.accuracy < 100).length
    return porContagem(n, plural(n, 'golpe que pode errar', 'golpes que podem errar'))
  }
  if (efeito.statusNoPortador) return { nota: 1, motivo: `Aproveita ${nomeDoStatus(efeito.statusNoPortador)}` }

  const { hp, speed, def, defEsp, atkFis, atkEsp } = poke.stats
  if (efeito.chanceDeAgirPrimeiro) return { nota: -speed, motivo: `Velocidade ${speed}` }
  if (efeito.atributos?.speed) return { nota: speed, motivo: `Velocidade ${speed}` }
  if (efeito.atributos?.defEsp) return { nota: defEsp, motivo: `Defesa Especial ${defEsp}` }
  if (efeito.atributos?.def) return { nota: def, motivo: `Defesa ${def}` }
  if (efeito.expDoPoke) return { nota: -poke.level, motivo: 'Nível mais baixo sobe mais rápido' }
  if (efeito.curaPorTurno || efeito.danoDeContato || efeito.chanceDeAguentar || efeito.precisaoDoInimigo
    || efeito.imuneAClimaEPo) return { nota: hp, motivo: `HP ${hp}` }
  if (efeito.ouro) return { nota: poke.level, motivo: `Nv. ${poke.level}` }
  if (deDano.length === 0) return null
  const ataque = Math.max(atkFis, atkEsp)
  return { nota: ataque, motivo: `Ataque ${ataque}` }
}

/** Null = item sem relacao com a equipe (Poké Bolas, por exemplo). */
export function quemAproveita(itemId: string, equipe: readonly PokeInstance[]): DicaDoItem | null {
  const item = ITEMS[itemId]
  if (!item || equipe.length === 0) return null
  const reunir = (avaliar: (p: PokeInstance) => Omit<Aproveita, 'poke'> | null, teto = 6): Aproveita[] => equipe
    .flatMap((poke) => { const r = avaliar(poke); return r ? [{ poke, ...r }] : [] })
    .sort((a, b) => b.nota - a.nota).slice(0, teto)

  switch (item.kind) {
    case 'tm': {
      const golpe = TM_ITEMS[itemId]?.golpe
      return {
        titulo: 'Quem da equipe pode aprender',
        vazio: 'Ninguém da equipe aprende este golpe.',
        lista: reunir((p) => {
          if (!aceitaTm(p.speciesId, itemId)) return null
          const sabe = p.unlockedAbilities.includes(golpe) || Boolean(p.golpesDeMaquina?.includes(golpe))
          return sabe ? { nota: 0, motivo: 'Já sabe' } : { nota: 1, motivo: 'Pode aprender' }
        }),
      }
    }
    case 'held':
      return {
        titulo: 'Quem da equipe mais aproveita',
        vazio: 'Ninguém da equipe aproveita este item agora.',
        lista: reunir((p) => proveitoDoSeguravel(p, itemId), 3),
      }
    case 'stone':
      return {
        titulo: 'Quem da equipe evolui com ela',
        vazio: 'Ninguém da equipe evolui com esta pedra.',
        lista: reunir((p) => {
          const especie = SPECIES[p.speciesId]
          const opcao = especie && opcoesDeEvolucao(especie)
            .find((o) => evolutionStoneRequirement(especie, o)?.itemId === itemId && SPECIES[o.to])
          if (!opcao) return null
          const pronto = p.level >= opcao.atLevel
          return {
            nota: p.level,
            motivo: `${SPECIES[opcao.to].name} ${pronto ? 'já no nível' : `no Nv. ${opcao.atLevel}`}`,
          }
        }),
      }
    case 'potion':
      return {
        titulo: 'Quem da equipe está ferido',
        vazio: 'A equipe está com a vida cheia.',
        lista: reunir((p) => (p.hp > 0 && p.hp < p.stats.hp
          ? { nota: 1 - p.hp / p.stats.hp, motivo: `HP ${Math.ceil(p.hp)}/${p.stats.hp}` } : null)),
      }
    case 'revive':
      return {
        titulo: 'Quem da equipe está desmaiado',
        vazio: 'Ninguém da equipe está desmaiado.',
        lista: reunir((p) => (p.hp <= 0 ? { nota: p.level, motivo: 'Desmaiado' } : null)),
      }
    case 'status_heal':
      return {
        titulo: 'Quem da equipe precisa dele',
        vazio: 'Ninguém da equipe tem este status.',
        lista: reunir((p) => {
          const tipo = p.status?.tipo
          return tipo && item.healsStatus?.includes(tipo) ? { nota: 1, motivo: nomeDoStatus(tipo) } : null
        }),
      }
    default:
      return null
  }
}
