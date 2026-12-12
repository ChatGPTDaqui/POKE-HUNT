// Conteudo dos tutoriais.
//
// Hand-authored, sem equivalente na planilha — mesma categoria de
// `data/patchNotes.ts`. Fica em `data/` (e nao dentro da tela) porque duas
// telas o consomem: o disparo automatico e o menu "Repetir Tutoriais".
//
// Cada passo descreve algo que EXISTE na tela hoje. Um tutorial que ensina
// botao inexistente e pior que nenhum tutorial — o jogador procura e nao acha.
//
// ---------------------------------------------------------------------------
// A REFORMULACAO DE 04/09, E O QUE ESTAVA ERRADO ANTES DELA
// ---------------------------------------------------------------------------
// Havia dois tutoriais aqui, `bot` (6 passos) e `cacada` (4 passos), e o
// arranjo tinha tres defeitos medidos no proprio codigo:
//
//  1. SO O `bot` DISPARAVA. `useTutorialInicial` chamava
//     `abrirSeInedito(TUTORIAL_BOT)` e mais nada — o tutorial que ensinava a
//     JOGAR (escolher hunt, curar de graca, o jogo roda sem voce) so aparecia
//     pra quem fosse em Mais > Repetir Tutoriais por conta propria. Ou seja: o
//     primeiro contato do jogador eram 6 passos sobre configuracao de
//     automacao — regra por especie, prioridade de bola, hunts BOSS — antes
//     dele ter visto uma hunt.
//
//  2. O `cacada` ENSINAVA UM MUNDO QUE NAO EXISTE MAIS. "Comece pela Johto
//     Route 46", "Johto e Kanto nao se misturam", "o continente Kanto abre
//     quando voce derrota o Lance". A separacao por regiao acabou (as hunts sao
//     12 biomas), e o Lance virou gate de meio de jogo com criterio proprio
//     (`progressoDeBioma.ts#bloqueioDoLance`).
//
//  3. O `bot` OMITIA O `autoStatus`, que nasce LIGADO — a unica das quatro
//     automacoes que o jogador nao precisa ligar e a unica que ninguem contava
//     pra ele.
//
// O DESENHO NOVO: um tutorial curto no primeiro boot, e os outros disparando NO
// GESTO — quando o jogador abre aquele painel pela primeira vez, que e quando a
// informacao serve. Ver `stores/tutorialStore.ts` (o registro de "ja viu") e os
// hooks em `features/game/hooks/`.
//
// POR QUE O `cacada` NAO FOI SO CORRIGIDO: o conteudo dele se partiu em dois
// destinos naturais — o que o jogador precisa no minuto 1 virou `boasVindas`, e
// o que ele precisa ao abrir a trilha de um bioma virou `estagios`. O id
// `cacada` sai da lista; quem ja o tinha marcado como visto no localStorage
// nao e afetado (a marca e por id, e id que nao existe mais e simplesmente
// ignorado).

export interface PassoTutorial {
  titulo: string
  corpo: string
}

export interface Tutorial {
  id: string
  titulo: string
  resumo: string
  /**
   * Uma ou duas frases que o disparo AUTOMATICO mostra (FTUE, 05/12/2026). O
   * texto completo continua a um toque ("Ver tudo") e no menu Repetir
   * Tutoriais. Antes o novato recebia 2 + 4 + 3 paginas de texto nos primeiros
   * minutos, por cima da caçada que ele tinha acabado de abrir.
   */
  curto: string
  passos: PassoTutorial[]
}

/** Primeiro boot, depois de escolher o inicial. */
export const TUTORIAL_BOAS_VINDAS = 'boasVindas'
/** Ao abrir o painel de Automacoes (o botao de robo) pela primeira vez. */
export const TUTORIAL_BOT = 'bot'
/** Ao abrir a trilha de estagios de um bioma pela primeira vez. */
export const TUTORIAL_ESTAGIOS = 'estagios'
/** Quando o primeiro POKE capturado entra na mochila. */
export const TUTORIAL_CAPTURA = 'captura'

