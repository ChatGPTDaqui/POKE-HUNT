// Hand-authored changelog — NOT spreadsheet-driven (see CLAUDE.md's "fonte
// de dados" note; this has no equivalent in dados_do_jogo.xlsx). Rendered by
// js/ui/panels/SettingsScreen.js's "Patch-notes" tab, newest first (the
// array is already kept in that order — see sortByDateDesc below, which
// re-sorts defensively so a future out-of-order entry can't silently render
// wrong instead of just looking odd in the source file).
export interface PatchNoteEntry {
  version: string
  date: string
  title: string
  highlights: string[]
}

/** Nota nova entra AQUI, no topo. Uma por dia; as anteriores a 9.38 moram em patchNotesAntigas.ts. */
export const PATCH_NOTES_RECENTES: PatchNoteEntry[] = [
  {
    version: '9.80',
    date: '2027-01-02',
    title: 'Evoluir um POKE passa a registrar a espécie na Pokédex',
    highlights: [
      'Vaporeon, Jolteon, Flareon, Espeon e Umbreon não aparecem em caçada e agora entram na Pokédex ao evoluir o Eevee. Quem já tinha evoluído foi registrado.',
      'A ficha da Pokédex avisa quando um POKE só pode ser conseguido por evolução.',
    ],
  },
  {
    version: '9.79',
    date: '2027-01-02',
    title: 'O Continente Negro e novos planos',
    highlights: [
      'Um lugar que não está em nenhum mapa apareceu na aba Em construção, em Patch-notes.',
      'A mesma aba ganhou outras dez ideias que estamos preparando.',
    ],
  },
  {
    version: '9.78',
    date: '2027-01-01',
    title: 'Bônus com origem, avisos maiores e bolinhas certas',
    highlights: [
      'Shadow Tag, Arena Trap, Magnet Pull, Frisk, Pickup, Pickpocket, Honey Gather e Illuminate agora valem com o POKE na reserva, e não só em campo. A descrição de cada uma diz isso. Habilidade repetida não soma.',
      'O botão Bônus ficou mais simples e mostra cada bônus com a origem: habilidade da equipe, item, Profissão, Especialidade ou evento.',
      'Mercado, Mochila, Loja e Troca mostram a habilidade do POKE ao passar a seta ou tocar.',
      'No celular, um toque no POKE já seleciona. Antes era preciso tocar também no balão.',
      'Títulos e skins mostram como foram desbloqueados.',
      'Os avisos de nível, conquista, título e skin têm visual novo e ficam 10 segundos na tela. Um toque fecha antes.',
      'Evolução e ovo chocando aparecem na frente de tudo.',
      'A bolinha de Missões e Contratos acende assim que há prêmio pronto, sem precisar abrir a tela. A aba Recados também avisa quando há recado novo.',
    ],
  },
  {
    version: '9.77',
    date: '2027-01-01',
    title: 'Busca por qualquer palavra em todos os menus',
    highlights: [
      'Mochila, Mercado, Loja, montagem de equipe, Bestiário e Hunts agora acham por tipo, habilidade ou golpe, e não só pelo nome.',
      'Nos seus POKEs, a busca também acha o item segurado, a natureza e a raridade. Nos itens, procura na descrição e no golpe da TM.',
    ],
  },
  {
    version: '9.76',
    date: '2027-01-01',
    title: 'Inicial Raro e ovos da forma inicial',
    highlights: [
      'Treinador novo agora começa com o POKE inicial de raridade Raro.',
      'Ovos só chocam a forma inicial da espécie. Antes, Slowking, Bellossom, Politoed, Hitmonchan, Hitmontop, Gorebyss, Cascoon e Shedinja podiam nascer direto do ovo.',
      'Ovos que você já tinha de uma dessas espécies passaram para a forma inicial dela. POKEs que já nasceram não mudam.',
      'Os avisos de item e captura no campo agora ficam atrás do chat e de toda a interface.',
      'O chat no celular ficou legível no tema claro: letras escuras e nomes coloridos sobre fundo escuro.',
    ],
  },
  {
    version: '9.75',
    date: '2026-12-31',
    title: 'Ano Novo, Comércio e Recados',
    highlights: [
      'Presente de Ano Novo: quem entrar de 31/12 a 03/01 ganha um Ovo Shiny Raro secreto, uma Estrela de Natal e uma Menta da Natureza.',
      'A aba Comércio do chat agora é entre jogadores: anuncie, venda e combine trocas. Os anúncios não somem com o tempo.',
      'Nova aba Recados no chat, com os avisos da equipe do jogo.',
      'Nova aba Em construção nas Patch-notes, com as ideias que estamos preparando.',
      'A busca da Pokédex e da Wiki aceita qualquer palavra: tipo, habilidade, golpe ou bioma.',
      'O resultado de compras e vendas passou para a aba Log.',
      'Agora você vê o POKE inteiro antes de aceitar: raridade, shiny, nível, IV, natureza e item segurado. Toque nele para abrir a ficha completa.',
      'Escolha o que oferecer na grade da Mochila, com busca e filtros de tipo, raridade e shiny. Itens têm filtro por categoria e botão para pôr tudo.',
      'O convite de troca aparece em qualquer tela. Dá para convidar pelo nome ou tocar num amigo online.',
      'Se o outro lado estiver vazio, o jogo avisa e pede uma segunda confirmação. Se a oferta mudar, o botão de confirmar trava por 3 segundos.',
      'O prazo de 15 minutos recomeça a cada mudança na mesa.',
      'Quando uma troca vence ou é cancelada, o POKE volta na hora para a Mochila. Antes ele só aparecia depois de recarregar o jogo.',
      'A tela Troca mostra as suas últimas trocas: o que você entregou e o que recebeu.',
    ],
  },
  {
    version: '9.74',
    date: '2026-12-30',
    title: 'Roupas das Profissões',
    highlights: [
      'Seis roupas novas para o treinador: os marcos de 60% e 100% de Mentor, Criador e Pesquisador liberam uma cada.',
      'Elas valem enquanto o marco estiver ativo: ao refazer a árvore, o treinador volta a ser o Mochileiro.',
      'Agatha e Blaine também chegaram, pelas conquistas de cada um.',
    ],
  },
  {
    version: '9.73',
    date: '2026-12-29',
    title: 'Profissões: Mentor, Criador e Pesquisador',
    highlights: [
      'Três árvores de talentos compradas com ouro. Cada ponto custa mais que o anterior, contando as três árvores juntas.',
      'Mentor: um segundo POKE anda atrás do seu treinador e aprende só de assistir, com até 25% da EXP de cada vitória.',
      'Criador: ovos mais rápidos, IVs e raridades melhores. No caminho, você escolhe a natureza e um IV no máximo.',
      'Pesquisador: mais captura e mais itens, uma isca para a espécie que você quer e o dobro da chance de shiny.',
      'Os marcos de 35%, 60% e 100% pedem uma prova e dão títulos. As provas contam a partir do seu primeiro ponto na árvore.',
      'Dá para refazer uma árvore quando quiser: 70% do ouro volta e as provas concluídas ficam.',
    ],
  },
  {
    version: '9.72',
    date: '2026-12-26',
    title: 'Ficha completa no Mercado e setas no perfil',
    highlights: [
      'No Mercado, abra a ficha completa de qualquer POKE à venda antes de comprar: IVs, atributos, natureza, habilidade e golpes.',
      'Na ficha, as setas passam para o POKE anterior ou o próximo da lista em que você está.',
      'Shiny agora só aparece na raridade Ultra para cima, e ficou bem mais raro. Os contratos de shiny pararam de ser sorteados; os ovos shiny que você já tem continuam valendo.',
      'O balão de um efeito de batalha fica na tela até você mover o mouse, mesmo que o POKE ande ou caia.',
      'Ouro, EXP e diamantes aparecem coloridos no Log e nos avisos.',
      'A tela de boas-vindas mostra o que mudou desde a sua última visita.',
      'Quem recebe o convite de retorno pode ativar EXP ×1,5 por 25 horas, para o POKE e o Treinador.',
    ],
  },
  {
    version: '9.71',
    date: '2026-12-25',
    title: 'Celular redesenhado, roupas novas e Pesadelo Profundo',
    highlights: [
      'O jogo foi refeito para o celular em pé: mais campo de batalha, menus em tela cheia e botões do tamanho do dedo.',
      'Pesadelo Profundo, Domínio de Espécie, Contratos de Uso e prêmios por bioma e por liga de ginásio.',
      '23 roupas novas de treinador, uma descrição para cada Pokémon e cenas novas para quatro golpes.',
      'Batalhas mais leves em aparelhos sem placa de vídeo, e a Especialidade de Normal destravada.',
    ],
  },
  {
    version: '9.60',
    date: '2026-12-24',
    title: 'Jogue sem cadastro e golpes refeitos',
    highlights: [
      'Demo sem conta, com o Professor Carvalho. No fim, crie a conta e leve o progresso.',
      'Jornada do Novato em capítulos e Impulso de Novato com EXP em dobro e além no começo.',
      'Os golpes mais fortes ganharam animações novas, e cada efeito de batalha agora mostra quem causou e quanto falta.',
      'O jogo abre mais rápido e pesa menos no processador.',
    ],
  },
  {
    version: '9.56',
    date: '2026-12-23',
    title: 'Tática, ginásios mais justos e a herbalista',
    highlights: [
      'A Tática faz o POKE usar buffs, debuffs e status na hora certa, nas caçadas, ginásios e PvP.',
      'Ginásios mais justos, e a Melissa, no Hospital, troca a Natureza do POKE com uma Menta.',
      'Desmaiar não tira mais EXP, o lendário derrotado fica derrotado e lutas infinitas acabaram.',
      'No PvP, sem defesa montada, o time de ataque defende. A Wiki mostra a chance de cada item.',
    ],
  },
  {
    version: '9.50',
    date: '2026-12-22',
    title: 'Batalhas com nova coreografia e efeitos na tela',
    highlights: [
      'Todo golpe tem começo, meio e fim, e os efeitos ativos aparecem no corpo do POKE e no chão.',
      'Ande com o treinador pelo Hospital e pelas caçadas.',
      'Mapas de caçada revisados: só bloqueia o que bloqueia de verdade.',
      'Duelos com a arena inteira na tela, montagem de equipe mais fácil e avisos atrás dos menus.',
    ],
  },
  {
    version: '9.44',
    date: '2026-12-21',
    title: 'Habilidades e golpes funcionando',
    highlights: [
      '36 habilidades e mais 59 golpes que não tinham efeito agora funcionam.',
      'Novos itens seguráveis: Oran Berry, Sitrus Berry e Lum Berry.',
    ],
  },
  {
    version: '9.43',
    date: '2026-12-20',
    title: 'Evento de Natal: a Estrela que sorteia IVs',
    highlights: [
      'Até 31 de dezembro, POKEs derrotados podem soltar a rara Estrela de Natal.',
      'Use-a na Mochila para sortear os 6 IVs de um POKE e escolher com quais ficar. Ela também vai ao Mercado.',
    ],
  },
  {
    version: '9.42',
    date: '2026-12-19',
    title: 'Treinadores com passo novo, Misty e Brock',
    highlights: [
      'Caminhada nova em 8 direções e as skins de Brock e Misty.',
    ],
  },
  {
    version: '9.41',
    date: '2026-12-18',
    title: 'Raridade à vista, golpes de dois turnos e chefes mais fortes',
    highlights: [
      'Molduras novas por raridade, e golpes como Fly e Solar Beam gastam dois turnos de verdade.',
      'Chefes de sala com o dobro dos atributos, cena nova de viagem e saída da caçada em 3 segundos.',
      'Pedras com nomes e ícones da franquia, item segurado trocável na caçada e cursor de Poké Bola.',
    ],
  },
  {
    version: '9.38',
    date: '2026-12-17',
    title: 'Itens no Mercado, auto-venda e surgimento com estilo',
    highlights: [
      'POKEs surgem no mapa com círculo mágico na cor da raridade, e o Mítico é prismático.',
      'O Mercado mostra raridade, IV e atributos de cada anúncio, e a auto-venda aparece no chat.',
      'Depois do chefe, a próxima área abre mais rápido. Wiki atualizada e até 30 sugestões por dia.',
    ],
  },
]

/**
 * Compara versao por SEGMENTO, e nao por `Number()` (PH-138).
 *
 * `Number('7.10')` e **7.1**, e `Number('7.9')` e 7.9 — ou seja, o desempate
 * antigo punha a 7.9 ACIMA da 7.10. Nao era hipotetico: apareceu no instante em
 * que a primeira versao de minor com dois digitos entrou, e o efeito e a nota
 * mais nova renderizar embaixo da anterior. Versao e lista de inteiros
 * separados por ponto, nao decimal.
 */
function compararVersao(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pb[i] ?? 0) - (pa[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

export function sortedPatchNotes(notas: readonly PatchNoteEntry[] = PATCH_NOTES_RECENTES): PatchNoteEntry[] {
  return [...notas].sort((a, b) => (
    a.date < b.date ? 1 : a.date > b.date ? -1 : compararVersao(a.version, b.version)
  ));
}
