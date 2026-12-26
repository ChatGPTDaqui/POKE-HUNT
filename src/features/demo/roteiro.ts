// O roteiro da demo: que passo vem depois de qual, quando cada um termina e para
// onde a seta aponta. Puro, sem React e sem store: quem le o jogo e quem o
// executa e `useDiretor.ts`.
//
// REGRA DO DESENHO: passo termina por ESTADO do jogo, nunca por clique num botao
// do tutorial. Assim quem faz as coisas fora de ordem, recarrega a pagina ou
// sai da hunt nunca fica preso: o passo ja cumprido passa sozinho.
export const PASSOS_DA_DEMO = [
  'andar', 'kit', 'abrir-hunt', 'primeira-vitoria', 'ligar-bot', 'primeira-captura', 'explorar', 'cacar',
  'comprar', 'rival', 'voltar', 'enfermeira', 'metas', 'cadastro', 'livre',
] as const
export type IdDoPasso = (typeof PASSOS_DA_DEMO)[number]

/** O kit do Professor. Pouco de proposito: acabar e a licao da Loja. */
export const KIT = { potion: 5, poke_ball: 6, ouro: 1300 } as const
/** O que o passo da Loja pede, de cada item. */
export const COMPRA = 10
/** A partir daqui a demo nao guarda mais nada: o servidor grava ate o Lv 10. */
export const NIVEL_MAXIMO_DA_DEMO = 10
export const NIVEL_MAXIMO_DO_TREINADOR = 8

/** O que o roteiro enxerga do jogo num instante. */
export interface Retrato {
  emHunt: boolean
  tela: string | null
  autoAberto: boolean
  abates: number
  pokes: number
  pokeBolas: number
  pocoes: number
  compradas: { poke_ball: number; potion: number }
  autoCatch: boolean
  caido: boolean
  pertoDoProfessor: boolean
  explorou: boolean
  /** O painel do passo (kit, metas, cadastro) ja foi confirmado. */
  confirmado: boolean
  /** Segundos desde que a tarefa do passo comecou (depois das falas). */
  segundos: number
}

/** Alvo dentro do canvas (o resto e seletor de DOM). */
export const ALVO_PROFESSOR = '@professor'
export const ALVO_ENFERMEIRA = '@enfermeira'

export interface PassoDaDemo {
  /** Onde o passo acontece; fora dali a seta leva o jogador de volta. */
  onde: 'hospital' | 'hunt' | 'qualquer'
  feito: (r: Retrato) => boolean
  /** Alvos em ordem de preferencia: vale o primeiro que estiver na tela. */
  alvos?: (r: Retrato) => string[]
  /** Painel de tela cheia do passo, aberto depois das falas. */
  painel?: 'kit' | 'metas' | 'cadastro'
}

const ENTRAR_NA_ROTA = (r: Retrato) => (r.tela === 'hunts'
  ? ['[data-alvo="entrar-route_46"]', '[data-ponto="rota46"]']
  : ['[data-journey-hunt]'])

const temOBastante = (r: Retrato, item: 'poke_ball' | 'potion') =>
  r.compradas[item] >= COMPRA || (item === 'poke_ball' ? r.pokeBolas : r.pocoes) >= COMPRA

export const ROTEIRO: Record<IdDoPasso, PassoDaDemo> = {
  andar: { onde: 'hospital', feito: (r) => r.pertoDoProfessor || r.emHunt, alvos: () => [ALVO_PROFESSOR] },
  kit: { onde: 'qualquer', feito: (r) => r.confirmado, painel: 'kit' },
  'abrir-hunt': { onde: 'qualquer', feito: (r) => r.emHunt, alvos: ENTRAR_NA_ROTA },
  'primeira-vitoria': { onde: 'hunt', feito: (r) => r.abates >= 1 },
  'ligar-bot': {
    onde: 'hunt', feito: (r) => r.autoCatch,
    alvos: (r) => (r.autoAberto ? ['[data-alvo="auto-catch"]'] : ['[data-auto-toggle]']),
  },
  'primeira-captura': { onde: 'hunt', feito: (r) => r.pokes >= 2 },
  explorar: { onde: 'hunt', feito: (r) => r.explorou || r.segundos > 25 },
  cacar: { onde: 'hunt', feito: (r) => r.pokeBolas === 0 || r.segundos > 100 },
  comprar: {
    onde: 'qualquer',
    feito: (r) => temOBastante(r, 'poke_ball') && temOBastante(r, 'potion'),
    alvos: (r) => {
      if (r.tela !== 'loja') return ['[data-alvo="doca-loja"]']
      const item = temOBastante(r, 'poke_ball') ? 'potion' : 'poke_ball'
      return [`[data-alvo="mais-10-${item}"]`, `[data-alvo="produto-${item}"]`]
    },
  },
  rival: { onde: 'hunt', feito: (r) => r.caido },
  voltar: { onde: 'qualquer', feito: (r) => !r.emHunt, alvos: () => ['[data-alvo="doca-hospital"]'] },
  enfermeira: { onde: 'hospital', feito: (r) => !r.caido, alvos: () => [ALVO_ENFERMEIRA] },
  metas: { onde: 'qualquer', feito: (r) => r.confirmado, painel: 'metas' },
  cadastro: { onde: 'qualquer', feito: (r) => r.confirmado, painel: 'cadastro' },
  // Depois da demo o POKE pode cair de verdade: a seta mostra o caminho de novo.
  livre: {
    onde: 'qualquer', feito: () => false,
    alvos: (r) => (r.caido ? [r.emHunt ? '[data-alvo="doca-hospital"]' : ALVO_ENFERMEIRA] : []),
  },
}

export function proximoPasso(id: IdDoPasso): IdDoPasso {
  const i = PASSOS_DA_DEMO.indexOf(id)
  return PASSOS_DA_DEMO[Math.min(i + 1, PASSOS_DA_DEMO.length - 1)]
}

/** O passo acontece na hunt e o jogador esta no Hospital? */
export function foraDoLugar(id: IdDoPasso, r: Retrato): boolean {
  return ROTEIRO[id].onde === 'hunt' && !r.emHunt
}

/** Onde apontar agora. `[]` = nada a apontar (passo de assistir). */
export function alvosDoPasso(id: IdDoPasso, r: Retrato): string[] {
  if (foraDoLugar(id, r)) return ENTRAR_NA_ROTA(r)
  if (ROTEIRO[id].onde === 'hospital' && r.emHunt) return ['[data-alvo="doca-hospital"]']
  return ROTEIRO[id].alvos?.(r) ?? []
}

/** A tarefa se faz na janela que esta aberta? Fora disso a dica so cobriria o menu. */
export function tarefaNaJanela(id: IdDoPasso, r: Retrato): boolean {
  if (r.tela === 'hunts') return alvosDoPasso(id, r).includes('[data-alvo="entrar-route_46"]')
  if (r.tela) return id === 'comprar' && r.tela === 'loja'
  return id === 'ligar-bot' && r.emHunt && r.autoAberto
}

/** Passos que o visitante conta ("Passo 3 de 14"); o jogo livre depois da demo nao entra. */
export const TOTAL_DE_PASSOS = PASSOS_DA_DEMO.length - 1

/**
 * De onde retomar depois de um F5. A demo volta sempre pelo Hospital com o POKE
 * de pe, entao o passo em que ele estava caido recomeca no do Professor.
 */
export function passoAoRetomar(id: IdDoPasso): IdDoPasso {
  return id === 'voltar' || id === 'enfermeira' ? 'metas' : id
}
