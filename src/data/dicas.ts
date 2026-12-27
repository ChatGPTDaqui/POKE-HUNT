// As dicas das pausas do jogo (24/12/2026, pedido do dono): abrir o jogo, viajar
// e perder. Nunca por cima da luta.
//
//   aviso        a situacao DESTE jogador (`quando` obrigatorio); vem antes das outras
//   dica         algo que ele pode fazer
//   curiosidade  algo que ele nao sabia
//   derrota      so na tela de derrota
//
// Dica nova: ate 100 letras (a troca de sala dura 3 segundos), fato que existe no
// codigo (numero citado entra no teste) e traducao em EN e ES.
export type TipoDeDica = 'aviso' | 'dica' | 'curiosidade' | 'derrota'

/** O que as condicoes leem do jogo. */
export interface SituacaoDaDica {
  nivel: number; equipe: number; mochila: number; bolas: number; revives: number
  autoCatch: boolean; autoRevive: boolean; natal: boolean
}

export interface Dica { id: string; tipo: TipoDeDica; texto: string; quando?: (s: SituacaoDaDica) => boolean }

export const ROTULO_DA_DICA: Record<TipoDeDica, string> = { aviso: 'Aviso', dica: 'Dica', curiosidade: 'Curiosidade', derrota: 'Dica' }

