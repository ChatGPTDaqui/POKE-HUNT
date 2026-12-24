// Que golpe deixa que estado: o mapa que o teste cobra e que os momentos usam pra
// dizer de onde veio um efeito. Golpe fora daqui nunca leva a culpa.
import { getAbility } from '@/data/abilities'
import { GOLPES_QUE_PRENDEM } from '@/engine/systems/combatSystem'
import { chaveDoEfeito } from './icones'

/** Golpe de status que so o motor conhece (sem statChanges/status/cura no dado) -> o que fica na tela. */
export const GOLPE_QUE_FICA: Record<string, string> = {
  aurora_veil: 'campo:reflect', reflect: 'campo:reflect', light_screen: 'campo:lightScreen', safeguard: 'campo:safeguard',
  mist: 'campo:mist', lucky_chant: 'campo:luckyChant', wide_guard: 'campo:wideGuard',
  protect: 'campo:protegida', detect: 'campo:protegida', endure: 'campo:enduraAtiva', substitute: 'campo:substitutoHp',
  aqua_ring: 'campo:regenPercent', ingrain: 'campo:regenPercent', magnet_rise: 'campo:imuneAoTipoVolatil',
  focus_energy: 'campo:estagioDeCritico', laser_focus: 'campo:proximoGolpeCriticoGarantido',
  lock_on: 'campo:mirado', mind_reader: 'campo:mirado', foresight: 'campo:revelado', odor_sleuth: 'campo:revelado', miracle_eye: 'campo:revelado',
  leech_seed: 'campo:seeded', curse: 'campo:curseDot', nightmare: 'campo:nightmareDot', attract: 'campo:atracaoRestante',
  taunt: 'campo:silenciadoAte', encore: 'campo:forcedAbilityUntil', disable: 'campo:disabledAbilityUntil', torment: 'campo:tormentedUntil',
  embargo: 'campo:embargoRestante', heal_block: 'campo:curaBloqueadaAte', perish_song: 'campo:perishCountdown', yawn: 'campo:yawnTurnos',
  destiny_bond: 'campo:destinyBondAtiva', baton_pass: 'campo:bastao',
  soak: 'campo:tipoForcado', reflect_type: 'campo:tiposEmBatalha', conversion: 'campo:tiposEmBatalha', conversion_2: 'campo:tiposEmBatalha', camouflage: 'campo:tiposEmBatalha',
  mimic: 'campo:golpesCopiados', sketch: 'campo:golpesCopiados', power_split: 'campo:razaoDeAtributos', guard_split: 'campo:razaoDeAtributos',
  gastro_acid: 'campo:traitAnulada', role_play: 'campo:traitTrocada', worry_seed: 'campo:traitTrocada', entrainment: 'campo:traitTrocada',
  transform: 'temp:transformado', tailwind: 'temp:tailwind', telekinesis: 'temp:telekinesis', helping_hand: 'temp:helping_hand',
  power_trick: 'temp:power_trick', follow_me: 'temp:follow_me', rage_powder: 'temp:follow_me', spotlight: 'temp:spotlight',
  imprison: 'temp:imprison', ally_switch: 'temp:ally_switch', spiky_shield: 'temp:spiky_shield', quick_guard: 'temp:quick_guard',
  magic_coat: 'temp:magic_coat', snatch: 'temp:snatch', grudge: 'temp:grudge',
  spider_web: 'temp:sem_fuga', block: 'temp:sem_fuga', mean_look: 'temp:sem_fuga',
  trick_room: 'lugar:trick_room', gravity: 'lugar:gravity', magic_room: 'lugar:magic_room', wonder_room: 'lugar:wonder_room',
  water_sport: 'lugar:water_sport', mud_sport: 'lugar:mud_sport', ion_deluge: 'lugar:ion_deluge',
  grassy_terrain: 'lugar:grassy_terrain', electric_terrain: 'lugar:electric_terrain',
  spikes: 'lugar:spikes', toxic_spikes: 'lugar:toxic_spikes', stealth_rock: 'lugar:stealth_rock', sticky_web: 'lugar:sticky_web',
  // Mexem em atributos por codigo: caem nos desenhos de estagio.
  guard_swap: 'estagio', power_swap: 'estagio', psych_up: 'estagio', acupressure: 'estagio', belly_drum: 'estagio', flash: 'estagio',
  wish: 'desejo',
}

/** O golpe pode ter causado este efeito (id de data/efeitosVisiveis.ts)? Na duvida, nao. */
export function golpeCausa(abilityId: string, efeitoId: string): boolean {
  if (efeitoId.startsWith('status-')) {
    if (abilityId === 'rest') return efeitoId === 'status-sleep'
    return abilityId === 'psycho_shift' || getAbility(abilityId)?.status === efeitoId.slice(7)
  }
  if (efeitoId === 'preso' && GOLPES_QUE_PRENDEM.has(abilityId)) return true
  if (efeitoId === 'lightScreen' && abilityId === 'aurora_veil') return true
  const ref = efeitoId.startsWith('temp-') ? `temp:${efeitoId.slice(5)}` : `campo:${chaveDoEfeito(efeitoId)}`
  return GOLPE_QUE_FICA[abilityId] === ref
}
