// Que pedra cada evolucao especial pede quando NAO e a do tipo da especie de
// origem: o caminho dos jogos (Nidorina e Jigglypuff com a Pedra da Lua,
// Sunkern com a do Sol, Seadra com a Escama do Dragao...).
//
// O servidor guarda o mesmo mapa em `species_evolution_options.stone_type`
// (migration `pedras_da_franquia`); `pedraDoCaminho.test.ts` compara os dois.
import type { ElementType } from './generated/types'

export const PEDRA_DO_CAMINHO: Record<string, ElementType> = {
  'nidorina>nidoqueen': 'FAIRY',
  'nidorino>nidoking': 'FAIRY',
  'jigglypuff>wigglytuff': 'FAIRY',
  'skitty>delcatty': 'FAIRY',
  'gloom>bellossom': 'PSYCHIC',
  'sunkern>sunflora': 'PSYCHIC',
  'seadra>kingdra': 'DRAGON',
  'onix>steelix': 'STEEL',
  'scyther>scizor': 'STEEL',
}
