// A aba "Em construção" das Patch-notes: spoilers do que está sendo pensado.
// São ideias, não promessas. Texto novo precisa de tradução (features/traducao).
export interface IdeiaEmConstrucao {
  titulo: string
  etapa: 'Ideia' | 'Desenhando' | 'Em obras'
  texto: string
}

export const EM_CONSTRUCAO: readonly IdeiaEmConstrucao[] = [
  { titulo: 'Novos cantos do mundo', etapa: 'Desenhando', texto: 'Fazendas, recifes, cavernas escuras, um oásis... novos lugares dentro dos biomas, cada um com seus moradores.' },
  { titulo: 'Depois do nível 250', etapa: 'Ideia', texto: 'Uma torre para quem já chegou ao topo e quer continuar subindo.' },
  { titulo: 'Trilha de elite', etapa: 'Ideia', texto: 'Um caminho mais duro entre o nível 100 e o 150, com recompensas à altura.' },
  { titulo: 'Batalhas com mais vida', etapa: 'Ideia', texto: 'Mais movimento, reação e emoção em cada golpe.' },
  { titulo: 'Novos treinadores', etapa: 'Ideia', texto: 'Alguns rostos conhecidos estão se arrumando para aparecer no seu guarda-roupa.' },
]
