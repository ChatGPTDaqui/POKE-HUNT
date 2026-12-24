// EFEITOS QUE FICAM: o que o corpo mostra ENQUANTO um buff, debuff, escudo,
// marca ou habilidade esta valendo. A coreografia do golpe (render/vfx) e o
// EVENTO; isto aqui e o ESTADO. So desenho: le a entidade, nunca escreve nela.
//
// Direcao de arte em docs/planos/2026-12-22-efeitos-persistentes.md. O resumo:
//   - cada LUGAR do corpo responde uma pergunta, e cada lugar tem lotacao;
//   - o que ajuda SOBE ou gira firme, o que atrapalha CAI ou aperta;
//   - a FORMA diz qual atributo e, a cor so confirma.
import type { ElementType } from '@/data/generated/types'

/**
 * aura    contorno e particulas: poder que vem de habilidade ou de golpe
 * chao    nos pes: vento, prisao, raiz, levitar
 * cupula  em volta: escudo
 * setas   dos lados: atributo aumentado ou reduzido
 * condicao  queimadura, veneno, paralisia, gelo, sono, confusao
 * orbita  so icone: marcas e controle, na coluna fixa ao lado (coluna.ts)
 * presenca  sinal curto e raro da habilidade passiva
 */
export type Vaga = 'aura' | 'chao' | 'cupula' | 'setas' | 'condicao' | 'orbita' | 'presenca'

export interface EstadoVisual {
  /** Chave estavel: liga a entrada, a saida e o quadro guardado. */
  id: string
  vaga: Vaga
  /** Qual desenho da vaga (ver desenhos.ts). Na orbita e o nome do icone. */
  desenho: string
  /** Familia de cor (render/vfx/paletas.ts). */
  cor: ElementType
  /** 1 a 3: quanto maior, mais denso e mais alto. */
  forca: number
  /** Ultimos dois turnos: o efeito falha, como uma lampada. */
  acabando: boolean
  /** Quem ganha a vaga quando ela lota. */
  peso: number
}

/** O corpo em coordenada local: origem no PE, y negativo pra cima. */
export interface Corpo { alt: number; meia: number }
