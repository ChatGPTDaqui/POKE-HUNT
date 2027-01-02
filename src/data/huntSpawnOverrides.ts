// Onde as hunts sao montadas de verdade.
//
// DESENHO ATUAL: 12 biomas (data/biomas.ts) x 10 ESTAGIOS de 10 niveis
// (data/estagios.ts) = 120 hunts. Cada bioma tem de 1 a 4 SUB-BIOMAS
// (data/generated/subBiomas.generated.ts, derivado das pools da referencia), e a
// hunt sorteia um sub-bioma por sala.
//
// ERAM 36 (12 biomas x 3 faixas de 30 niveis) ate a PH-426. A faixa saiu
// porque 30 niveis e margem demais pra o jogador enxergar onde esta e escolher
// pra onde vai — a divisao em degraus ja existia dentro dela, invisivel, no
// `salaSystem#janelaDaSala`. Ver a regua e o peso por estagio em
// data/estagios.ts.
//
// O QUE ISTO SUBSTITUIU, E POR QUE: antes eram 69 hunts montadas por "1 tipo
// elemental = 1 bioma" x zona de 10 niveis x regiao (Johto/Kanto). O recorte
// por regiao NAO sobrevive a pools tematicas: medido nas 209 especies
// alocadas, 12 dos 33 sub-biomas ficariam com menos de 3 especies numa das
// regioes (Praia e Dojo sem NENHUMA de Johto, Floresta Nevada sem nenhuma de
// Kanto). E a escada de 9 zonas nao sobrevive ao elenco: a zona 2 fica vazia
// em 11 dos 12 biomas.
//
// ---------------------------------------------------------------------------
// A REGRA CENTRAL: UMA LINHA EVOLUTIVA, FORMAS EM JANELAS DISJUNTAS
// ---------------------------------------------------------------------------
// ATENCAO AO VOCABULARIO. "Estagio" tem DOIS sentidos por perto, sem relacao
// um com o outro: o estagio da LINHA EVOLUTIVA (Caterpie -> Metapod ->
// Butterfree, `evolutionStage.ts`) e o ESTAGIO DO BIOMA (o degrau de 10
// niveis, `estagios.ts`). Onde a ambiguidade morde, este arquivo diz FORMA pro
// primeiro e ESTAGIO so pro segundo.
//
// Jogar a linha evolutiva inteira dentro da janela da hunt produzia coisa
// absurda quando a janela tinha 30 niveis: medido, 228 pares especie x hunt em
// que a especie ja deveria ter evoluido (Caterpie, que evolui no 7, nascendo
// Lv60).
//
// Entao cada FORMA da linha entra com a sub-janela de nivel em que ela e a
// forma correta, e essas sub-janelas nao se sobrepoem:
//
//   linha Caterpie no estagio 1 (Lv 1-10):  Caterpie 1-6 | Metapod 7-9 | Butterfree 10
//   linha Pidgey   no estagio 4 (Lv 31-40): Pidgeotto 31-35 | Pidgeot 36-40
//   linha Pidgey   no estagio 7 (Lv 61-70): Pidgeot 61-70
//
// Duas consequencias que sao o ponto, nao efeito colateral:
//
//   - Nenhum nivel absurdo, em nenhum estagio.
//   - O peso de spawn continua sendo o `spawn_tier` real do Gen1/Gen2 DA
//     PROPRIA FORMA. A alternativa (auto-evoluir no spawn, como a referencia
//     faz) faria o Gyarados herdar o peso `muito_comum` do Magikarp — o dado
//     mais bem fundamentado do projeto destruido em silencio.
import { SPECIES } from './pokes'
import { ELENCO_DO_SUB_BIOMA, ELENCO_POR_ESTAGIO } from './generated/elencoPorEstagio.generated'
import { SUB_BIOMA_ESPECIES } from './generated/subBiomas.generated'
import { SPAWN_WEIGHT_BY_SPECIES } from './generated/spawnTiers.generated'
import { buildNightmareMirror, buildPesadeloProfundo, BOSS_MAPS_DATA, BOSS_ENCOUNTERS_DATA } from './nightmareMaps'
import { TRAINING_MAP, TRAINING_MAP_ID, TRAINING_ENCOUNTER } from './trainingDummy'
import {
  BIOMAS, GEOMETRIA, GRUPOS_INICIAIS, LOOT, MAX_INIMIGOS_HUNT_INICIAL,
  type BiomaDef,
} from './biomas'
import {
  ESTAGIOS_POR_BIOMA, estagioId, niveisDoEstagio, zonaMaximaDoEstagio,
} from './estagios'
import { zonaMinimaDaEspecie } from './spawnStrength'
import type { HuntMapDef, HuntEncounter } from './huntTypes'

// ---------------------------------------------------------------------------
// Hunt inicial
// ---------------------------------------------------------------------------
// Nao e um bioma: e a primeira tela do jogo, elenco curado a mao, e fica FORA
// do sistema de salas. Rattata e de Kanto e isso e deliberado — o pedido
// original nomeou os tres primeiros.
export const STARTER_HUNT_ID = 'route_46'

