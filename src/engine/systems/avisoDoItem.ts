// Quando um item seguravel PREJUDICA este POKE, e por que. So avisa, nunca
// impede: quem escolhe e o jogador. Usa as mesmas regras do combate (arsenal,
// categoria do golpe, imunidade a status), pra tela nunca discordar da luta.
import { getAbility, isDamagingAbility } from '@/data/abilities'
import { resolveAbilityCategory } from '@/data/abilityCategory'
import { golpesUtilizaveis } from '@/data/activeAbilities'
import { SPECIES, type PokeInstance } from '@/data/pokes'
import { podeReceberStatus } from '@/data/statusEffects'
import { TRAIT_SO_DANO_DIRETO } from '@/data/traitEffects'
import { traitDoPoke, type TraitId } from '@/data/traits'
import { efeitoDoItemDoPoke } from './itemSegurado'
import { traitImuneAoStatus } from './statusSystem'

// Guts fica fora da queimadura: neste jogo ela corta o dano fisico pela metade
// mesmo com a habilidade, entao o saldo da Flame Orb continua negativo.
const APROVEITA_O_STATUS: Record<'poison' | 'burn', readonly TraitId[]> = {
  poison: ['guts', 'toxic_boost', 'poison_heal', 'marvel_scale', 'quick_feet', TRAIT_SO_DANO_DIRETO],
  burn: ['marvel_scale', 'quick_feet'],
}

/** O motivo de o item atrapalhar este POKE, ou null. `itemId` = item a testar. */
export function avisoDoItem(poke: PokeInstance, itemId: string | null | undefined): string | null {
  const efeito = efeitoDoItemDoPoke({ ...poke, itemSegurado: itemId })
  const especie = SPECIES[poke.speciesId]
  if (!efeito || !especie) return null
  const trait = traitDoPoke(poke)
  const golpes = golpesUtilizaveis(poke, especie, false)
    .filter((id) => !poke.disabledAbilities?.[id])
    .flatMap((id) => getAbility(id) ?? [])

  const cura = efeito.curaPorTurno
  if (cura?.soTipo && cura.danoNosOutros && trait !== TRAIT_SO_DANO_DIRETO
    && especie.type !== cura.soTipo && especie.type2 !== cura.soTipo) {
    return 'Este POKE não é Venenoso: vai perder HP a cada turno.'
  }

  const status = efeito.statusNoPortador
  if (status && !traitImuneAoStatus(trait, status)
    && podeReceberStatus(status, { tipo1: especie.type, tipo2: especie.type2, statusAtual: null })
    && !(trait && APROVEITA_O_STATUS[status].includes(trait))
    && !golpes.some((g) => g.id === 'facade')) {
    return status === 'poison'
      ? 'Este POKE não ganha nada com o veneno: só vai perder HP.'
      : 'Este POKE não ganha nada com a queimadura: só vai perder HP e dano físico.'
  }

  const deDano = golpes.filter((g) => isDamagingAbility(g))
  if (deDano.length === 0) return null
  if (efeito.soCategoria) {
    const servem = deDano.filter((g) => resolveAbilityCategory(g, poke) === efeito.soCategoria)
    if (servem.length === 0) {
      return efeito.soCategoria === 'physical'
        ? 'Este POKE não tem golpe físico ativo: o item não aumenta o dano dele.'
        : 'Este POKE não tem golpe especial ativo: o item não aumenta o dano dele.'
    }
    // Metade ou menos do arsenal: com recarga por golpe, sobra tempo parado.
    if (servem.length * 2 <= deDano.length) {
      return `Com este item, o POKE só vai usar ${servem.length} de ${golpes.length} golpes: ${servem.map((g) => g.name).join(', ')}.`
    }
  }
  if (efeito.semGolpeDeStatus) {
    const parados = golpes.filter((g) => !isDamagingAbility(g))
    if (parados.length > 0) return `Com este item, o POKE deixa de usar: ${parados.map((g) => g.name).join(', ')}.`
  }
  return null
}
