// Onde o treinador pode PISAR no Hospital (22/12/2026). Medido sobre
// `assets/hospital/centro-pokemon.jpg`, em pixels da arte (0..2000): trocar a
// arte exige remedir, como em `hospital.ts`.
//
// Tudo aqui fala do PE do boneco, no meio do corpo. `CHAO` ja desconta meio
// corpo das paredes; `MOVEIS` guarda o contorno desenhado e a folga entra na
// conta da grade.
//
// O movel bloqueia TODA a area que ocupa na tela, e nao so a base: assim o
// boneco nunca passa por tras de nada e a cena continua sendo uma imagem so.
import { COLLISION_GRID_CELL_SIZE } from './collisionConstants'
import { CENA_HOSPITAL } from './hospital'

export interface Retangulo { x1: number; y1: number; x2: number; y2: number }

/** Meia largura do corpo, na escala de `CENA_HOSPITAL.alturaTreinador`. */
const MEIO_CORPO = 40
/** O pe para um pouco antes do movel (por tras) e um pouco depois (pela frente). */
const FOLGA_ATRAS = 6
const FOLGA_NA_FRENTE = 14

export const CHAO: readonly Retangulo[] = [
  { x1: 120, y1: 1120, x2: 1885, y2: 1500 }, // saguao
  { x1: 120, y1: 1040, x2: 620, y2: 1140 }, // a esquerda do balcao
  { x1: 1580, y1: 1040, x2: 1885, y2: 1140 }, // a direita do balcao
  { x1: 475, y1: 860, x2: 620, y2: 1060 }, // corredor da estante
  { x1: 940, y1: 1480, x2: 1060, y2: 1780 }, // passagem para a entrada
  { x1: 760, y1: 1760, x2: 1240, y2: 1900 }, // entrada
  { x1: 960, y1: 1880, x2: 1040, y2: 1980 }, // porta EXIT
]

export const MOVEIS: readonly Retangulo[] = [
  { x1: 76, y1: 925, x2: 160, y2: 1102 }, // planta de cima, esquerda
  { x1: 225, y1: 920, x2: 384, y2: 1122 }, // mesa do PC
  { x1: 262, y1: 1110, x2: 334, y2: 1180 }, // banquinho
  { x1: 76, y1: 1328, x2: 162, y2: 1510 }, // planta de baixo, esquerda
  { x1: 325, y1: 1418, x2: 582, y2: 1510 }, // banco da esquerda
  { x1: 588, y1: 1384, x2: 666, y2: 1512 }, // vaso
  { x1: 1314, y1: 1212, x2: 1400, y2: 1418 }, // poltrona esquerda
  { x1: 1436, y1: 1254, x2: 1652, y2: 1396 }, // mesa de centro
  { x1: 1683, y1: 1212, x2: 1768, y2: 1418 }, // poltrona direita
  { x1: 1340, y1: 1438, x2: 1402, y2: 1512 }, // lixeira
  { x1: 1418, y1: 1428, x2: 1676, y2: 1512 }, // banco da direita
  { x1: 1840, y1: 928, x2: 1926, y2: 1102 }, // planta de cima, direita
  { x1: 1840, y1: 1328, x2: 1926, y2: 1510 }, // planta de baixo, direita
  { x1: 734, y1: 1634, x2: 820, y2: 1904 }, // plantas da entrada
  { x1: 1190, y1: 1700, x2: 1266, y2: 1910 }, // balcao de brinquedos
  { x1: 662, y1: 1068, x2: 758, y2: 1240 }, // Melissa, a herbalista
]

function pisavel(x: number, y: number): boolean {
  if (!CHAO.some((c) => x >= c.x1 && x <= c.x2 && y >= c.y1 && y <= c.y2)) return false
  return !MOVEIS.some((m) => x > m.x1 - MEIO_CORPO && x < m.x2 + MEIO_CORPO
    && y > m.y1 - FOLGA_ATRAS && y < m.y2 + FOLGA_NA_FRENTE)
}

const L = COLLISION_GRID_CELL_SIZE
const COLUNAS = Math.ceil(CENA_HOSPITAL.largura / L)
const LINHAS = Math.ceil(CENA_HOSPITAL.altura / L)
const GRADE = Array.from({ length: COLUNAS * LINHAS }, (_, i) =>
  pisavel(((i % COLUNAS) + 0.5) * L, (Math.floor(i / COLUNAS) + 0.5) * L))

/** A celula deste ponto da arte e parede ou movel? Fora da arte, sempre. */
export function bloqueadoNoHospital(x: number, y: number): boolean {
  const cx = Math.floor(x / L), cy = Math.floor(y / L)
  return cx < 0 || cy < 0 || cx >= COLUNAS || cy >= LINHAS || !GRADE[cy * COLUNAS + cx]
}