// O ELENCO SAIU DE 3 PRA 9, E OS 6 NOVOS VIERAM DO SUB-BIOMA `town`.
//
// A hunt inicial e a primeira tela do jogo e mostrava tres especies. O `town`
// da referencia, que e o bioma de entrada dele, tinha 17 especies no tier
// COMMON — todas forma base de primeira rota — e no nosso desenho isso caia
// num sub-bioma de Campo Aberto que o jogador so ve depois. Os seis mais
// reconheciveis como "primeira rota" mudaram de casa: `gerar-subbiomas.mjs`
// (SAI_DO_SUB_BIOMA) tira os seis do `town`, e eles entram aqui.
//
// O CRITERIO NAO FOI TEMATICO SO. Toda especie daqui tem BST <= 251, que e a
// faixa que a hunt JA tinha (rattata 253, hoothoot 262) — entao o teto de
// dificuldade nao subiu, a media desceu. Ficaram de fora spearow (262) e
// taillow (270), que sao os agressivos, e sunkern (evolui no Lv80, ficaria pra
// sempre). Nenhuma delas evolui antes do Lv7, entao todas continuam sendo o
// estagio certo em Lv1-3.
//
// A HUNT DEIXOU DE SER SO-NORMAL, e isso e consequencia aceita e nao descuido:
// caterpie e weedle sao BUG, poochyena e DARK. O invariante antigo ("todos
// NORMAL") era descricao das tres especies escolhidas, nunca uma regra de
// desenho — o que a hunt precisa garantir e nivel baixo e inimigo fraco, e isso
// esta medido acima.
//
// As seis saem do `town` de verdade (nao ficam nos dois lugares) e nenhuma some
// do jogo: as tres linhas de inseto continuam com casa em `forest` pela forma
// final (butterfree, beedrill, beautifly), e pidgey, zigzagoon e poochyena tem
// casa direta em mountain/plains/metropolis/volcano.
const STARTER_HUNT_SPECIES = [
  'sentret', 'hoothoot', 'rattata',
  'pidgey', 'caterpie', 'weedle', 'zigzagoon', 'poochyena', 'wurmple',
]

// Lv1-3, com o 3 raro. O 3 e 3% E ESSE NUMERO FOI MEDIDO, nao arredondado.
//
// O teto era Lv2. Subir pra 3 tem um risco conhecido: um POKE inicial Lv1 tem
// 12 HP, e a UNICA janela em que conta nova morre sao os primeiros 30-60
// segundos (ver a nota de MAX_INIMIGOS_HUNT_INICIAL em data/biomas.ts, decidida
// medindo exatamente isso).
//
// Bancada: scripts/harness/hunt-inicial-lv3.mjs, 200 sementes x os 3 iniciais =
// 600 vidas por configuracao, 60 segundos cada.
//
//   3 especies, Lv1-2  80/20  (era) ..... 2,50%  (15/600)
//   9 especies, Lv1-2  80/20  ........... 1,17%  ( 7/600)
//   9 especies, Lv1-3  70/22/8 .......... 4,67%  (28/600)
//   9 especies, Lv1-3  74/22/4 .......... 2,67%  (16/600)
//   9 especies, Lv1-3  76/21/3  (este) .. 2,00%  (12/600)
//
// DUAS COISAS QUE SO APARECERAM PORQUE A BANCADA DIZ QUEM MATOU:
//
// 1. O ELENCO MAIOR TORNA A HUNT MAIS SEGURA, nao menos — 2,50% -> 1,17% so de
//    trocar 3 especies por 9. O carrasco e o Rattata (atk 56, spd 72, o mais
//    forte e o mais rapido do elenco): ele era 22 de 28 mortes na configuracao
//    mais letal, e passar de 1/3 do pool pra 1/6 dilui isso. As seis especies
//    novas somadas aparecem em 4 das 28.
//
// 2. Todo o custo do Lv3 e do Rattata Lv3, que sozinho fez metade das mortes
//    (14 de 28) com 8% de peso. Foi por isso que a calibragem mexeu no peso do
//    nivel, e nao no elenco.
//
// O resultado escolhido deixa a hunt MAIS SEGURA do que ela esta no ar hoje
// (2,00% contra 2,50%) e ainda assim com Lv3 dentro. Nao ha troca aqui.
//
// A ressalva que toda bancada headless carrega vale: ela ja discordou do
// servidor real por quase 6x em taxa de morte absoluta. O que ela responde bem
// e a comparacao RELATIVA, e a comparacao relativa e favoravel.
const STARTER_LEVEL_WEIGHTS = [
  { level: 1, weight: 76 },
  { level: 2, weight: 21 },
  { level: 3, weight: 3 },
]

// ---------------------------------------------------------------------------
// Peso de spawn
// ---------------------------------------------------------------------------
// Tier real do Gen1/Gen2 (scripts/derive-spawn-tiers.js), o MESMO pra especie
// em qualquer hunt. Vem do arquivo gerado proprio, e nao raspado dos encontros
// da estrutura de hunts antiga: aquela dependencia era silenciosa — parar de
// emitir o arquivo velho nao daria erro, so zeraria todos os pesos.
// Especie sem tier cai em 10 = "incomum", o meio da escala de 5 tiers.
const DEFAULT_WEIGHT = 10

// ---------------------------------------------------------------------------
// Cadeia de evolucao
// ---------------------------------------------------------------------------
const PRE_EVOLUCAO: Record<string, string> = {}
for (const especie of Object.values(SPECIES)) {
  if (especie.evolvesTo && SPECIES[especie.evolvesTo]) PRE_EVOLUCAO[especie.evolvesTo] = especie.id
}

/**
 * O primeiro ESTAGIO (1..10) que alcanca esta zona minima.
 *
 * Como `zonaMaximaDoEstagio(e) === e - 1`, a conta e direta: zona `z` cabe a
 * partir do estagio `z + 1`. Zona acima do ultimo estagio devolve o ultimo: e
 * o topo do modo normal, nao ha mais pra onde empurrar.
 */
function estagioDaZona(zona: number): number {
  return Math.min(Math.max(zona + 1, 1), ESTAGIOS_POR_BIOMA)
}

/** O estagio que contem este nivel. Nivel acima do ultimo cai no ultimo. */
function estagioDoNivel(nivel: number): number {
  return Math.min(Math.max(Math.ceil(nivel / 10), 1), ESTAGIOS_POR_BIOMA)
}

/**
 * Pares `origem->alvo` em que o teto pelo gatilho do alvo (PH-332) de fato
 * mordeu na montagem. Vazio hoje, e um teste tranca isso — ver o comentario do
 * ramo em `nivelDeTroca`.
 */
