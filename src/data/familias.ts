// Familia evolutiva: todas as formas ligadas por QUALQUER evolucao, com o nome
// da forma base. E mais larga que `raizDaLinha` (huntSpawnOverrides), que segue
// so a primeira opcao: aqui Bellossom e da familia do Oddish e Espeon da do
// Eevee, que e o que o jogador entende por "a mesma especie".
import { SPECIES } from './pokes'
import { LEGENDARY_SPECIES_IDS } from './legendaries'

const PRE: Record<string, string> = {}
for (const s of Object.values(SPECIES)) {
  for (const o of s.evolutionOptions ?? (s.evolvesTo ? [{ to: s.evolvesTo }] : [])) PRE[o.to] ??= s.id
}

export function familiaDaEspecie(speciesId: string): string {
  let atual = speciesId
  // Teto: um elo circular no catalogo nao pode travar o motor.
  for (let i = 0; i < 10 && PRE[atual]; i++) atual = PRE[atual]
  return atual
}

const LENDARIAS = new Set(LEGENDARY_SPECIES_IDS)
export const ehLendaria = (speciesId: string) => LENDARIAS.has(speciesId)

/** forma base -> membros, sem as lendarias (que nao entram no Dominio). */
export const FAMILIAS: Readonly<Record<string, readonly string[]>> = (() => {
  const m: Record<string, string[]> = {}
  for (const id of Object.keys(SPECIES)) if (!LENDARIAS.has(id)) (m[familiaDaEspecie(id)] ??= []).push(id)
  return m
})()
export const TOTAL_DE_FAMILIAS = Object.keys(FAMILIAS).length
