// Nomes que ficam iguais nos três idiomas, para não contarem como falta de
// tradução: espécies, golpes, habilidades, itens e tipos do jogo.
import { POKEDEX, TIPOS, HABILIDADES_ATIVAS, HABILIDADES_SEM_EFEITO, SEGURAVEIS } from '../wiki/dados'
import { ITEMS } from '@/data/items'
import { naoTraduzir } from './texto'

naoTraduzir(POKEDEX.map((p) => p.nome))
naoTraduzir(TIPOS)
naoTraduzir(TIPOS.map((t) => t.slice(0, 3)))
naoTraduzir([...HABILIDADES_ATIVAS, ...HABILIDADES_SEM_EFEITO].map((h) => h.nome))
naoTraduzir(SEGURAVEIS.map((i) => i.nome))
naoTraduzir(Object.values(ITEMS).map((i) => i.name))