export const TETO_DE_GATILHO_APLICADO = new Set<string>()

/**
 * A partir de que nivel `speciesId` deixa de ser o estagio correto da linha.
 *
 * Evolucao por NIVEL usa o nivel real do catalogo. As 9 evolucoes ESPECIAIS
 * (ex-troca: Kadabra->Alakazam, Onix->Steelix...) carregam
 * `evolvesAtLevel = 80`, que e a regra do JOGADOR (Nivel 80 + 20 Pedras, ver
 * data/pokes.ts) e nao faz sentido pro selvagem: usar 80 aqui trancaria
 * Alakazam, Gengar, Machamp, Steelix, Golem, Kingdra, Politoed e Scizor em
 * Lv80-90, uma fatia minuscula do jogo. Pro selvagem o gatilho e a FORCA — a
 * forma evoluida aparece a partir do primeiro ESTAGIO que a zona minima dela
 * alcanca.
 */
function nivelDeTroca(speciesId: string, desde: number): number | null {
  const especie = SPECIES[speciesId]
  const alvo = especie?.evolvesTo
  if (!alvo || !SPECIES[alvo]) return null
  if (especie.isSpecialEvolution) {
    // A forma evoluida tem que comecar pelo menos um ESTAGIO acima da origem,
    // senao a origem e espremida pra fora do jogo. Bug real, pego pelo teste
    // "toda especie selvagem tem pelo menos uma hunt": Scyther tem zona minima
    // 5 e Scizor tambem 5, entao o gatilho caia no mesmo nivel em que Scyther
    // comeca e a sub-janela dele virava vazia.
    //
    // O EMPURRAO ERA EM FAIXA E PASSOU A SER EM ESTAGIO (PH-426), e o motivo
    // que o obrigava a ser em faixa CAIU JUNTO. Em 2026-08 (PH-145) "zona + 1"
    // nao servia porque duas zonas vizinhas podiam morar na MESMA faixa de 30
    // niveis — Pichu (zona 0) e Pikachu (zona 1) caiam as duas na faixa1,
    // entao `max(1, 0+1) = 1` devolvia Lv1 e Pichu ficava com uma janela
    // vazia. Com estagio de 10 niveis, zona e estagio sao a MESMA escala
    // (`zonaMaximaDoEstagio(e) === e - 1`): zonas diferentes sao estagios
    // diferentes por construcao, e o caso que exigia a faixa deixou de existir.
    // O `+1` continua aqui porque zonas IGUAIS (Scyther/Scizor) ainda
    // precisam ser separadas.
    //
    // O que MUDA de verdade: o empurrao encurtou de 30 niveis pra 10. Scyther
    // ia de Lv31-60 e agora vai de Lv51-60 — mas Lv31-50 era vazamento da
    // faixa grossa, nao desenho: a zona minima 5 dele ja dizia "Lv51+", e a
    // faixa2 (zonaMaxima 5) o deixava entrar 20 niveis cedo demais.
    //
    // `desde` e o que faz a conta ENCADEAR numa linha de tres formas onde os
    // dois gatilhos sao especiais. Pichu -> Pikachu -> Raichu: sem ele, Pichu
    // empurra Pikachu pra um estagio e Pikachu troca no mesmo, entao a forma
    // do meio fica com janela vazia e some. O estagio da ORIGEM e o maior
    // entre "onde esta forma comeca" e "onde a especie e forte o bastante pra
    // aparecer" — a segunda metade e o caso do Scyther, que nao aparece antes
    // do estagio 6 mesmo comecando a linha no Lv1.
    const daOrigem = Math.max(estagioDoNivel(desde), estagioDaZona(zonaMinimaDaEspecie(speciesId)))
    const doAlvo = estagioDaZona(zonaMinimaDaEspecie(alvo))
    const indice = Math.max(doAlvo, daOrigem + 1)
    // Alvo forte demais pra qualquer estagio restante: a origem fica com a
    // linha inteira, e a forma evoluida so aparece por evolucao do POKE do
    // jogador.
    if (indice > ESTAGIOS_POR_BIOMA) return null
    const pisoDoEstagio = niveisDoEstagio(indice)[0]

    // TETO PELO GATILHO DO ALVO (PH-332): empurrar o alvo pro piso do estagio
    // seguinte assume que ELE tambem tem gatilho de estagio. Quando o alvo
    // evolui por NIVEL — e por nivel baixo —, o empurrao passa por cima dele e
    // a forma do meio fica sem lugar nenhum.
    //
    // O caso: `azurill -> marill -> azumarill`, que entrou com a Geracao III.
    // Azurill evolui por amizade (vira especial, `evolvesAtLevel: 80`) e Marill
    // evolui em Lv18 pelo catalogo. Sem teto, Azurill ficava com a linha toda
    // e Marill comecava acima do proprio gatilho — depois de o proprio Marill
    // ja ter evoluido. As duas guardas de `hunts.test.ts` pegaram: Marill sumia
    // do jogo, e Azumarill entrava na mesma hunt em que Azurill estava.
    //
    // Antes da Gen III isso nao acontecia: as unicas linhas com forma especial
    // no MEIO (Pichu/Pikachu/Raichu, Cleffa, Igglybuff, Togepi) tem os DOIS
    // gatilhos especiais, entao os dois usavam piso de janela e encaixavam.
    //
    // A METADE, e nao `gatilhoDoAlvo - 1`. As duas opcoes mantem toda forma
    // alcancavel e as duas passam nos testes; a diferenca e o tamanho da janela
    // da forma do MEIO. Com `-1`, Marill ficaria com um unico nivel, o que na
    // pratica e a especie nao existir — exatamente o defeito que a guarda de
    // cobertura existe pra impedir. O `max(2, ...)` garante que a ORIGEM
    // tambem sobreviva quando o gatilho do alvo e 2 ou 3.
    //
    // O TETO FICOU INERTE COM A REGUA DE 10 NIVEIS, E ISSO ESTA MEDIDO, NAO
    // SUPOSTO. Com faixa, o empurrao levava Marill pro Lv31 e o gatilho dele
    // (Lv18) ficava abaixo — o teto era o que salvava a forma do meio. Com
    // estagio, o empurrao leva pro Lv11, que ja e MENOR que 18, e a linha se
    // resolve sozinha: Azurill 1-10, Marill 11-17, Azumarill 21+. Nenhuma
    // especie do catalogo entra mais neste ramo, e uma sabotagem confirmou:
    // trocar a condicao por `false` nao reprova nenhum teste.
    //
    // ELE FICA, MAS OBSERVADO. Codigo morto que ninguem ve e armadilha: a
    // proxima especie com evolucao especial cujo alvo evolui abaixo do piso
    // empurrado re-arma o ramo em silencio. Por isso cada disparo e registrado
    // em `TETO_DE_GATILHO_APLICADO`, e um teste tranca a lista em vazio — se
    // ela deixar de estar vazia, alguem le este comentario em vez de descobrir
    // o caso num relato de jogador.
    const alvoDef = SPECIES[alvo]
    const gatilhoDoAlvo = alvoDef.isSpecialEvolution ? null : alvoDef.evolvesAtLevel
    if (gatilhoDoAlvo != null && gatilhoDoAlvo <= pisoDoEstagio) {
      TETO_DE_GATILHO_APLICADO.add(`${speciesId}->${alvo}`)
      return Math.min(pisoDoEstagio, Math.max(2, Math.ceil(gatilhoDoAlvo / 2)))
    }
    return pisoDoEstagio
  }
  // `desde + 1` NAO e defensividade: e o que impede o gatilho de ANDAR PRA TRAS
  // (PH-332).
  //
  // `desde` e o nivel em que esta forma comeca a ser a correta, e ele vem do
  // gatilho da forma ANTERIOR. Quando a anterior e uma evolucao ESPECIAL, o
  // ramo acima devolve o piso de um estagio (11, 21, 31, ...) e nao o nivel do
  // catalogo — e o gatilho de nivel da forma seguinte pode ser MENOR que isso.
  //
  // O caso que revelou: `azurill -> marill -> azumarill`. Azurill entrou no
  // elenco com a Geracao III e evolui por AMIZADE, entao vira especial e empurra
  // Marill pra `desde = 31`; Marill evolui em Lv18 pelo catalogo. Sem o teto,
  // `nivelDeTroca(marill, 31)` devolvia 18 e produzia duas coisas erradas de uma
  // vez:
  //
  //   - Marill ficava com a sub-faixa [31, 17], vazia, em TODA faixa — e
  //     desaparecia do jogo (`hunts.test.ts`: "toda especie selvagem tem pelo
  //     menos uma hunt");
  //   - `desde` regredia de 31 pra 18 e Azumarill entrava em Lv18-30 na MESMA
  //     hunt em que Azurill estava em Lv1-30 — dois estagios da mesma linha
  //     concorrendo ("estagios da mesma linha nao se sobrepoem").
  //
  // Nao afeta linha nenhuma que ja existia: numa linha toda de gatilho por
  // nivel, o nivel do catalogo de um estagio e sempre maior que o do anterior,
  // entao o `max` devolve o proprio `evolvesAtLevel`. Ele so morde quando um
  // gatilho de faixa (do ramo especial) fica acima do gatilho de nivel seguinte,
  // que antes da Gen III nao acontecia — as linhas com estagio especial no MEIO
  // (Pichu/Pikachu/Raichu) tinham os DOIS gatilhos especiais.
  const porNivel = especie.evolvesAtLevel
  return porNivel == null ? null : Math.max(porNivel, desde + 1)
}

