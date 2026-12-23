// Lista dos posts do blog: a página /dicas/ e os "leia também" saem daqui.
// Cada post tem a própria página em src/pages/dicas/<slug>.astro. Os números
// das regras vêm de src/wiki/dados.ts (dados do jogo), nunca digitados à mão.

export interface Post {
  slug: string
  titulo: string
  descricao: string
  /** ISO, data de publicação. */
  data: string
  sprite: string
  resumo: string
}

export const POSTS: Post[] = [
  {
    slug: 'melhores-jogos-idle-de-pokemon',
    titulo: 'Melhores jogos idle de Pokémon no navegador em 2026',
    descricao:
      'Seis jogos idle de Pokémon grátis para navegador comparados: progresso com o jogo fechado, multiplayer, idiomas e o que a loja de cada um vende.',
    data: '2026-12-23',
    sprite: 'eevee',
    resumo: 'Seis jogos de fãs lado a lado, incluindo o nosso, para você escolher sem testar todos.',
  },
  {
    slug: 'erros-de-iniciante',
    titulo: '7 erros que todo iniciante comete no Poke Inspiration',
    descricao:
      'Auto-Captura desligada, barra travada em 29/30, estágio que não avança: os erros mais comuns de quem começa no Poke Inspiration e como sair deles.',
    data: '2026-12-03',
    sprite: 'squirtle',
    resumo: 'Se a caçada parece travada ou a Mochila não enche, a resposta provavelmente está aqui.',
  },
  {
    slug: 'como-bater-mais-forte',
    titulo: 'Como fazer seu POKE bater mais forte: tipo, STAB e golpe em área',
    descricao:
      'Tutorial de combate do Poke Inspiration: como a IA escolhe o golpe, por que o STAB importa, quando o golpe em área entra e o perigo do Struggle.',
    data: '2026-12-03',
    sprite: 'charmander',
    resumo: 'Entender como a IA escolhe o golpe é o atalho para caçar mais rápido.',
  },
  {
    slug: 'especialidades',
    titulo: 'Especialidades: o upgrade que vale para a conta inteira',
    descricao:
      'Guia de Especialidades do Poke Inspiration: trilhas de Dano e Defesa por tipo, como subir de nível e por que vale planejar as Pedras.',
    data: '2026-12-03',
    sprite: 'dragonite',
    resumo: 'Bônus permanente por tipo, para todos os seus POKEs. Vale cada Pedra, se você planejar.',
  },
  {
    slug: 'quando-evoluir',
    titulo: 'Quando evoluir: evolução por nível, evolução especial e Eevee',
    descricao:
      'Tutorial de evolução no Poke Inspiration: quando apertar o botão, como funciona a evolução especial com Pedras e como escolher o destino do Eevee.',
    data: '2026-12-03',
    sprite: 'bulbasaur',
    resumo: 'Evoluir tarde não tira golpe. Evoluir errado gasta Pedra. Veja como decidir.',
  },
  {
    slug: 'status-e-clima',
    titulo: 'Status e clima: o que está derrubando seu POKE',
    descricao:
      'Veneno, queimadura, paralisia, sono e clima no Poke Inspiration: o que cada um faz, como a Auto-Status ajuda e como usar a chuva e o sol a seu favor.',
    data: '2026-12-03',
    sprite: 'krabby',
    resumo: 'Quando o POKE cai sem motivo aparente, quase sempre é status ou clima.',
  },
  {
    slug: 'o-que-e-poke-inspiration',
    titulo: 'Poke Inspiration: o jogo idle de captura que roda no navegador',
    descricao:
      'O que é o Poke Inspiration, como funciona a caçada automática e por que ele é um idle com escolhas de verdade. Grátis, sem download, no PC e no celular.',
    data: '2026-12-03',
    sprite: 'pikachu',
    resumo: 'Um idle em que o time luta sozinho e você decide onde caçar, quem evoluir e o que fazer com cada captura.',
  },
  {
    slug: 'como-cacar-shiny',
    titulo: 'Como caçar shiny no Poke Inspiration',
    descricao:
      'Guia de shiny no Poke Inspiration: a chance, a Auto-Captura, regras por espécie, por que a auto-venda nunca vende shiny e os ovos de contrato.',
    data: '2026-12-03',
    sprite: 'eevee',
    resumo: 'O que muda a chance, como garantir que o shiny não escape e onde os contratos entram na conta.',
  },
  {
    slug: 'guia-dos-biomas',
    titulo: 'Os biomas do Poke Inspiration: por onde começar e como avançar',
    descricao:
      'Rota 46, biomas, estágios, salas, Guardião e Lord: o caminho do primeiro abate até o Campeão Lance e o Modo Pesadelo no Poke Inspiration.',
    data: '2026-12-03',
    sprite: 'pidgey',
    resumo: 'Do primeiro passo na Rota 46 até o Campeão Lance: o que destrava o quê e onde vale caçar.',
  },
  {
    slug: 'como-ganhar-ouro',
    titulo: 'Como ganhar ouro no começo do Poke Inspiration',
    descricao:
      'Dicas de economia para iniciantes no Poke Inspiration: vender capturas, Auto-Venda, cadeado, TMs, Pedras e o Mercado entre jogadores.',
    data: '2026-12-03',
    sprite: 'rattata',
    resumo: 'Capturar para vender, proteger o que importa e não gastar Pedra à toa.',
  },
]

export const postPorSlug = (slug: string): Post => {
  const post = POSTS.find((p) => p.slug === slug)
  if (!post) throw new Error(`Post sem cadastro em blog/posts.ts: ${slug}`)
  return post
}

export const dataPorExtenso = (iso: string, lang: 'pt' | 'en' | 'es' = 'pt') =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString({ pt: 'pt-BR', en: 'en-US', es: 'es-ES' }[lang], { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
