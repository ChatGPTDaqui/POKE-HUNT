// Lista dos posts do blog: a página /blog/ e os "leia também" saem daqui.
// Cada post tem a própria página em src/pages/blog/<slug>.astro. Os números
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

export const dataPorExtenso = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