// `raizesDe` SAIU NA PH-502. Ela derivava as raizes da lista de especies do
// sub-bioma, na hora da montagem; agora a raiz vem PRONTA na tabela de elenco,
// que e quem carrega a fatia de aparicao junto.
//
// Foi apagada e nao mantida "por garantia" de proposito: as duas fontes de raiz
// conviveriam sem o compilador reclamar, e a divergencia entre elas seria a
// fatia de uma linha indo pra outra linha — sem erro nenhum.

/**
 * A raiz da linha evolutiva desta especie — o inicio da cadeia.
 *
 * A CHAVE DA TABELA DE ELENCO E A RAIZ, e por isso o sorteio da sala precisa
 * desta funcao: dado um encontro (que e uma FORMA), ela diz de que linha veio a
 * fatia. Ver `salaSystem#pesosDaSala`.
 *
 * O MESMO GRAFO DOS DOIS LADOS, E ISSO NAO E COINCIDENCIA. O gerador
 * (`scripts/lib/linhas-evolutivas.mjs`) monta a aresta de `evolutionOptions[0]`
 * filtrado pelo elenco, que e exatamente o que `data/pokes.ts` faz ao reescrever
 * `evolvesTo` na carga — e ele ABORTA se os dois deixarem de bater. Sem esse
 * acordo, a fatia de uma linha cairia em outra linha, calada.
 */
export function raizDaLinha(speciesId: string): string {
  let atual = speciesId
  // Teto de 10: a linha mais longa do catalogo tem 3 formas, e o teto existe
  // pra um elo circular novo nao travar o motor no meio de um flush.
  for (let i = 0; i < 10 && PRE_EVOLUCAO[atual]; i++) atual = PRE_EVOLUCAO[atual]
  return atual
}

interface Trecho {
  speciesId: string
  minLevel: number
  maxLevel: number
}