export const DICAS: readonly Dica[] = [
  { id: 'auto-catch-desligado', tipo: 'aviso', quando: (s) => !s.autoCatch && s.nivel >= 2, texto: 'A captura automática está desligada. Ligue no botão de robô, ao lado dos golpes.' },
  { id: 'sem-pokebola', tipo: 'aviso', quando: (s) => s.autoCatch && s.bolas === 0, texto: 'Você está sem Poké Balls, e sem bola não há captura. A Loja vende.' },
  { id: 'sem-revive', tipo: 'aviso', quando: (s) => s.revives === 0 && s.nivel >= 5, texto: 'Sem Revive na Mochila, a caçada para quando seu POKE desmaia.' },
  { id: 'auto-revive-desligado', tipo: 'aviso', quando: (s) => s.revives > 0 && !s.autoRevive, texto: 'Você tem Revive, mas o Auto-Revive está desligado. Ligue no botão de robô.' },
  { id: 'equipe-com-vaga', tipo: 'aviso', quando: (s) => s.equipe < 6 && s.mochila > 0, texto: 'Sua equipe tem vaga livre. Complete com um POKE da Mochila.' },
  { id: 'natal', tipo: 'dica', quando: (s) => s.natal, texto: 'Até 31 de dezembro, qualquer POKE derrotado pode soltar a Estrela de Natal.' },
  { id: 'seta-no-poke', tipo: 'dica', texto: 'Passe a seta (ou toque) num POKE do campo para ver HP total, tipo e total base.' },
  { id: 'seta-no-simbolo', tipo: 'dica', texto: 'Não entendeu um símbolo da batalha? Passe a seta ou toque nele para ver o que faz.' },
  { id: 'andar-no-mapa', tipo: 'dica', texto: 'Dá para passear com o treinador pela caçada: toque no chão ou use WASD.' },
  { id: 'hospital-de-graca', tipo: 'dica', texto: 'A enfermeira do Hospital cura a equipe inteira, de graça e sem limite.' },
  { id: 'vender-capturas', tipo: 'dica', texto: 'Vender capturas rende muito mais ouro do que só derrotar POKEs.' },
  { id: 'cadeado', tipo: 'dica', texto: 'Use o cadeado para marcar o POKE ou item que você nunca quer vender.' },
  { id: 'bola-por-especie', tipo: 'dica', texto: 'Você pode escolher uma bola para cada espécie na captura automática.' },
  { id: 'tatica', tipo: 'dica', texto: 'Com a Tática ligada, seu POKE também usa buffs, debuffs e status quando compensa.' },
  { id: 'lure', tipo: 'dica', quando: (s) => s.nivel >= 5, texto: 'O Lure reúne vários selvagens antes da luta. Rende mais com golpe em área.' },
  { id: 'tipo-duplo', tipo: 'dica', texto: 'Contra dois tipos fracos ao mesmo golpe, o dano chega a 4 vezes o normal.' },
  { id: 'bau-offline', tipo: 'dica', texto: 'Feche o jogo com a caçada aberta: o baú enche por até 12 horas.' },
  { id: 'bau-pocoes', tipo: 'dica', texto: 'O baú offline gasta suas poções e revives. Deixe estoque antes de sair.' },
  { id: 'avancar-estagio', tipo: 'dica', texto: 'Para subir de estágio sozinho, ligue "avançar de estágio" na trilha do bioma.' },
  { id: 'especialidades', tipo: 'dica', quando: (s) => s.nivel >= 10, texto: 'Especialidades valem para a conta toda: melhore o dano e a defesa de cada tipo.' },
  { id: 'contratos', tipo: 'dica', quando: (s) => s.nivel >= 5, texto: 'Contratos pagam ovos. O ovo só choca na equipe, com as vitórias da caçada.' },
  { id: 'seguraveis', tipo: 'dica', quando: (s) => s.nivel >= 5, texto: 'Item segurado nunca se gasta. Troque quando quiser, até no meio da caçada.' },
  { id: 'trocar-golpes', tipo: 'dica', texto: 'A troca dos golpes ativos só é feita fora da caçada. Prepare antes de entrar.' },
  { id: 'diario', tipo: 'dica', texto: 'As metas do dia e o login do mês pagam diamantes. Confira em Missões.' },
  { id: 'ginasios', tipo: 'dica', quando: (s) => s.nivel >= 20, texto: 'Para a insígnia, qualquer equipe serve. Para destronar, os 6 POKEs devem ser do tipo.' },
  { id: 'derrota-tipo', tipo: 'derrota', texto: 'Perdeu? A Pokédex mostra as fraquezas de cada espécie. Leve o tipo certo.' },
  { id: 'derrota-estagio', tipo: 'derrota', texto: 'Está difícil? Volte um estágio e suba uns níveis. O progresso não se perde.' },
  { id: 'derrota-exp', tipo: 'derrota', texto: 'Desmaiar não tira EXP nem nível do seu POKE.' },
  { id: 'derrota-recuar', tipo: 'derrota', texto: '"Recuar se perder" volta um estágio após 3 derrotas em 15 segundos.' },
  { id: 'shiny-chance', tipo: 'curiosidade', texto: 'Shiny só nasce em raridade Ultra, Lendário ou Mítico: nesses, a chance é de 1 em 4096.' },
  { id: 'shiny-forca', tipo: 'curiosidade', texto: 'Shiny não é só bonito: os atributos dele são 50% maiores.' },
  { id: 'shiny-venda', tipo: 'curiosidade', texto: 'A venda automática nunca vende um Shiny, seja qual for a configuração.' },
  { id: 'shiny-alvo', tipo: 'curiosidade', texto: 'Com um Shiny em campo, seu POKE larga tudo e vai direto nele.' },
  { id: 'salas-especiais', tipo: 'curiosidade', texto: 'Bulbasaur, Charmander, Squirtle, Eevee e Porygon só vivem em salas especiais.' },
  { id: 'chefe-dobro', tipo: 'curiosidade', texto: 'Todo chefe de sala tem o dobro dos atributos. Capturado, ele volta ao normal.' },
  { id: 'sala-30', tipo: 'curiosidade', texto: 'Toda sala tem 29 POKEs comuns. O 30º é sempre o chefe.' },
  { id: 'golpe-em-area', tipo: 'curiosidade', texto: 'No nível 50, todo POKE aprende um golpe em área do próprio tipo.' },
  { id: 'evoluir-golpes', tipo: 'curiosidade', texto: 'Evoluir não apaga golpes: o POKE mantém tudo o que já aprendeu.' },
  { id: 'captura-nivel-1', tipo: 'curiosidade', texto: 'Todo POKE capturado começa no nível 1, mas traz a raridade, a natureza e os IVs.' },
  { id: 'velocidade', tipo: 'curiosidade', texto: 'Velocidade alta faz mais que atacar antes: encurta a recarga e apressa o passo.' },
  { id: 'clima', tipo: 'curiosidade', texto: 'Cada sala tem seu clima, e ele muda o dano dos golpes. Alguns ferem quem luta.' },
  { id: 'tm', tipo: 'curiosidade', texto: 'A Loja não vende TMs: elas caem de vitórias e circulam no Mercado.' },
  { id: 'lance', tipo: 'curiosidade', quando: (s) => s.nivel >= 20, texto: 'O Campeão Lance só aceita quem limpou o estágio 5 de todos os biomas.' },
]

/** `onde: 'derrota'` prefere as dicas de derrota; as outras telas nunca as mostram. */
export type OndeMostrar = 'pausa' | 'derrota'

/**
 * A proxima dica: aviso que vale agora e ainda nao apareceu nesta visita; senao,
 * a menos vista neste aparelho, sorteada entre as empatadas.
 */
export function proximaDica(s: SituacaoDaDica, onde: OndeMostrar, vistas: Readonly<Record<string, number>>, nestaVisita: ReadonlySet<string>, sorteio: number): Dica | undefined {
  const cabem = DICAS.filter((d) => (d.tipo === 'derrota') === (onde === 'derrota') && (!d.quando || d.quando(s)))
  // Nas pausas só o aviso urgente; dica e curiosidade moram na aba Dicas do chat.
  if (onde === 'pausa') return cabem.find((d) => d.tipo === 'aviso' && !nestaVisita.has(d.id))
  const resto = cabem
  const menos = Math.min(...resto.map((d) => vistas[d.id] ?? 0))
  const empate = resto.filter((d) => (vistas[d.id] ?? 0) === menos)
  return empate[Math.min(empate.length - 1, Math.floor(sorteio * empate.length))]
}
