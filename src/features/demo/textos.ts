// Falas e rotulos da demo, nos tres idiomas.
//
// Fora do dicionario do jogo de proposito: a fala e digitada letra a letra, e o
// tradutor da tela trabalha com o no de texto INTEIRO. Aqui a frase ja nasce no
// idioma do visitante e a caixa a desenha dentro de `data-sem-traducao`.
//
// Regras das falas: uma ideia por balao, ate 84 letras, no maximo tres seguidas
// sem o jogador fazer alguma coisa.
import type { Idioma } from '@/features/auth/idioma'
import { ES } from './textos.es'
import type { IdDoPasso } from './roteiro'

/** Expressao do Prof. Carvalho; o nome e o do arquivo em `assets/demo/`. */
export type Expressao = 'sorriso' | 'fala' | 'surpresa' | 'pensa'
export interface Fala { rosto: Expressao; texto: string }

export interface TextosDaDemo {
  professor: string
  jaTenhoConta: string
  /** Instrucao que fica embaixo da caixa de fala. */
  continuar: string
  escrevendo: string
  carregando: string
  passo: (n: number, total: number) => string
  salvar: string
  somLigado: string
  somDesligado: string

  intro: Fala[]
  depoisDoVisual: Fala[]
  depoisDoInicial: (poke: string) => Fala[]

  visual: { titulo: string; roupa: string; foto: string; bloqueada: string; mais: string; confirmar: string }
  inicial: { titulo: string; subtitulo: string; escolher: (poke: string) => string; dicas: Record<string, string>; tipo: string; stats: { hp: string; ataque: string; velocidade: string } }

  falas: Partial<Record<IdDoPasso, (x: { poke: string; capturado: string; rival: string }) => Fala[]>>
  tarefas: Partial<Record<IdDoPasso, string>>
  /** O jogador saiu da hunt no meio de um passo que acontece nela. */
  voltarParaHunt: string
  /** A tarefa de andar em aparelho de toque, sem citar teclado. */
  andarNoToque: string
  contadorDeBolas: (n: number) => string

  kit: { titulo: string; subtitulo: string; ouro: string; pegar: string }
  captura: { titulo: string; frase: (poke: string) => string; continuar: string }
  metas: { titulo: string; subtitulo: string; itens: { titulo: string; texto: string }[]; continuar: string }
  cadastro: {
    titulo: string; subtitulo: string; levando: string
    poke: (nome: string, nivel: number) => string
    capturas: (n: number) => string
    treinador: (nivel: number) => string
    presente: string; presenteItens: string
    nome: string; nomeDica: string; email: string; senha: string; senhaDica: string
    mostrar: string; ocultar: string
    enviar: string; enviando: string; salvando: string
    agoraNao: string; falhou: string; tentarDeNovo: string; seguir: string
  }
  boasVindas: (nome: string) => Fala[]
}

