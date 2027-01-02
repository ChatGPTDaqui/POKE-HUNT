// Quando a celebracao e grande, e quando ela e discreta (PH-192).
//
// A REGRA DE FREQUENCIA E O DESENHO DESTA FEATURE, nao o brilho.
//
// Medido no harness da PH-189: 612 abates/hora. Num idle o level-up e evento de
// MINUTO, nao de sessao — splash de tela cheia a cada nivel deixa de ser
// recompensa em dez minutos e passa a ser algo que o jogador aprende a ignorar,
// e que tapa o combate que ele esta tentando ler. Habituacao mata dopamina;
// escassez e o que a sustenta.
//
// Separado do componente pra estas regras serem testaveis sem montar React — e
// porque sao elas, e nao o CSS, que decidem quantas vezes por sessao o jogador
// ve a versao grande.
import type { Celebracao } from '@/stores/celebracaoStoreVanilla'

export type Intensidade = 'discreto' | 'medio' | 'cheio'

/**
 * De quantos em quantos niveis o banner do POKE ganha destaque.
 *
 * O botao de frequencia do jogo. Cada degrau muda muito a sensacao a 612
 * abates/hora: 5 e o valor escolhido, 10 deixa mais sobrio, 25 bem mais.
 */
export const PASSO_DO_MARCO = 5

/**
 * O mesmo, pro TREINADOR — e `1` significa "todo nivel e marco".
 *
 * Decisao do usuario: nivel de treinador sempre ganha cartao. Ele sobe bem mais
 * devagar que o do POKE (mesma EXP por abate, curva mais longa), entao "sempre"
 * e sustentavel.
 *
 * Fica como PASSO e nao como booleana pra usar o MESMO mecanismo do POKE
 * (`cruzouMultiplo`): se um dia isso incomodar, virar `5` e trocar um numero, e
 * nao escrever um caminho novo.
 */
export const PASSO_DO_MARCO_DO_TREINADOR = 1

/** Existe multiplo de `passo` no intervalo (de, ate]? */
export function cruzouMultiplo(de: number, ate: number, passo: number): boolean {
  if (ate <= de) return false
  return Math.floor(ate / passo) > Math.floor(de / passo)
}

/**
 * Esta celebracao merece a versao grande?
 *
 * Pro POKE, tres gatilhos, cada um respondendo a uma pergunta diferente:
 *   - golpe novo: mudou o que o POKE PODE FAZER, e ele precisa ir ver a barra
 *   - nivel redondo: marco de progresso que o jogador conta
 *   - nivel 100: teto
 *
 * O TESTE E NO INTERVALO, e nao em `nivel` sozinho. Com cascata (um abate
 * subindo varios niveis) e com coalescencia (abates seguidos no mesmo cartao),
 * `nivel` e so a ponta de cima: um cartao que vai de 33 a 36 ATRAVESSA o 35, e
 * `36 % 5` da 1. O marco se perderia exatamente no caso mais impressionante.
 */
export function ehMarco(c: Celebracao): boolean {
  if (c.tipo === 'evolucao' || c.tipo === 'shiny' || c.tipo === 'conquista' || c.tipo === 'capitulo' || c.tipo === 'liberado') return true
  if (c.tipo === 'treinador') {
    return cruzouMultiplo(c.nivelInicial, c.nivel, PASSO_DO_MARCO_DO_TREINADOR)
  }
  if (c.golpesNovos.length > 0) return true
  if (c.nivel >= 100 && c.nivelInicial < 100) return true
  return cruzouMultiplo(c.nivelInicial, c.nivel, PASSO_DO_MARCO)
}

export function intensidadeDe(c: Celebracao): Intensidade {
  if (c.tipo === 'evolucao' || c.tipo === 'shiny' || c.tipo === 'conquista' || c.tipo === 'capitulo' || c.tipo === 'liberado') return 'cheio'
  return ehMarco(c) ? 'medio' : 'discreto'
}

/**
 * Todo banner fica 10 segundos (pedido do dono, 01/01/2027). Eram 4s no nivel,
 * 2,6s na conquista e 6s no capitulo, e nao dava pra ler. O que impede a parede
 * de banners num jogo de 600 abates por hora e a fila: niveis do mesmo POKE que
 * ainda esperam viram um banner so (ver celebracaoStoreVanilla).
 */
export const DURACAO_DO_BANNER_MS = 10_000