/**
 * Recorta a linha que comeca em `raiz` na janela do estagio: um trecho por
 * FORMA, com a sub-janela de nivel em que aquela forma e a correta.
 *
 * Uma forma e pulada quando (a) nao esta no elenco deste sub-bioma — a
 * heranca por familia do gerador da a mesma casa pra linha toda, mas duas
 * linhas podem se juntar com casas diferentes — ou (b) a zona minima dela
 * passa da zona maxima do estagio, que e o que impede Tyranitar de aparecer
 * numa hunt de Lv31-40.
 */
function trechosDaLinha(raiz: string, estagio: number, elenco: Set<string>): Trecho[] {
  const [lo, hi] = niveisDoEstagio(estagio)
  const zonaMaxima = zonaMaximaDoEstagio(estagio)
  const trechos: Trecho[] = []
  let atual: string | null = raiz
  let desde = 1
  for (let i = 0; i < 10 && atual; i++) {
    const troca = nivelDeTroca(atual, desde)
    const ate = troca == null ? Number.POSITIVE_INFINITY : troca - 1
    const min = Math.max(lo, desde)
    const max = Math.min(hi, ate)
    if (min <= max && elenco.has(atual) && zonaEfetiva(atual, ate) <= zonaMaxima) {
      trechos.push({ speciesId: atual, minLevel: min, maxLevel: max })
    }
    if (troca == null) break
    desde = troca
    atual = SPECIES[atual].evolvesTo
  }
  return trechos
}

/**
 * A zona minima que vale PRA ESTA FORMA, dado que ela deixa de ser a forma
 * correta no nivel `ate`.
 *
 * REGRESSAO REAL QUE ISTO CONSERTA (PH-426): com a faixa de 30 niveis,
 * `metapod`, `kakuna`, `silcoon` e `cascoon` sumiram do jogo inteiro assim que
 * a janela encolheu pra 10. Os quatro sao casulo: existem em Lv7-9 e evoluem no
 * 10. A zona minima deles e 1 (Lv11+) porque `spawnStrength.PISO_POR_ESTAGIO`
 * poe todo segundo estagio de evolucao na zona 1 — e as duas regras se
 * contradizem, porque a zona so abre DEPOIS de a forma ja ter evoluido.
 *
 * A faixa escondia isso: faixa1 ia de Lv1 a Lv30 com zonaMaxima 2, entao a
 * janela [7,9] cabia dentro dela sem ninguem reparar no conflito. Com estagios
 * de 10 niveis, o estagio 1 (zonaMaxima 0) recusava o casulo por forca e o
 * estagio 2 (Lv11-20) nao o alcancava por nivel. Pego pela guarda "toda
 * especie selvagem tem pelo menos uma hunt".
 *
 * QUAL DAS DUAS REGRAS CEDE, E POR QUE E ESTA. `PISO_POR_ESTAGIO` e uma
 * heuristica de PERCEPCAO — "forma evoluida na zona de estreia le como bug
 * mesmo quando o numero permite" — e ela vale porque normalmente evolucao e
 * sinal de forca. O nivel de evolucao do catalogo nao e heuristica: e o dado.
 * Um Metapod em Lv7-9 nao le como bug, le como exatamente certo, porque
 * Caterpie evolui no 7. Entao a heuristica cede onde o dado a contradiz, e so
 * ai: a zona minima e limitada pela zona em que a forma ainda EXISTE.
 *
 * Nao afrouxa nada pra quem importa. Tyranitar nao tem evolucao seguinte, seu
 * `ate` e infinito, e a zona 7 dele fica de pe.
 */
function zonaEfetiva(speciesId: string, ate: number): number {
  const zona = zonaMinimaDaEspecie(speciesId)
  if (!Number.isFinite(ate)) return zona
  return Math.min(zona, zonaMaximaDoEstagio(estagioDoNivel(ate)))
}

// ---------------------------------------------------------------------------
// Montagem
// ---------------------------------------------------------------------------
const maps: Record<string, HuntMapDef> = {}
const encounters: Record<string, HuntEncounter> = {}

/**
 * Encontros de cada SALA: `huntId -> chave do sub-bioma -> ids de encontro`.
 *
 * O `enemyPool` da hunt e a uniao disto. A sala troca o pool ativo em tempo de
 * execucao pelo do sub-bioma sorteado (ver engine/systems/salaSystem.ts).
 */
export const POOL_POR_SALA: Record<string, Record<string, string[]>> = {}

function addEncounter(
  huntKey: string,
  trecho: Trecho,
  levelWeights?: { level: number; weight: number }[],
): string {
  const id = `${huntKey}_${trecho.speciesId}`
  if (!encounters[id]) {
    encounters[id] = {
      id,
      speciesId: trecho.speciesId,
      minLevel: trecho.minLevel,
      maxLevel: trecho.maxLevel,
      // Mesmos valores fixos de todo encontro gerado.
      aggroRadius: 175,
      wanderRadius: 60,
      weight: SPAWN_WEIGHT_BY_SPECIES[trecho.speciesId] ?? DEFAULT_WEIGHT,
      ...(levelWeights ? { levelWeights } : {}),
    }
  }
  return id
}