const PT: TextosDaDemo = {
  professor: 'Prof. Carvalho',
  jaTenhoConta: 'Já tenho conta',
  continuar: 'Toque para continuar',
  escrevendo: 'Segure para acelerar',
  carregando: 'Preparando sua jornada...',
  passo: (n, total) => `Passo ${n} de ${total}`,
  salvar: 'Salvar progresso',
  somLigado: 'Som ligado',
  somDesligado: 'Som desligado',

  intro: [
    { rosto: 'sorriso', texto: 'Olá! Eu sou o Professor Carvalho. Que bom que você chegou!' },
    { rosto: 'fala', texto: 'Aqui seus POKEs lutam sozinhos. Você decide o time, o lugar e a estratégia.' },
    { rosto: 'sorriso', texto: 'Mas antes me diga: como você é?' },
  ],
  depoisDoVisual: [
    { rosto: 'surpresa', texto: 'Que estilo! Agora, a escolha mais importante de todas...' },
  ],
  depoisDoInicial: (poke) => [
    { rosto: 'sorriso', texto: `${poke} gostou de você! Venha, tenho um presente no Hospital.` },
  ],

  visual: {
    titulo: 'Quem é você?', roupa: 'Seu visual em campo', foto: 'Sua foto de treinador',
    bloqueada: 'Você libera jogando', mais: 'Ver mais fotos', confirmar: 'Esse sou eu!',
  },
  inicial: {
    titulo: 'Escolha seu parceiro', subtitulo: 'Ele vai com você até o fim. Todos evoluem duas vezes.',
    escolher: (poke) => `Escolher ${poke}`,
    dicas: {
      charmander: 'Forte contra Planta e Inseto. Ataca rápido.',
      squirtle: 'Forte contra Fogo, Pedra e Terra. Aguenta mais.',
      bulbasaur: 'Forte contra Água, Pedra e Terra. Equilibrado.',
    },
    tipo: 'Tipo', stats: { hp: 'Vida', ataque: 'Ataque', velocidade: 'Velocidade' },
  },

  falas: {
    andar: () => [{ rosto: 'sorriso', texto: 'Aqui é o Hospital, sua base. Este é você: ande até mim!' }],
    kit: () => [{ rosto: 'sorriso', texto: 'Muito bem! Todo treinador começa com um kit. Este é o seu.' }],
    'abrir-hunt': ({ poke }) => [
      { rosto: 'fala', texto: 'Os POKEs selvagens vivem nas hunts. A primeira é a Rota 46.' },
      { rosto: 'sorriso', texto: `Vamos ver do que ${poke} é capaz!` },
    ],
    'ligar-bot': ({ poke }) => [
      { rosto: 'surpresa', texto: `Vitória! ${poke} ganhou EXP e você ganhou ouro.` },
      { rosto: 'fala', texto: 'Agora o segredo dos campeões: o Bot. Ele lança as Poké Balls por você.' },
    ],
    explorar: ({ capturado }) => [
      { rosto: 'surpresa', texto: `${capturado} agora é seu! O Bot continua capturando sozinho.` },
      { rosto: 'fala', texto: 'Enquanto eles lutam, o mapa é seu. Dê uma volta!' },
    ],
    cacar: () => [
      { rosto: 'sorriso', texto: 'É isso! Cada captura vale ouro ou um lugar no seu time.' },
      { rosto: 'fala', texto: 'Aproveite: capture tudo o que puder!' },
    ],
    comprar: () => [
      { rosto: 'pensa', texto: 'Opa, acabaram as Poké Balls! E as Potions estão no fim.' },
      { rosto: 'fala', texto: 'Sem problema: a Loja abre de qualquer lugar. Compre 10 de cada.' },
    ],
    rival: ({ rival }) => [
      { rosto: 'sorriso', texto: 'Mochila cheia! Agora nada pode dar err...' },
      { rosto: 'surpresa', texto: `Cuidado! Um ${rival} muito mais forte entrou na rota!` },
    ],
    voltar: ({ poke }) => [
      { rosto: 'pensa', texto: `${poke} desmaiou. Acontece com todo treinador, e não se perde nada.` },
      { rosto: 'fala', texto: 'No Hospital a cura é grátis, sempre que você precisar.' },
    ],
    metas: ({ poke }) => [
      { rosto: 'surpresa', texto: `${poke} está novo em folha! Um dia aquele rival vai perder para vocês.` },
      { rosto: 'sorriso', texto: 'Você já sabe o essencial. Olhe só o que vem pela frente!' },
    ],
    cadastro: () => [
      { rosto: 'fala', texto: 'Falta uma coisa: registrar você, para nada disso se perder.' },
    ],
  },
  tarefas: {
    andar: 'Toque no chão, ou use WASD, para andar até o Professor',
    'abrir-hunt': 'Abra Hunt e entre na Rota 46',
    'primeira-vitoria': 'Seu POKE luta sozinho. Veja a primeira vitória!',
    'ligar-bot': 'Abra o Bot e ligue o Auto-Catch',
    'primeira-captura': 'Espere a próxima vitória: o Bot vai lançar a Poké Ball',
    explorar: 'Toque no mapa, ou use WASD, para andar pela rota',
    cacar: 'Capture até acabarem as Poké Balls',
    comprar: 'Compre 10 Poké Balls e 10 Potions na Loja',
    rival: 'Aguente firme!',
    voltar: 'Toque em Hospital para voltar',
    enfermeira: 'Toque na enfermeira para curar seu POKE',
    livre: 'Continue caçando e salve seu progresso quando quiser',
  },
  andarNoToque: 'Toque no chão para andar até o Professor',
  voltarParaHunt: 'Volte para a Rota 46: abra Hunt e toque em Entrar',
  contadorDeBolas: (n) => `Poké Balls: ${n}`,

  kit: { titulo: 'Kit do treinador', subtitulo: 'Tudo para a sua primeira caçada', ouro: 'Ouro', pegar: 'Pegar tudo' },
  captura: { titulo: 'Capturado!', frase: (poke) => `${poke} entrou para a sua coleção`, continuar: 'Demais!' },
  metas: {
    titulo: 'Sua jornada', subtitulo: 'O que espera por você logo depois daqui',
    itens: [
      { titulo: 'Primeira evolução', texto: 'Com o bônus de novato, seu parceiro evolui já nas primeiras caçadas.' },
      { titulo: 'O primeiro Lord', texto: 'O chefe de cada região. Vencer um abre novos estágios e o Mercado.' },
      { titulo: 'Baú offline', texto: 'Seu time junta ouro e EXP mesmo com o jogo fechado.' },
      { titulo: 'Ginásios e o Campeão', texto: 'Insígnias, raridades, shinies e duelos contra outros treinadores.' },
    ],
    continuar: 'Eu quero!',
  },
  cadastro: {
    titulo: 'Salve sua jornada', subtitulo: 'É grátis e leva menos de um minuto.', levando: 'Vai com você',
    poke: (nome, nivel) => `${nome} Lv ${nivel}`,
    capturas: (n) => (n === 1 ? '1 POKE capturado' : `${n} POKEs capturados`),
    treinador: (nivel) => `Treinador Lv ${nivel}`,
    presente: 'Presente de boas-vindas', presenteItens: '500 Poké Balls, 500 Potions e 50 Revives',
    nome: 'Nome do treinador', nomeDica: '3 a 16 letras, números ou _', email: 'E-mail', senha: 'Senha',
    senhaDica: '8 ou mais, com letras e números', mostrar: 'Mostrar senha', ocultar: 'Ocultar senha',
    enviar: 'Salvar e continuar', enviando: 'Criando sua conta...', salvando: 'Guardando seu progresso...',
    agoraNao: 'Agora não', falhou: 'Sua conta foi criada, mas o progresso ainda não foi salvo.',
    tentarDeNovo: 'Tentar de novo', seguir: 'Entrar assim mesmo',
  },
  boasVindas: (nome) => [
    { rosto: 'sorriso', texto: `Pronto, ${nome}! Tudo salvo, e seu presente já está na Mochila.` },
    { rosto: 'fala', texto: 'Siga a Jornada do Novato, logo acima dos botões. Cada objetivo dá um prêmio.' },
    { rosto: 'surpresa', texto: 'E seu bônus de EXP está ativo. Volte para a caçada!' },
  ],
}

