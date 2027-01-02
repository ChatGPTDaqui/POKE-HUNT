// A aba "Em construção" das Patch-notes: spoilers do que está sendo pensado.
// São ideias, não promessas. Texto novo precisa de tradução (features/traducao).
export interface IdeiaEmConstrucao {
  titulo: string
  etapa: 'Ideia' | 'Desenhando' | 'Em obras'
  texto: string
  /** Destaque sombrio, com o texto contado em parágrafos depois de `texto`. */
  lenda?: readonly string[]
}

export const EM_CONSTRUCAO: readonly IdeiaEmConstrucao[] = [
  {
    titulo: 'O Continente Negro',
    etapa: 'Ideia',
    lenda: [
      'Poucos chegaram lá. Menos ainda sabem o caminho. E ninguém fala sobre isso em voz alta, porque a humanidade foi ensinada a não saber que ele existe.',
      'Lá as trevas são tão densas que entraram no sangue. Os Pokémon que nascem na escuridão são negros, deformados no que têm de mais profundo, e fazem coisas que a espécie deles nunca deveria fazer.',
      'A passagem é vendida só de ida. Ninguém promete quanto tempo você vai durar. O que juntar pelo caminho pertence à escuridão, e com isso você terá de sobreviver.',
      'Mas uma coisa é fato: o que se encontra lá é muito raro.',
      'Você compraria a passagem?',
    ],
    texto: 'Há um lugar que não aparece em nenhum mapa. Quem o apagou sabia o que estava fazendo.',
  },
  { titulo: 'Novos cantos do mundo', etapa: 'Desenhando', texto: 'Fazendas, recifes, cavernas escuras, um oásis... novos lugares dentro dos biomas, cada um com seus moradores.' },
  { titulo: 'Depois do nível 250', etapa: 'Ideia', texto: 'Uma torre para quem já chegou ao topo e quer continuar subindo.' },
  { titulo: 'Trilha de elite', etapa: 'Ideia', texto: 'Um caminho mais duro entre o nível 100 e o 150, com recompensas à altura.' },
  { titulo: 'Batalhas com mais vida', etapa: 'Ideia', texto: 'Mais movimento, reação e emoção em cada golpe.' },
  { titulo: 'Novos treinadores', etapa: 'Ideia', texto: 'Alguns rostos conhecidos estão se arrumando para aparecer no seu guarda-roupa.' },
  { titulo: 'Exiba quem você é', etapa: 'Ideia', texto: 'Molduras, títulos e skins novos, à vista de todos no chat e em outros cantos do jogo.' },
  { titulo: 'Uma praça ao vivo', etapa: 'Ideia', texto: 'Um lugar para andar livre, encontrar outros treinadores ao vivo e mostrar os seus Pokémon.' },
  { titulo: 'Profissões maiores', etapa: 'Ideia', texto: 'Melhorias nas Profissões atuais e novos ofícios para aprender.' },
  { titulo: 'Mudar quem seu Pokémon é', etapa: 'Ideia', texto: 'Formas de trocar características de um Pokémon, para aquele parceiro querido chegar onde você quer.' },
  { titulo: 'Diamantes que valem a pena', etapa: 'Ideia', texto: 'Usos de verdade para os seus diamantes.' },
  { titulo: 'Chefe global', etapa: 'Ideia', texto: 'Uma ameaça grande demais para um treinador só, enfrentada por todo o servidor.' },
  { titulo: 'Um time, não um herói', etapa: 'Ideia', texto: 'Desafios em que um único Pokémon forte não basta: você vai precisar de uma equipe.' },
  { titulo: 'Comunidade', etapa: 'Ideia', texto: 'Lugares e ferramentas para os jogadores se encontrarem e crescerem juntos.' },
  { titulo: 'Apoiadores e criadores', etapa: 'Ideia', texto: 'Um programa para quem apoia o jogo, faz transmissões ou cria conteúdo sobre ele.' },
  { titulo: 'Força não é tudo', etapa: 'Ideia', texto: 'Mais espaço para estratégia: Pokémon que batem pouco, mas viram a luta do jeito certo.' },
]
