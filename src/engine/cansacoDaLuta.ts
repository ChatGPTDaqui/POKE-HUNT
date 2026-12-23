// Nenhuma luta dura para sempre (23/12/2026).
//
// O PP por alvo (ppDeCura.ts) limita os golpes que curam, mas a vida tambem
// volta por dreno, Leech Seed, Ingrain, Poison Heal, clima e item segurado, e
// nada disso gasta PP. Dois POKEs que curam mais do que apanham ficavam presos
// um no outro. Regra unica: numa luta longa contra o MESMO POKE, toda cura vai
// perdendo forca ate sumir, dos dois lados. Pocao da mochila nao entra.
//
// Puro e sem relogio de parede: roda igual no servidor.

/** Segundos de luta ate a cura comecar a enfraquecer, e ate ela acabar. */
export const CANSACO_COMECA = 60
export const CANSACO_TOTAL = 90
/** No duelo cada POKE age a cada 6 s, e nao 3: o prazo dobra junto. */
export const FATOR_DO_DUELO = 2

/** Segundos batendo sem tirar vida ate o selvagem comum ir embora (12 turnos: golpe forte em recarga nao conta como impasse). */
export const SELVAGEM_SEM_DANO_LIMITE = 36

/** 1 = cura inteira; 0 = nao cura mais. */
export function forcaDaCura(tempoDeLuta: number | undefined): number {
  const t = tempoDeLuta ?? 0
  return Math.min(1, Math.max(0, (CANSACO_TOTAL - t) / (CANSACO_TOTAL - CANSACO_COMECA)))
}