function montarHunt(bioma: BiomaDef, estagio: number): void {
  const id = estagioId(bioma.chave, estagio)
  const [lo, hi] = niveisDoEstagio(estagio)

  const porSala: Record<string, string[]> = {}
  // As SALAS ESPECIAIS (onda 2) ganham pool aqui tambem, em todo estagio: quem
  // decide se ela pode sair neste estagio e o sorteio (`estagioMinimo`), e um
  // pool que nao existisse faria a sala especial nascer vazia.
  for (const sub of bioma.subBiomas) {
    // QUEM MORA AQUI NESTE ESTAGIO SAI DA TABELA DE ELENCO (PH-502), e nao mais
    // da lista inteira do sub-bioma.
    //
    // A diferenca e o eixo novo: `SUB_BIOMA_ESPECIES` e a mesma lista nos dez
    // estagios, e o unico recorte por estagio era a janela de nivel. Agora o
    // ELENCO tambem muda com a profundidade, porque ele vem dos locais reais
    // dos jogos que caem naquele estagio — `cave` no estagio 2 e o Monte Lua
    // (Zubat, Geodude, Paras) e no estagio 8 e a Caverna Cerulean.
    //
    // `ELENCO_DO_SUB_BIOMA` e o filtro de FORMA, e nao a lista de linhas: ele
    // diz quais formas `trechosDaLinha` pode recortar aqui. Ver a nota dele no
    // arquivo gerado pra por que ele nao e `SUB_BIOMA_ESPECIES`.
    const doSub = new Set(ELENCO_DO_SUB_BIOMA[sub.chave] ?? [])
    const ids: string[] = []
    for (const [raiz] of ELENCO_POR_ESTAGIO[sub.chave]?.[estagio] ?? []) {
      for (const trecho of trechosDaLinha(raiz, estagio, doSub)) ids.push(addEncounter(id, trecho))
    }
    porSala[sub.chave] = ids
  }

  // SALA ESPECIAL COMPLETA (pedido do dono, 16/10/2026): todo POKE da sala
  // nasce em QUALQUER estagio, na faixa de nivel do estagio. Nao passa por
  // `trechosDaLinha` (a forma pelo nivel e a zona minima de forca), que e o que
  // fazia o Jardim Misterioso so ter Bulbasaur no estagio 1 e o Canion do Vovo
  // nunca ter Kabuto: a sala especial e uma raridade, e ela entrega o elenco
  // inteiro dela sempre que sai.
  //
  // Encontro com chave PROPRIA (`<hunt>_esp_<especie>`): o mesmo Pikachu pode
  // existir num sub-bioma comum do estagio com uma faixa recortada pela
  // evolucao, e a chave compartilhada faria um dos dois herdar a faixa do outro.
  //
  // A fatia continua saindo da tabela de elenco por LINHA; com todas as formas
  // cobrindo a faixa inteira, `pesosDaSala` reparte a fatia da linha igual
  // entre as formas dela.
  for (const sub of bioma.especiais ?? []) {
    porSala[sub.chave] = (SUB_BIOMA_ESPECIES[sub.chave] ?? [])
      .filter((sp) => SPECIES[sp])
      .map((speciesId) => addEncounter(`${id}_esp`, { speciesId, minLevel: lo, maxLevel: hi }))
  }

  // O `enemyPool` da hunt e so dos sub-biomas COMUNS. Ele e o recuo de quando
  // nao ha sala ativa, e e a base da medicao de oferta de Pedra que define o
  // preco das Especialidades (`ofertaDeStone.ts`). Somar as especiais aqui
  // espalharia Eevee e Porygon pelo recuo de toda hunt e mexeria no preco.
  const comuns = new Set(bioma.subBiomas.map((s) => s.chave))
  const enemyPool = [...new Set(Object.entries(porSala).filter(([chave]) => comuns.has(chave)).flatMap(([, ids]) => ids))]
  if (enemyPool.length === 0) {
    throw new Error(
      `Hunt "${id}" nasceria sem nenhum encontro (estágio ${estagio}, Lv ${lo}-${hi}). ` +
      'Hunt vazia não da erro em runtime: ela só nunca spawna nada e o jogador ' +
      'fica num mapa morto.'
    )
  }

  POOL_POR_SALA[id] = porSala
  const nome = `${bioma.nome} ${estagio}`
  maps[id] = {
    id,
    name: nome,
    description: `${bioma.nome} — níveis ${lo} a ${hi}. Sub-biomas: ${bioma.subBiomas.map((s) => s.nome).join(', ')}.`,
    levelRange: [lo, hi],
    unlockCost: null,
    // TODA hunt de bioma nasce no grupo aberto (PH-432). A ponte que a PH-426
    // montou aqui — cada estagio herdando o grupo da faixa que cobria aquele
    // nivel — morreu com o gate de estagio: barrar o estagio 7 inteiro atras do
    // Campeao Lance era uma segunda trava dizendo, pior, o que
    // `estagioLiberado` ja diz (o estagio N pede o N-1 daquele bioma).
    continent: GRUPOS_INICIAIS[0],
    bounds: { ...GEOMETRIA.bounds },
    playerSpawn: { ...GEOMETRIA.playerSpawn },
    bg: { ...bioma.bg },
    maxEnemies: GEOMETRIA.maxEnemies,
    respawnDelay: GEOMETRIA.respawnDelay,
    spawnPoints: GEOMETRIA.spawnPoints.map((p) => ({ ...p })),
    enemyPool,
    // Loot da hunt = uniao dos perfis dos sub-biomas dela. A sala restringe pro
    // perfil do sub-bioma sorteado; a uniao e o fallback pra quando nao ha sala
    // ativa (hunt BOSS, espelho, ou antes de o servidor responder).
    itemDrops: [...new Map(
      bioma.subBiomas.flatMap((s) => LOOT[s.loot]).map((d) => [d.itemId, d]),
    ).values()],
  }
}

