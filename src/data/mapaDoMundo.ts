// O mapa do mundo do menu Hunt (30/11/2026, pedido do dono): os 12 biomas como
// regioes de um continente, e os desafios que nao sao bioma (Rota 46, Cidade,
// Treinamento, Ginasios, Campeao Lance, covis lendarios) como pontos nele.
//
// GEOGRAFIA EM COORDENADAS DO PROPRIO MAPA (viewBox 1000 x 1160). O SVG escala
// junto com a largura da janela, entao regiao, rotulo e ponto nunca se
// desalinham entre telas: nao ha pixel absoluto em lugar nenhum. O teste
// `mapaDoMundo.test.ts` confere que cada rotulo cai DENTRO da sua regiao, que
// todo bioma tem regiao e que os pontos nao se encostam.
//
// A DISPOSICAO SEGUE O CLIMA, nao a ordem da lista: frio e templo no alto,
// vulcao a nordeste, litoral a oeste, deserto e caverna ao sul, e o Campo
// Aberto (bioma recomendado do novato) no centro, colado na Rota 46 e na Cidade.

export const LARGURA_DO_MAPA = 1000
export const ALTURA_DO_MAPA = 1160

export type Ponto2D = readonly [number, number]

export interface RegiaoDoMapa {
  /** Chave do bioma em data/biomas.ts. */
  bioma: string
  /** Contorno, em sentido horario. Vizinhos compartilham vertices. */
  contorno: readonly Ponto2D[]
  /** Centro do rotulo (nome + progresso). Tem que cair dentro do contorno. */
  rotulo: Ponto2D
  /** O nome quebrado em linhas — "Águas Interiores" nao cabe numa linha so. */
  linhas: readonly string[]
}

export const REGIOES_DO_MAPA: readonly RegiaoDoMapa[] = [
  { bioma: 'gelido', linhas: ['Gélido'], rotulo: [345, 175],
    contorno: [[230, 70], [470, 50], [480, 260], [380, 300], [240, 280], [210, 170]] },
  { bioma: 'sagrado', linhas: ['Sagrado'], rotulo: [585, 235],
    contorno: [[470, 50], [700, 60], [690, 250], [580, 300], [480, 260]] },
  { bioma: 'igneo', linhas: ['Ígneo'], rotulo: [815, 215],
    contorno: [[700, 60], [930, 110], [950, 330], [820, 360], [690, 250]] },
  { bioma: 'marinho', linhas: ['Marinho'], rotulo: [110, 480],
    contorno: [[30, 160], [210, 170], [240, 280], [190, 400], [200, 560], [160, 760], [30, 800]] },
  { bioma: 'mata', linhas: ['Mata'], rotulo: [295, 440],
    contorno: [[240, 280], [380, 300], [400, 520], [300, 600], [200, 560], [190, 400]] },
  { bioma: 'aguas_interiores', linhas: ['Águas', 'Interiores'], rotulo: [480, 385],
    contorno: [[380, 300], [480, 260], [580, 300], [560, 470], [400, 520]] },
  { bioma: 'urbano', linhas: ['Urbano'], rotulo: [665, 355],
    contorno: [[580, 300], [690, 250], [820, 360], [760, 500], [620, 560], [560, 470]] },
  { bioma: 'industrial', linhas: ['Industrial'], rotulo: [865, 560],
    contorno: [[820, 360], [950, 330], [960, 620], [800, 640], [760, 500]] },
  { bioma: 'campo_aberto', linhas: ['Campo', 'Aberto'], rotulo: [455, 600],
    contorno: [[400, 520], [560, 470], [620, 560], [600, 720], [430, 740], [330, 640], [300, 600]] },
  { bioma: 'sombrio', linhas: ['Sombrio'], rotulo: [270, 800],
    contorno: [[160, 760], [200, 560], [300, 600], [330, 640], [430, 740], [400, 920], [220, 980], [130, 900]] },
  { bioma: 'subterraneo', linhas: ['Subterrâneo'], rotulo: [520, 900],
    contorno: [[430, 740], [600, 720], [650, 880], [580, 1060], [420, 1060], [400, 920]] },
  { bioma: 'aridos', linhas: ['Áridos'], rotulo: [805, 820],
    contorno: [[620, 560], [760, 500], [800, 640], [960, 620], [950, 980], [800, 1100], [650, 880], [600, 720]] },
]

/** O que cada ponto do mapa abre. */
export type IdDoPonto = 'rota46' | 'cidade' | 'treinamento' | 'ginasios' | 'lance' | 'covis'

export interface PontoDoMapa {
  id: IdDoPonto
  nome: string
  posicao: Ponto2D
  /**
   * As hunts que este ponto representa, por id de mapa. Vazio = o ponto nao e
   * hunt (Cidade, Ginasios). O ponto so aparece na aba que tem ao menos uma
   * dessas hunts — o Lance e o Treinamento nao existem no Modo Pesadelo, e os
   * covis lendarios so existem nele.
   */
  hunts: (mapId: string) => boolean
}

export const PONTOS_DO_MAPA: readonly PontoDoMapa[] = [
  { id: 'rota46', nome: 'Rota 46 (INICIAL)', posicao: [520, 690],
    hunts: (id) => id === 'route_46' || id === 'nightmare_route_46' },
  { id: 'cidade', nome: 'Cidade', posicao: [575, 505], hunts: () => false },
  { id: 'treinamento', nome: 'Treinamento', posicao: [720, 435], hunts: (id) => id === 'treinamento' },
  { id: 'ginasios', nome: 'Ginásios', posicao: [690, 625], hunts: () => false },
  { id: 'lance', nome: 'Campeão Lance', posicao: [590, 100], hunts: (id) => id === 'boss_lance' },
  { id: 'covis', nome: 'Covis lendários', posicao: [300, 900],
    hunts: (id) => id.startsWith('boss_') && id !== 'boss_lance' },
]

/** Ponto dentro de poligono (ray casting). */
export function dentroDoContorno(p: Ponto2D, contorno: readonly Ponto2D[]): boolean {
  const [x, y] = p
  let dentro = false
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
    const [xi, yi] = contorno[i]
    const [xj, yj] = contorno[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

/** O `d` de um <path> SVG a partir do contorno. */
export function caminhoDoContorno(contorno: readonly Ponto2D[]): string {
  return `M${contorno.map(([x, y]) => `${x} ${y}`).join(' L')} Z`
}

/** Caixa que envolve o contorno — onde a arte do bioma e esticada antes do recorte. */
export function caixaDoContorno(contorno: readonly Ponto2D[]): { x: number; y: number; w: number; h: number } {
  const xs = contorno.map((p) => p[0])
  const ys = contorno.map((p) => p[1])
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
