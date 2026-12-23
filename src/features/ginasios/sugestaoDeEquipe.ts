// Sugestao de equipe pro duelo de ginasio: quem rende mais contra ESTA equipe
// do lider, com os atributos do teto da faixa (o mesmo corte da luta).
import { MAXIMO_DA_MESMA_ESPECIE, TAMANHO_DA_EQUIPE_DE_GINASIO } from '@/data/ginasios'
import { SPECIES, computeStatsAtLevel, type PokeInstance } from '@/data/pokes'
import { bestOffensiveMultiplier } from '@/data/typeMatchups'

/** >1 = bate mais do que apanha; o piso evita dividir por imunidade. */
function confronto(meu: string, rival: string): number {
  const a = SPECIES[meu], b = SPECIES[rival]
  if (!a || !b) return 1
  return Math.max(0.25, bestOffensiveMultiplier(a, b)) / Math.max(0.25, bestOffensiveMultiplier(b, a))
}

export function forcaNoDuelo(p: PokeInstance, teto: number, rivais: readonly string[]): number {
  const s = SPECIES[p.speciesId]
  if (!s) return 0
  const atributos = Object.values(computeStatsAtLevel(s, Math.min(p.level, teto), p.ivs, p.rarity, p.isShiny, p.nature))
    .reduce((soma, v) => soma + v, 0)
  if (!rivais.length) return atributos
  // Raiz: vantagem de tipo pesa, mas nao faz um POKE nivel 20 passar um do teto.
  return atributos * Math.sqrt(rivais.reduce((soma, r) => soma + confronto(p.speciesId, r), 0) / rivais.length)
}

/** Os 6 mais fortes, ja na ordem: cada vaga recebe quem melhor enfrenta o rival dela. */
export function melhorEquipe(candidatos: Iterable<PokeInstance>, teto: number, rivais: readonly string[]): PokeInstance[] {
  const forca = new Map([...candidatos].map((p) => [p, forcaNoDuelo(p, teto, rivais)]))
  const porEspecie = new Map<string, number>()
  const escolhidos: PokeInstance[] = []
  for (const [p] of [...forca].sort((a, b) => b[1] - a[1])) {
    const n = porEspecie.get(p.speciesId) ?? 0
    if (n >= MAXIMO_DA_MESMA_ESPECIE) continue
    porEspecie.set(p.speciesId, n + 1)
    escolhidos.push(p)
    if (escolhidos.length === TAMANHO_DA_EQUIPE_DE_GINASIO) break
  }
  const ordem: PokeInstance[] = []
  while (escolhidos.length) {
    const rival = rivais[ordem.length]
    let melhor = 0
    if (rival) escolhidos.forEach((p, i) => { if (confronto(p.speciesId, rival) > confronto(escolhidos[melhor].speciesId, rival)) melhor = i })
    ordem.push(...escolhidos.splice(melhor, 1))
  }
  return ordem
}