// Hunt inicial primeiro: e a unica que nao vem de bioma.
{
  const pool = STARTER_HUNT_SPECIES.filter((id) => SPECIES[id])
  const lo = STARTER_LEVEL_WEIGHTS[0].level
  const hi = STARTER_LEVEL_WEIGHTS[STARTER_LEVEL_WEIGHTS.length - 1].level
  maps[STARTER_HUNT_ID] = {
    id: STARTER_HUNT_ID,
    name: 'Rota 46 (INICIAL)',
    description: 'A primeira caçada: POKEs de primeira rota, nível 1 a 3.',
    levelRange: [lo, hi],
    unlockCost: null,
    continent: GRUPOS_INICIAIS[0],
    bounds: { ...GEOMETRIA.bounds },
    playerSpawn: { ...GEOMETRIA.playerSpawn },
    // "hunt inicial e floresta padrão.jpg" — nome literal do arquivo pra essa hunt (leva 2026-08-15).
    bg: { primary: '#3f5a34', secondary: '#4a6a3d', image: 'assets/hunt-backgrounds/forest.jpg' },
    // Menos inimigos em campo que qualquer hunt de bioma: um inicial Lv1 tem
    // 12 HP e nao sobrevive a varios de uma vez. Ver o porque medido em
    // data/biomas.ts#MAX_INIMIGOS_HUNT_INICIAL.
    maxEnemies: MAX_INIMIGOS_HUNT_INICIAL,
    // PH-259, e os tres campos abaixo respondem juntos ao mesmo relato ("tem
    // pouco pokemon e o POKE anda muito ate o proximo"). Os numeros saem de
    // scripts/harness/spawn-da-hunt-inicial.mjs, 20 sementes por configuracao:
    //
    //   1 inimigo, spawn 250-550 (era) ... 0/20 mortes, 19,9 abates/5min, 51% andando
    //   4 inimigos, spawn 250-550 ....... 4/20 mortes, 21,9 abates/5min, 38% andando
    //   1 inimigo, spawn 150-350 ........ 0/20 mortes, 25,1 abates/5min, 41% andando
    //
    // O ganho vem da DISTANCIA, e nao da quantidade: sozinho, aproximar o
    // spawn rendeu +26% de abates sem nenhuma morte, enquanto quadruplicar os
    // inimigos rendeu +10% e trouxe morte de conta nova de volta.
    //
    // O campo mais cheio (o pedido literal) entra pelos DEGRAUS, e nao no
    // numero fixo: a janela em que conta nova morre sao os primeiros 30-60
    // segundos com o POKE Lv1, e ela fica com um inimigo so. Do Lv3 em diante o
    // POKE ja aguenta e o campo enche.
    spawnDistancia: [150, 350],
    maxEnemiesPorNivel: [{ nivel: 3, max: 2 }, { nivel: 5, max: 3 }],
    // Folga entre selvagens maior que a padrao (170): com dois ou tres em campo
    // numa faixa de spawn mais curta, o padrao — que e MENOR que o raio de
    // aggro de 175 — poria os dois em cima do jogador ao mesmo tempo.
    spawnEntreInimigos: 400,
    respawnDelay: GEOMETRIA.respawnDelay,
    spawnPoints: GEOMETRIA.spawnPoints.map((p) => ({ ...p })),
    enemyPool: pool.map((speciesId) =>
      addEncounter(STARTER_HUNT_ID, { speciesId, minLevel: lo, maxLevel: hi }, STARTER_LEVEL_WEIGHTS),
    ),
    itemDrops: [...LOOT.basico],
  }
}

for (const bioma of BIOMAS) {
  for (let estagio = 1; estagio <= ESTAGIOS_POR_BIOMA; estagio++) montarHunt(bioma, estagio)
}

// ---------------------------------------------------------------------------
// Teto de fatia
// ---------------------------------------------------------------------------
// Nenhuma especie passa desta fatia de uma hunt.
//
// O peso continua sendo o `spawn_tier` real do Gen1/Gen2 — o teto so apara o
// caso em que um pool pequeno encontra um tier alto. Medido antes desta regra:
// Unown ocupava 50,8% do Sagrado nas faixas II e III (nos jogos reais ele e
// 100% das Ruinas de Alph, entao o tier esta certo; o que mudou foi o pool
// ficar com 9 especies). Farmar o Sagrado seria farmar Unown.
//
// A conta sai do peso dos OUTROS, e nao de um numero absoluto: `weightedPick`
// usa `peso / soma`, entao peso fixo mudaria de significado a cada mudanca de
// pool. Com fatia alvo `t` e soma `S` no resto:  w/(S+w) = t  =>  w = t*S/(1-t).
export const TETO_DE_FATIA = 0.35
// ELE CONTINUA EM 0,35 DEPOIS DA PH-503, E A DECISAO DE NAO SUBIR FOI MEDIDA.
//
// Com a tabela de elenco da PH-502, o teto deixou de decidir a chance: ele
// mordia em 1.355 das 1.815 salas (75%) e passou a morder em 567 (31%), com a
// mediana do top-1 caindo de 35,0% pra 27,3% — ou seja, a sala TIPICA passou a
// ser decidida pelo dado.
//
// O plano era subir pra 0,40 pra reduzir ainda mais essa mordida. O sweep
// mostrou que isso PIORA o jogo, na direcao oposta:
//
//   teto   salas no teto   especies com melhor caso < 2%
//   0,35        31%                  27
//   0,40        25%                  29
//   0,45        21%                  30
//   0,50        15%                  34
//
// O teto redistribui massa do dominante pra CAUDA. Afrouxa-lo devolve a fatia
// pro dominante e sufoca justamente as especies que ja aparecem pouco — a lista
// de <2% inclui Snorlax, Heracross e Pinsir, que sao o elenco que o jogador
// quer cacar. A mediana nao se move em nenhum dos quatro valores, entao o que se
// compraria com 0,40 seria so o numero "quantas vezes o teto morde", que nao e
// o que importa: o defeito antigo era o teto ACHATAR o ranking inteiro num
// valor unico em 75% das salas, e nao a existencia de um teto.
//
// Fica em 0,35, e ele agora apara extremo real — Unown nas Ruinas de Alph (que
// nos jogos e 100% do lugar), Shuppet no Monte Pira, Rattata na Torre Broto.
// Abaixo disto o teto e aritmeticamente impossivel: com 2 especies o minimo ja
// e 50%. Com 3 o minimo e 33,3%, que cabe — entao 3 e o menor pool aparavel, e
// nao 5. O 5 anterior era herdado de quando a apara so existia no nivel da
// HUNT, onde pool de 3 ou 4 so acontecia na inicial (curada a mao). No nivel da
// SALA um pool de 4 e corriqueiro — o Leito de Praia tem 4 nas tres faixas — e
// pular esses e pular justamente os casos mais desequilibrados do jogo.
export const POOL_MINIMO_PRA_TETO = 3

