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
 * aura    atras do corpo: poder de ataque
 * chao    nos pes: velocidade, prisao, raiz, levitar
 * cupula  em volta: defesa e escudo
 * corpo   na frente, caindo: atributo reduzido
 * orbita  sigilos girando: marcas e controle
 * presenca  sinal curto e raro da habilidade passiva
 */
export type Vaga = 'aura' | 'chao' | 'cupula' | 'corpo' | 'orbita' | 'presenca'

export interface EstadoVisual {
  /** Chave estavel: liga a entrada, a saida e o quadro guardado. */
  id: string
  vaga: Vaga
  /** Qual desenho da vaga (ver desenhos.ts). Na orbita e o nome do sigilo. */
  desenho: string
  /** Familia de cor (render/vfx/paletas.ts). */
  cor: ElementType
  /** 1 a 3: quanto maior, mais denso e mais alto. */
  forca: number
  /** Ultimos dois turnos: o efeito falha, como uma lampada. */
  acabando: boolean
  /** Quem ganha a vaga quando ela lota. */
  peso: number
  /** Contagem regressiva escrita em pontos sob o sigilo (Perish Song, Yawn). */
  pontos?: number
}

/** O corpo em coordenada local: origem no PE, y negativo pra cima. */
export interface Corpo { alt: number; meia: number }