export const TUTORIAIS: Tutorial[] = [
  // DOIS PASSOS (10/10, Primeiros Passos). Eram três, e o do meio ("Comece pela
  // Rota 46") virou o próprio cartão de objetivo da HUD, que mostra a tarefa,
  // anda ao vivo e aponta o botão — ensinar isso em texto, antes de o jogador ver
  // o cartão, era explicar o que a tela já mostra. O que sobra aqui é o que o
  // cartão não diz: que o POKE luta sozinho e que errar não custa nada.
  {
    id: TUTORIAL_BOAS_VINDAS,
    titulo: 'Bem-vindo ao Poke Inspiration',
    resumo: 'O essencial: seu POKE luta sozinho, o cartão de Primeiros Passos mostra o que fazer, e errar não custa nada.',
    curto: 'Seu POKE caça e luta sozinho. A faixa acima dos botões mostra o próximo passo; quando ela encher, toque em Coletar.',
    passos: [
      {
        titulo: 'Seu POKE luta sozinho',
        corpo:
          'Este é um jogo idle: você não aperta botão de ataque. Seu POKE procura o selvagem mais próximo, ' +
          'luta e escolhe os golpes por conta própria. Você decide onde caçar e cuida da equipe.',
      },
      {
        titulo: 'Siga os Primeiros Passos',
        corpo:
          'A faixa acima dos botões mostra uma tarefa por vez e o que ela paga. Toque nela para ir até onde ela ' +
          'se cumpre; quando a barra encher, toque em Coletar. O botão que a tarefa pede pisca em verde. Se seu ' +
          'POKE desmaiar, a cura no Hospital é grátis, quantas vezes quiser.',
      },
    ],
  },

  // QUATRO PASSOS, ERA SEIS. Saiu daqui o que nao se decide na primeira vez
  // que o painel abre: a regra por especie (que so importa depois de haver mais
  // de um tipo de bola na mochila) e o comportamento nas hunts BOSS (conteudo
  // de fim de jogo). As duas viraram verbete de Wiki.
  //
  // ENTROU o `autoStatus`, que existia no codigo e nao existia aqui.
  {
    id: TUTORIAL_BOT,
    titulo: 'As Automações (o Bot)',
    resumo: 'As quatro automações que agem pelo seu POKE, quais nascem ligadas e por que duas nascem desligadas.',
    curto: 'Aqui ficam as automações que agem pelo seu POKE. Com o Auto-Catch ligado, cada selvagem vencido gasta uma Poké Ball numa tentativa de captura.',
    passos: [
      {
        titulo: 'O que este painel faz',
        corpo:
          'Aqui vivem as quatro automações que agem pelo seu POKE durante a caçada: usar poção, curar status, ' +
          'jogar bola e reanimar. Cada uma tem um interruptor e a escolha de qual item ela deve gastar.',
      },
      {
        titulo: 'Auto-Pot e Auto-Status já estão ligados',
        corpo:
          'Auto-Pot usa uma poção quando a vida cai à porcentagem que você escolher; "melhor" pega sempre a ' +
          'poção mais forte que você tiver. Auto-Status usa o antídoto certo quando seu POKE é envenenado, ' +
          'queimado, paralisado ou congelado. Sem o item na mochila, nada acontece — o POKE continua apanhando.',
      },
      {
        titulo: 'Auto-Catch: uma bola por selvagem vencido',
        corpo:
          'Com ele ligado, todo selvagem derrotado consome uma bola numa tentativa de captura, mesmo quando ela ' +
          'falha. Ele já vem ligado quando você escolhe o inicial, para a primeira captura sair logo. Sua conta ' +
          'começa com 500 Poke Balls; desligue quando quiser guardar bolas.',
      },
      {
        titulo: 'Auto-Revive nasce DESLIGADO',
        corpo:
          'Se o POKE em campo desmaia, o Bot espera 5 segundos e gasta um Revive pra colocá-lo de pé. Nasce ' +
          'desligado porque sua conta começa com 50 Revives e desmaiar já custa 5% da EXP do nível atual — ' +
          'ajustar a porcentagem do Auto-Pot rende mais que depender do Revive. O Hospital cura de graça; o ' +
          'Revive, não.',
      },
    ],
  },

  // O TUTORIAL DO REDESENHO DE 02/09. Ele existe porque a trilha e a unica
  // tela do jogo em que o jogador toma uma decisao de progressao, e nada
  // explicava a regra: estagio N+1 pede o Lord do estagio N.
  {
    id: TUTORIAL_ESTAGIOS,
    titulo: 'Estágios, salas e o Lord',
    resumo: 'Como um bioma é dividido, o que abre o estágio seguinte e por que a barra para em 29 de 30.',
    curto: 'Cada bioma tem 10 estágios. Vença o Lord no fim de um estágio para abrir o seguinte.',
    passos: [
      {
        titulo: 'Cada bioma tem 10 estágios',
        corpo:
          'Os 12 biomas nascem todos abertos, e cada um é uma trilha de 10 estágios de 10 níveis: o estágio 1 ' +
          'é Lv 1-10, o estágio 10 é Lv 91-100. Seu progresso é separado por bioma — você pode estar no ' +
          'estágio 7 do Marinho e no 2 do Ígneo ao mesmo tempo.',
      },
      {
        titulo: 'Cada sala é um sub-bioma',
        corpo:
          'Todo bioma tem de 5 a 6 sub-biomas (a Mata, por exemplo, tem Floresta, Mato Alto, Bosque de Ilex, ' +
          'Selva...). A cada sala o jogo sorteia um deles, e é ele que decide quem aparece, o clima e os itens. ' +
          'Os estágios rasos e os fundos têm lugares diferentes. Às vezes a sala vira uma sala especial, como a ' +
          'Zona Safári ou o Monte Lua, com Pokémon que só existem lá. A Wiki mostra todos os biomas, em Mundo.',
      },
      {
        titulo: 'Salas, e o chefe que fecha cada uma',
        corpo:
          'Um estágio é uma sequência de salas (3 no estágio 1, chegando a 8 no estágio 10). Cada sala pede ' +
          '30 vitórias — mas as 29 primeiras são contra selvagens comuns, e a trigésima é contra o chefe da sala. Por isso ' +
          'a barra para em 29 de 30 e o campo deixa de repovoar: falta o chefe. Nas salas do meio ele é um ' +
          'Guardião; na última sala do estágio, um Lord, mais forte.',
      },
      {
        titulo: 'O Lord é a chave do estágio seguinte',
        corpo:
          'Vencer o Lord fecha o estágio e libera o próximo daquele bioma. Você pode voltar e repetir um ' +
          'estágio já limpo quando quiser (toda sala tem o chefe como 30º POKE, limpa ou não), e por padrão ' +
          'o jogo REPETE o estágio em que você está em vez de avançar sozinho: é um jogo idle, e sair do lugar ' +
          'que você escolheu tiraria você da espécie que foi caçar. O interruptor pra mudar isso está nas ' +
          'Automações.',
      },
    ],
  },

  // Dispara com o primeiro POKE na mochila. Os tres pontos aqui sao os que
  // geram "isso e bug?" no primeiro contato: o POKE nao aparece na Equipe, ele
  // volta pro Nivel 1, e o numero colorido do nome nao e a especie.
  {
    id: TUTORIAL_CAPTURA,
    titulo: 'Seu primeiro POKE capturado',
    resumo: 'Para onde o POKE capturado vai, por que ele volta ao Nível 1 e o que a raridade dele significa.',
    curto: 'O POKE capturado foi para a Mochila, no Nível 1. Para ele caçar junto, abra Equipe e traga-o da Mochila.',
    passos: [
      {
        titulo: 'Ele foi pra Mochila, não pra Equipe',
        corpo:
          'POKE capturado entra na Mochila, não na Equipe. A Equipe são os até 6 que caçam com você; a Mochila ' +
          'guarda o resto. Pra colocá-lo em campo, abra a Equipe e traga ele — ou venda na Loja, que é de longe ' +
          'a forma mais lucrativa de ganhar ouro neste jogo.',
      },
      {
        titulo: 'Ele voltou pro Nível 1 — isso é normal',
        corpo:
          'Todo POKE capturado entra no Nível 1, qualquer que fosse o nível dele em campo. O que ele CARREGA do ' +
          'momento da captura é a raridade, o shiny, a natureza e os IVs — e é isso que decide se ele vale a ' +
          'pena criar.',
      },
      {
        titulo: 'A raridade é o que o torna forte',
        corpo:
          'A cor do nome dele é a raridade, sorteada na hora em que ele apareceu e independente da espécie: um ' +
          'Rattata pode nascer Mythic. Quanto mais rara, maior o multiplicador de atributos E o preço de venda. ' +
          'A Wiki tem a tabela completa, e a Calculadora de Força simula qualquer espécie em qualquer raridade.',
      },
    ],
  },
]

export function tutorialPorId(id: string): Tutorial | null {
  return TUTORIAIS.find((t) => t.id === id) ?? null
}
