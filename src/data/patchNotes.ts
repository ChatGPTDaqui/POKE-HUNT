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

/** Nota nova entra AQUI, no topo. As anteriores a 9.51 moram em patchNotesAntigas.ts. */
export const PATCH_NOTES_RECENTES: PatchNoteEntry[] = [
  {
    version: '9.71',
    date: '2026-12-25',
    title: 'Equipe, ficha do POKE e todos os outros menus redesenhados para o celular',
    highlights: [
      'Na Equipe, os seis POKEs aparecem com vida, tipos e avisos. Toque em um para escolher e use os botões do pé da tela.',
      'A ficha do POKE mostra cada atributo com a barra do IV, os traços e as forças e fraquezas em seções separadas.',
      'No Social, a conversa ocupa a tela inteira. Em Ginásios, tocar numa insígnia abre o desafio por cima, com o botão sempre à vista.',
      'Missões, Contratos, Especialidades, PvP, Mercado, Troca e Ranking ganharam letras maiores, nomes sem corte e botões do tamanho do dedo.',
      'No perfil de outro treinador, agora dá para adicionar e convidar para trocar.',
    ],
  },
  {
    version: '9.70',
    date: '2026-12-25',
    title: 'Cada Pokémon ganhou uma descrição',
    highlights: [
      'Toda ficha agora conta um pouco de quem é o Pokémon: como ele vive, o que come, do que tem medo.',
      'A descrição aparece na Pokédex, no perfil, na Equipe, na Mochila e no Bestiário, no idioma que você joga.',
    ],
  },
  {
    version: '9.69',
    date: '2026-12-25',
    title: 'Vinte e três roupas novas de treinador',
    highlights: [
      'Vinte e três personagens agora têm roupa de campo, de Blue, Ash e Leaf a Giovanni, Sabrina e Steven Stone. Escolha no Perfil, em Aparência.',
      'Cada roupa vem de uma conquista: a que ainda está trancada mostra ali mesmo o que falta fazer. Se você já tem a conquista, ela já está liberada.',
    ],
  },
  {
    version: '9.68',
    date: '2026-12-25',
    title: 'Pokédex, Hunt e golpes redesenhados para o celular',
    highlights: [
      'Na Pokédex, a lista ocupa a tela toda. Tocar numa espécie abre a ficha por cima, começando por onde encontrar.',
      'Na Hunt, o caminho do bioma ficou maior e livre de botões por cima, e Entrar fica sempre embaixo, ao alcance do polegar.',
      'Para escolher golpes, toque na linha inteira: a fila dos quatro fica no alto, e o botão de informação conta o que cada um faz.',
      'A seta do alto e o Voltar do aparelho agora voltam um passo, em vez de fechar a tela inteira.',
      'Corrigido: a Pokédex mostrava golpes de Status como Especial.',
    ],
  },
  {
    version: '9.67',
    date: '2026-12-25',
    title: 'Loja e Mochila redesenhadas para o celular',
    highlights: [
      'Na Loja, comprar e vender agora têm telas separadas: cada item mostra o que faz, o preço e quantos você já tem.',
      'Na Mochila, a grade ocupa a tela toda e mostra o nome dos itens e o nível e os atributos de cada POKE. Tocar em um abre a ficha por cima, sem perder o lugar.',
      'Vender tudo pelo celular agora pede confirmação.',
      'Corrigido: depois de trocar de menu, o botão Voltar do aparelho podia fechar o jogo.',
    ],
  },
  {
    version: '9.66',
    date: '2026-12-25',
    title: 'Jogo refeito para o celular em pé',
    highlights: [
      'O campo de batalha ganhou muito mais espaço: a equipe, os golpes e os botões agora ficam numa faixa única embaixo, ao alcance do polegar.',
      'Os menus abrem em tela cheia, com textos e botões maiores, e você troca de um para outro direto pela barra de baixo.',
      'A câmera mantém seu POKE no meio da parte livre da tela, e dois dedos sobre o campo aproximam ou afastam a vista.',
      'O chat abre em tela própria, e a última novidade da caçada aparece por alguns segundos acima dos golpes.',
    ],
  },
  {
    version: '9.65',
    date: '2026-12-25',
    title: 'Batalhas mais leves',
    highlights: [
      'A caçada e os duelos ficaram bem mais leves em aparelhos sem placa de vídeo, principalmente com POKEs de atributos perfeitos em campo.',
      'O brilho colorido dos atributos perfeitos continua igual.',
    ],
  },
  {
    version: '9.64',
    date: '2026-12-25',
    title: 'Mais trinta golpes ganharam cena própria',
    highlights: [
      'Flare Blitz, Brave Bird, Thunderbolt, Ice Beam, Shadow Ball, Earth Power, Play Rough, Dream Eater e mais vinte e dois golpes fortes têm animação nova, cada uma com a sua ideia.',
      'Só a animação mudou: dano, tempo e efeitos de cada golpe continuam iguais.',
    ],
  },
  {
    version: '9.63',
    date: '2026-12-25',
    title: 'Pesadelo Profundo, Domínio de Espécie e novos prêmios',
    highlights: [
      'Pesadelo Profundo: vença o estágio 10 de um bioma no Pesadelo e abra 5 graus novos, do nível 250 ao 390. Cada Lord pede uma regra de equipe e vale um ovo Ultra.',
      'Domínio de Espécie: cada família evolutiva ganhou 4 graus de vitórias em campo, com Ultra Balls, Pedras e um ovo Raro dela. Veja no Bestiário.',
      'Contratos de Uso: com 6 POKEs ou mais, 2 contratos do dia pedem para lutar com um tipo ou uma família que você já tem.',
      'Prêmios por bioma: o estágio 10 de cada bioma, no Mundo e no Pesadelo, agora dá ovo, Pedras ou um item segurável à sua escolha. O que você já venceu também vale: colete em Missões, na aba Objetivos.',
      'Ligas de ginásio: 9 insígnias valem um ovo Raro, e as 18 da Regional e da Campeã dão um contrato e um desafio a mais por dia. Há molduras novas para a Elite, a Lendária, o Pesadelo e o Domínio.',
      'A Jornada não termina mais: metas de longo prazo mostram sempre o que está mais perto de você alcançar.',
      'Doze espécies, como Breloom, Makuhita e Wailmer, pediam EXP demais acima do nível 100. A curva delas foi corrigida, e ninguém perdeu nível.',
    ],
  },
  {
    version: '9.62',
    date: '2026-12-25',
    title: 'Quatro golpes ganharam cena própria',
    highlights: [
      'Fire Blast abre uma rosa de fogo em volta do alvo, Crunch morde o próprio ar, Wood Hammer derruba uma árvore inteira e Psystrike crava oito cristais ao mesmo tempo.',
      'Só a animação mudou: dano, tempo e efeitos de cada golpe continuam iguais.',
    ],
  },
  {
    version: '9.61',
    date: '2026-12-25',
    title: 'Especialidade de Normal destravada',
    highlights: [
      'A trilha de dano da Especialidade de Normal pedia golpes super-efetivos, mas o tipo Normal não é super-efetivo contra nenhum outro. Esse pedido saiu de todos os níveis.',
      'No lugar dele entram capturas, evoluções ou estágios com POKEs de Normal, e o que você já fez continua valendo.',
    ],
  },
  {
    version: '9.60',
    date: '2026-12-24',
    title: 'Os golpes mais fortes, refeitos do zero',
    highlights: [
      'Os golpes mais poderosos do jogo, como Explosion, Hyper Beam, Eruption, Thunder e Blizzard, ganharam animações novas, cada uma com a sua ideia.',
      'Agora eles se anunciam antes de sair, escurecem o campo, batem com peso e deixam marcas no chão. O dano e o tempo de cada golpe continuam iguais.',
      'Se o seu aparelho pede menos movimento, os tremores somem e os clarões ficam bem mais fracos.',
    ],
  },
  {
    version: '9.59',
    date: '2026-12-24',
    title: 'Entenda cada efeito da batalha',
    highlights: [
      'Quem fez o quê: quando um golpe muda um atributo ou causa uma condição, um sinal voa de quem usou até quem recebeu, e um símbolo nos pés mostra o que mudou.',
      'Passe a seta sobre um símbolo para ver o que ele faz, de onde veio e quanto falta. Sobre qualquer POKE do campo, veja HP total, tipo e total base. No celular, toque.',
      'Travas, marcas e escudos agora ficam parados em ícones ao lado do POKE, com uma barrinha que mostra quanto tempo falta.',
      'Queimadura, veneno, paralisia, gelo, sono e confusão ganharam desenhos novos, e o POKE com muitos efeitos continua visível.',
      'O dano que não vem de um golpe direto agora diz a causa, como Envenenado, Recuo ou Semente. Leech Seed mostra a raiz que liga os dois POKEs.',
      'Dicas, curiosidades e avisos sobre a sua conta aparecem ao abrir o jogo, ao viajar e depois de uma derrota.',
    ],
  },
  {
    version: '9.58',
    date: '2026-12-24',
    title: 'Jogo mais leve e entrada mais rápida',
    highlights: [
      'O jogo baixa bem menos coisa para abrir: os menus e as artes chegam em segundo plano, depois que você já está jogando.',
      'Ao recarregar a página no meio de uma caçada, você volta para ela com menos espera.',
      'As caçadas pedem menos do processador, e as listas grandes de POKEs, como a venda no Mercado e a Pokédex, abrem aos poucos em vez de travar.',
      'Depois de uma atualização, seu navegador baixa só o que mudou.',
    ],
  },
  {
    version: '9.57',
    date: '2026-12-24',
    title: 'Jogue agora, sem cadastro',
    highlights: [
      'Dá para jogar antes de criar a conta: na nova demo, o Professor Carvalho apresenta o jogo, da escolha do inicial à primeira caçada, à Loja e ao Hospital. No fim, crie a conta e leve o seu progresso.',
      'Conheça a Jornada do Novato: os primeiros objetivos agora vêm em capítulos, com prêmios pelo caminho.',
      'Novo Impulso de Novato: no começo, a EXP das caçadas vale 8 vezes o normal. O impulso diminui conforme o seu treinador sobe e acaba depois do Lv 30. Ele não vale no baú de farm offline.',
      'O Mercado e a Troca agora abrem quando você vence o seu primeiro Lord.',
      'Criar a conta ficou mais rápido: são só três campos, e um botão mostra a senha enquanto você digita.',
    ],
  },
  {
    version: '9.56',
    date: '2026-12-23',
    title: 'POKEs com mais espaço e o fim das lutas infinitas',
    highlights: [
      'Os POKEs agora lutam mais afastados um do outro, nas caçadas e nos duelos. Golpe de contato continua indo até o alvo e voltando.',
      'Rest, Wish, Pain Split, Ingrain e Aqua Ring entraram no limite de usos por alvo, como os outros golpes de cura.',
      'Em lutas longas, os dois lados ficam cansados: toda cura perde força até parar. Poções continuam curando normalmente.',
      'O selvagem comum que seu POKE não consegue ferir vai embora depois de um tempo, e outro aparece. Shiny nunca vai embora.',
      'Corrigido: o chefe derrotado pela própria confusão não contava, e a sala ficava vazia para sempre. O POKE também não fica mais preso no mapa indo e voltando entre dois alvos.',
    ],
  },
  {
    version: '9.55',
    date: '2026-12-23',
    title: 'Tática no ginásio e no PvP',
    highlights: [
      'A Tática chegou ao ginásio e ao PvP: ao montar a equipe, abra os golpes de um POKE e escolha entre Inteligente, Tática e Rotação. Vale no ataque e na defesa.',
      'Nas caçadas, a Tática agora sabe que clima e buffs do próprio POKE continuam valendo contra os próximos inimigos da sala. Golpes como Sunny Day, Rain Dance e Swords Dance passam a sair bem mais.',
      'Com sol ou chuva em campo, a Tática também prefere os golpes que o clima fortalece.',
    ],
  },
  {
    version: '9.54',
    date: '2026-12-23',
    title: 'Tática: buffs e debuffs na hora certa',
    highlights: [
      'A nova Tática faz o POKE usar e renovar buffs, debuffs e status sozinho, na hora em que compensa. Ligue no botão ao lado dos golpes ou em Automações.',
      'Com a Tática, o POKE aproveita a espera dos golpes de dano para usar golpes de apoio, e contra alvo quase derrotado ele só ataca.',
      'A Tática vale nas caçadas e começa desligada. Ela e a Rotação de golpes não funcionam juntas: ligar uma desliga a outra. Ginásio e PvP continuam como antes.',
    ],
  },
  {
    version: '9.53',
    date: '2026-12-23',
    title: 'Seu time de ataque também defende no PvP',
    highlights: [
      'Quem não montou uma defesa no PvP ranqueado agora defende com o time de ataque ativo. Com mais treinadores para enfrentar, mais partidas valem PDL.',
      'Como toda defesa, ela ganha ou perde só metade do PDL de um ataque. Se preferir outro time, monte uma defesa na aba Equipe PvP: ela tem prioridade.',
      'A Wiki mostra a chance de cada item: em Biomas e sub-biomas, passe a seta (ou toque) no item para ver a chance por vitória e onde ele cai mais. Os itens seguráveis também.',
      'Os ícones de Oran Berry, Sitrus Berry e Lum Berry voltaram a aparecer.',
    ],
  },
  {
    version: '9.52',
    date: '2026-12-23',
    title: 'Ginásios mais justos e uma herbalista no Hospital',
    highlights: [
      'Para destronar um líder, os 6 POKEs precisam ser do tipo do ginásio e estar no nível dele ou acima. Pela insígnia continua valendo qualquer equipe de 6.',
      'Taxas novas: a insígnia custa 5 milhões de ouro na Liga Regional, e destronar custa 10 milhões. O valor dobra a cada liga.',
      'O tempo do duelo agora conta só a luta: a abertura e a troca de POKE ficam de fora. Um relógio no placar mostra o tempo durante o duelo.',
      'Venceu o líder para destronar? Uma tela especial mostra o seu tempo, a marca que você precisava bater e quando o ginásio pode ser seu.',
      'Conheça a Melissa, a herbalista do Hospital: com uma Menta da Natureza e ouro, ela sorteia outra Natureza para o seu POKE. A Menta é muito rara e cai de qualquer POKE derrotado.',
      'Nos duelos, os treinadores falam em um balão o golpe que o POKE deve usar.',
      'POKE derrotado em duelo sai do meio da arena e fica na lateral, em coluna.',
      'Quem desvia de um golpe agora dá um salto rápido para o lado, com rastro de velocidade.',
      'O aviso de título ou visual novo no perfil leva até a seção certa, e o item liberado aparece primeiro, com o selo Novo.',
      'No Mercado, os POKEs aparecem do mais raro para o mais comum, e os seus filtros ficam salvos até você fechar o jogo.',
      'Os níveis 6 a 10 das Especialidades custam mais ouro. Quem já comprou mantém o que tem.',
    ],
  },
  {
    version: '9.51',
    date: '2026-12-23',
    title: 'Desmaiar não tira mais EXP, e o lendário derrotado fica derrotado',
    highlights: [
      'Seu POKE não perde mais EXP nem nível quando desmaia.',
      'Ao derrotar um chefe lendário, você volta sozinho para o Hospital depois de 20 segundos, ou na hora pelo botão Voltar agora.',
      'Corrigido o lendário que renascia escondido depois de derrotado e podia derrubar seu POKE. O dano que você causa nele também não se perde mais no meio da luta.',
      'Corrigido o PvP ranqueado, que abria partidas com o time adversário vazio e mostrava um erro.',
      'O ranking mostra o título de cada treinador, e o ranking de POKEs diz com todas as letras quem capturou cada um.',
      'Os itens seguráveis mostram a raridade no Mercado, na compra e na venda.',
      'A ficha do POKE e a Pokédex mostram o total de status base da espécie.',
      'As capturas no perfil do treinador usam as molduras de raridade novas.',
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