/**
 * Apara os pesos ate ninguem passar de `TETO_DE_FATIA`. Muta e devolve o mapa.
 *
 * RESOLVIDO DIRETO, E NAO POR APROXIMACAO SUCESSIVA. A versao anterior reaplicava
 * a formula ate 10 vezes, e ela NAO CONVERGE nesse orcamento quando dois
 * encontros empatam no topo de um pool pequeno: cada volta recalcula o peso de
 * um assumindo que o outro ficou parado, entao os dois se perseguem. Medido no
 * pool que expos isto (Espaco do Pesadelo, sala 10 — Solrock e Lunatone
 * empatados com Claydol atras): as 10 voltas paravam em 35,05%, acima do teto,
 * e so o teste POR SALA viu — no nivel da hunt o pool e maior e a convergencia
 * cabia nas 10 voltas.
 *
 * A conta fechada: se os `k` mais pesados ficam no teto `t` e o resto soma `R`,
 * entao `total = k*w + R` e `w/total = t`, o que da `w = t*R/(1 - k*t)`. O `k`
 * certo e o menor em que o (k+1)-esimo ja nao passa do teto — e como
 * `w/total = t` por construcao, "nao passar" e simplesmente `w_(k+1) <= w`.
 *
 * `k*t >= 1` e o caso aritmeticamente impossivel (com teto 0,35, tres encontros
 * no teto dariam 105%): ai o pool e pequeno demais pro teto e fica como esta.
 *
 * Determinismo importa aqui tanto quanto a exatidao: e o mesmo peso dos dois
 * lados que faz cliente e autoridade concordarem sobre o sorteio (ver a nota de
 * divergencia de sala em systems/salaSystem.ts). Por isso o empate e desfeito
 * pela CHAVE, e nao pela ordem de insercao do mapa.
 */
export function aparaOTeto(pesos: Map<string, number>): Map<string, number> {
  if (pesos.size < POOL_MINIMO_PRA_TETO) return pesos
  const ordenado = [...pesos].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  let resto = ordenado.reduce((s, [, w]) => s + w, 0)
  if (!(resto > 0)) return pesos
  for (let k = 1; k * TETO_DE_FATIA < 1 && k < ordenado.length; k++) {
    resto -= ordenado[k - 1][1]
    const noTeto = (TETO_DE_FATIA * resto) / (1 - k * TETO_DE_FATIA)
    if (ordenado[k][1] > noTeto + 1e-12) continue
    // `k` fechado: os k primeiros passavam do teto, o (k+1)-esimo nao passa mais.
    if (ordenado[k - 1][1] <= noTeto + 1e-12) break // ninguem precisava de apara
    for (let i = 0; i < k; i++) pesos.set(ordenado[i][0], noTeto)
    break
  }
  return pesos
}

// ESTA APARA E A DO FALLBACK, E ELA NAO E A QUE O JOGADOR VE NUMA HUNT DE BIOMA.
//
// `map.enemyPool` e a UNIAO dos pools de sala, e o sorteio real acontece sobre o
// pool da SALA ativa, recortado pela janela de nivel dela
// (`salaSystem#contextoDeSpawn`). Entao aparar aqui nao limita o que nasce:
// medido com o teto ja no lugar, 9 das 99 salas passavam de 35%, com Leito de
// Praia III e Laboratorio II em 50% — uma especie em cada duas. O teste que
// devia pegar isso media a HUNT, nao a sala, e passava verde.
//
// A apara por sala vive em `salaSystem#contextoDeSpawn`. Esta continua aqui
// porque o `enemyPool` da hunt E o pool de sorteio quando nao ha sala: hunt
// inicial, hunts BOSS, Campeao Lance, e a janela entre entrar na hunt e o
// servidor dizer qual e a sala.
for (const map of Object.values(maps)) {
  aparaOTeto(new Map(map.enemyPool.map((id) => [id, encounters[id].weight])))
    .forEach((peso, id) => { encounters[id].weight = peso })
}

// Espelho do Modo Pesadelo tirado do resultado ACIMA, nao do dado gerado cru.
// `POOL_POR_SALA` entra junto: sem ele o espelho nascia sem sistema de salas e o
// Modo Pesadelo era a unica familia de hunt de bioma rodando como arena unica
// (ver a nota em nightmareMaps.ts#buildNightmareMirror).
const nightmare = buildNightmareMirror(maps, encounters, POOL_POR_SALA)
const profundo = buildPesadeloProfundo(nightmare)
for (const [id, salas] of Object.entries({ ...nightmare.porSala, ...profundo.porSala })) POOL_POR_SALA[id] = salas

// Treinamento entra DEPOIS do espelho do Modo Pesadelo de proposito: e um
// fixture de teste, nao teria sentido nenhum um "nightmare_treinamento" a
// +100 niveis — mesmo motivo que BOSS_MAPS_DATA/o Lance ficam de fora do
// mirror.
export const MAPS: Record<string, HuntMapDef> = {
  ...maps, ...nightmare.maps, ...profundo.maps, ...BOSS_MAPS_DATA, [TRAINING_MAP_ID]: TRAINING_MAP,
}
export const ENCOUNTERS: Record<string, HuntEncounter> = {
  ...encounters, ...nightmare.encounters, ...profundo.encounters, ...BOSS_ENCOUNTERS_DATA, [TRAINING_ENCOUNTER.id]: TRAINING_ENCOUNTER,
}