const EN: TextosDaDemo = {
  professor: 'Prof. Oak',
  jaTenhoConta: 'I have an account',
  continuar: 'Tap to continue',
  escrevendo: 'Hold to speed up',
  carregando: 'Getting your journey ready...',
  passo: (n, total) => `Step ${n} of ${total}`,
  salvar: 'Save progress',
  somLigado: 'Sound on',
  somDesligado: 'Sound off',

  intro: [
    { rosto: 'sorriso', texto: "Hello there! I'm Professor Oak. I'm so glad you're here!" },
    { rosto: 'fala', texto: 'Here your POKEs fight on their own. You choose the team, place and strategy.' },
    { rosto: 'sorriso', texto: 'But first, tell me: what do you look like?' },
  ],
  depoisDoVisual: [
    { rosto: 'surpresa', texto: 'What a style! Now, the most important choice of all...' },
  ],
  depoisDoInicial: (poke) => [
    { rosto: 'sorriso', texto: `${poke} likes you! Come along, I have a gift at the Hospital.` },
  ],

  visual: {
    titulo: 'Who are you?', roupa: 'Your look in the field', foto: 'Your trainer photo',
    bloqueada: 'Unlocked by playing', mais: 'More photos', confirmar: "That's me!",
  },
  inicial: {
    titulo: 'Choose your partner', subtitulo: 'A friend for the whole journey. Each one evolves twice.',
    escolher: (poke) => `Choose ${poke}`,
    dicas: {
      charmander: 'Strong against Grass and Bug. Attacks fast.',
      squirtle: 'Strong against Fire, Rock and Ground. Tough.',
      bulbasaur: 'Strong against Water, Rock and Ground. Balanced.',
    },
    tipo: 'Type', stats: { hp: 'HP', ataque: 'Attack', velocidade: 'Speed' },
  },

  falas: {
    andar: () => [{ rosto: 'sorriso', texto: "This is the Hospital, your home base. That's you: walk over to me!" }],
    kit: () => [{ rosto: 'sorriso', texto: 'Well done! Every trainer starts with a kit. This one is yours.' }],
    'abrir-hunt': ({ poke }) => [
      { rosto: 'fala', texto: 'Wild POKEs live in the hunts. The first one is Route 46.' },
      { rosto: 'sorriso', texto: `Let's see what ${poke} can do!` },
    ],
    'ligar-bot': ({ poke }) => [
      { rosto: 'surpresa', texto: `Victory! ${poke} earned EXP and you earned gold.` },
      { rosto: 'fala', texto: "Now the champions' secret: the Bot. It throws Poké Balls for you." },
    ],
    explorar: ({ capturado }) => [
      { rosto: 'surpresa', texto: `${capturado} is yours now! The Bot keeps catching on its own.` },
      { rosto: 'fala', texto: 'While they fight, the map is all yours. Take a walk!' },
    ],
    cacar: () => [
      { rosto: 'sorriso', texto: "That's it! Every catch is worth gold or a spot on your team." },
      { rosto: 'fala', texto: 'Go on: catch everything you can!' },
    ],
    comprar: () => [
      { rosto: 'pensa', texto: "Oh, you're out of Poké Balls! And Potions are running low." },
      { rosto: 'fala', texto: 'No problem: the Shop opens from anywhere. Buy 10 of each.' },
    ],
    rival: ({ rival }) => [
      { rosto: 'sorriso', texto: 'Your bag is full! Now nothing can go wro...' },
      { rosto: 'surpresa', texto: `Watch out! A much stronger ${rival} has entered the route!` },
    ],
    voltar: ({ poke }) => [
      { rosto: 'pensa', texto: `${poke} fainted. It happens to every trainer, and nothing is lost.` },
      { rosto: 'fala', texto: 'At the Hospital, healing is free whenever you need it.' },
    ],
    metas: ({ poke }) => [
      { rosto: 'surpresa', texto: `${poke} is as good as new! One day you two will beat that rival.` },
      { rosto: 'sorriso', texto: 'You already know the basics. Look at what comes next!' },
    ],
    cadastro: () => [
      { rosto: 'fala', texto: "One last thing: let's register you, so none of this is lost." },
    ],
  },
  tarefas: {
    andar: 'Tap the floor, or use WASD, to walk to the Professor',
    'abrir-hunt': 'Open Hunt and enter Route 46',
    'primeira-vitoria': 'Your POKE fights on its own. Watch the first win!',
    'ligar-bot': 'Open the Bot and turn on Auto-Catch',
    'primeira-captura': 'Wait for the next win: the Bot will throw a Poké Ball',
    explorar: 'Tap the map, or use WASD, to walk around the route',
    cacar: 'Keep catching until the Poké Balls run out',
    comprar: 'Buy 10 Poké Balls and 10 Potions in the Shop',
    rival: 'Hold on!',
    voltar: 'Tap Hospital to go back',
    enfermeira: 'Tap the nurse to heal your POKE',
    livre: 'Keep hunting and save your progress whenever you like',
  },
  andarNoToque: 'Tap the floor to walk to the Professor',
  voltarParaHunt: 'Go back to Route 46: open Hunt and tap Enter',
  contadorDeBolas: (n) => `Poké Balls: ${n}`,

  kit: { titulo: 'Trainer kit', subtitulo: 'Everything for your first hunt', ouro: 'Gold', pegar: 'Take it all' },
  captura: { titulo: 'Gotcha!', frase: (poke) => `${poke} joined your collection`, continuar: 'Awesome!' },
  metas: {
    titulo: 'Your journey', subtitulo: 'What is waiting for you right after this',
    itens: [
      { titulo: 'First evolution', texto: 'With the newcomer boost, your partner evolves in the first few hunts.' },
      { titulo: 'The first Lord', texto: 'The boss of each region. Beating one opens new stages and the Market.' },
      { titulo: 'Offline chest', texto: 'Your team collects gold and EXP even when the game is closed.' },
      { titulo: 'Gyms and the Champion', texto: 'Badges, rarities, shinies and duels against other trainers.' },
    ],
    continuar: 'I want it!',
  },
  cadastro: {
    titulo: 'Save your journey', subtitulo: "It's free and takes less than a minute.", levando: 'Coming with you',
    poke: (nome, nivel) => `${nome} Lv ${nivel}`,
    capturas: (n) => (n === 1 ? '1 POKE caught' : `${n} POKEs caught`),
    treinador: (nivel) => `Trainer Lv ${nivel}`,
    presente: 'Welcome gift', presenteItens: '500 Poké Balls, 500 Potions and 50 Revives',
    nome: 'Trainer name', nomeDica: '3 to 16 letters, numbers or _', email: 'Email', senha: 'Password',
    senhaDica: '8 or more, with letters and numbers', mostrar: 'Show password', ocultar: 'Hide password',
    enviar: 'Save and continue', enviando: 'Creating your account...', salvando: 'Saving your progress...',
    agoraNao: 'Not now', falhou: 'Your account was created, but your progress is not saved yet.',
    tentarDeNovo: 'Try again', seguir: 'Enter anyway',
  },
  boasVindas: (nome) => [
    { rosto: 'sorriso', texto: `All set, ${nome}! Everything is saved, and your gift is in the Bag.` },
    { rosto: 'fala', texto: 'Follow the Rookie Journey, right above the buttons. Every goal has a prize.' },
    { rosto: 'surpresa', texto: 'And your EXP boost is active. Back to the hunt!' },
  ],
}

export const TEXTOS_DA_DEMO: Record<Idioma, TextosDaDemo> = { pt: PT, en: EN, es: ES }
