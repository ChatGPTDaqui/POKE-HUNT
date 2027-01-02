// O que cada habilidade faz, EM PORTUGUES, e se ela de fato funciona aqui.
//
// Tres arquivos, tres papeis, pra nao virar um so de 2.000 linhas:
//   traits.ts        ATRIBUICAO — quem tem qual habilidade (dado gerado)
//   traitEffects.ts  MECANICA   — as tabelas e funcoes puras que o motor le
//   traitInfo.ts     TEXTO      — este, o que o JOGADOR le, e o status de cada uma
//
// POR QUE O TEXTO NAO VEM DO DADO GERADO: o catalogo traz o `short_effect` da
// PokeAPI, em ingles e escrito pra desenvolvedor ("Strengthens moves of 60 base
// power or less to 1.5x their power"). O jogo e em portugues, e uma tabela de
// habilidade que o jogador le precisa dizer o que acontece NESTE jogo — onde
// nao existe troca de POKE, item equipado nem ordem de turno. Traduzir na tela,
// em runtime, alem de impossivel, esconderia justamente as habilidades cuja
// descricao real nao se aplica aqui.
//
// A LISTA DE STATUS E ESCRITA A MAO, DE PROPOSITO. Derivar "esta implementada?"
// procurando a chave no codigo do motor daria falso positivo na primeira vez
// que uma habilidade fosse CITADA sem ser implementada (aconteceu: `imposter`
// aparece em TRACE_NAO_COPIA e uma varredura por texto a marcaria como pronta).
// O teste `traitInfo.test.ts` guarda o outro lado: toda chave daqui existe no
// catalogo, e o catalogo inteiro esta coberto.
import { TRAITS } from './traits'

/**
 * Por que uma habilidade NAO tem efeito neste jogo.
 *
 * Cada entrada e um motivo ESTRUTURAL — algo que o motor nao tem —, nunca
 * "ainda nao deu tempo". Quando um desses buracos for fechado (troca de POKE em
 * batalha, item equipado, ordem de turno), a habilidade correspondente vira
 * trabalho imediato. A lista completa, com o que cada uma exigiria, esta em
 * `docs/14-habilidades.md`.
 */
export const MOTIVO_SEM_EFEITO: Record<string, string> = {
  // LEVA DE 12/2026: as 37 habilidades que moravam aqui ganharam regra deste
  // jogo (ver docs/14-habilidades.md). A tabela fica, vazia, pro proximo
  // buraco estrutural: o teste da Wiki e a ficha do POKE continuam lendo dela.
}

/**
 * O que a habilidade faz, na descricao que o jogador le.
 *
 * Escrita a partir do `short_effect` da PokeAPI (o contrato mecanico, ver
 * generated/types.ts#TraitCatalogEntry) e ajustada ao vocabulario deste jogo —
 * "estagio" e nao "stage", "Atk Fis" e nao "Attack", e sem citar mecanica que
 * este motor nao tem. Habilidade sem efeito aqui e descrita PELA REGRA REAL, e
 * o motivo de ela nao valer vem de `MOTIVO_SEM_EFEITO` acima.
 */
// FORA DA TABELA, com motivo: `pure_power` e implementada no motor
// (multiplicadorDeAtaquePorTrait) mas NENHUMA especie deste elenco a tem, entao
// ela nao esta no catalogo gerado. Texto pra habilidade que o jogador nunca vai
// ver e o mesmo defeito que o teste desta tabela existe pra pegar.
export const DESCRICAO_DA_TRAIT: Record<string, string> = {
  adaptability: 'O bônus de tipo (STAB) sobe de 1,5x para 2x.',
  aftermath: 'Ao ser derrubado por um golpe de contato, causa 1/4 do HP máximo em quem atacou.',
  analytic: 'Golpes 30% mais fortes quando o portador é mais lento que o alvo.',
  anger_point: 'Ao receber um crítico, o Ataque Físico vai ao máximo.',
  anticipation: 'Ao entrar em campo, se prepara: o primeiro golpe super efetivo do oponente causa metade.',
  arena_trap: 'Em campo ou na reserva: o inimigo não escapa, +25% de chance de captura.',
  battle_armor: 'Não recebe golpe crítico.',
  big_pecks: 'A Defesa nunca é rebaixada pelo oponente.',
  blaze: 'Com 1/3 ou menos do HP, os golpes de FOGO causam 50% a mais.',
  chlorophyll: 'Velocidade DOBRADA sob sol forte.',
  clear_body: 'Nenhum atributo é rebaixado pelo oponente.',
  cloud_nine: 'Anula todos os efeitos do clima, dos dois lados.',
  competitive: 'Cada atributo rebaixado pelo oponente dá +2 estágios de Atk Esp.',
  compound_eyes: 'Precisão dos próprios golpes 30% maior.',
  contrary: 'Toda mudança de atributo no portador é INVERTIDA.',
  cursed_body: '30% de chance de trancar o golpe que acertou o portador.',
  cute_charm: '30% de chance de deixar confuso quem encosta.',
  damp: 'Ninguém em campo consegue usar Explosão ou Autodestruição.',
  defiant: 'Cada atributo rebaixado pelo oponente dá +2 estágios de Atk Fis.',
  download: 'Ao entrar em campo, sobe o ataque correspondente a defesa mais fraca do oponente.',
  drizzle: 'Faz chover assim que entra em campo.',
  drought: 'Traz sol forte assim que entra em campo.',
  dry_skin: 'Absorve golpes de ÁGUA e cura 1/4 do HP. Toma 25% a mais de FOGO. Cura na chuva, sofre no sol.',
  early_bird: 'Acorda em metade do tempo.',
  effect_spore: '30% de envenenar, paralisar ou fazer dormir quem encosta.',
  filter: 'Reduz em 25% o dano de golpes super efetivos.',
  flame_body: '30% de queimar quem encosta.',
  flash_fire: 'Imune a FOGO. Depois de absorver um, os próprios golpes de FOGO causam 50% a mais.',
  forewarn: 'Ao entrar em campo, prevê o ataque: o primeiro golpe do oponente causa 25% menos.',
  friend_guard: 'Da reserva da equipe, na caçada: o POKE em campo recebe 25% menos dano.',
  frisk: 'Em campo ou na reserva: enxerga o que o inimigo carrega, e as chances de item da sala sobem 25%.',
  gluttony: 'Come a Berry com 75% do HP, em vez de 50%.',
  guts: 'Com um status alterado ativo, o Atk Fis sobe 50%. Ignora o corte de dano da queimadura.',
  harvest: 'A cada turno, 50% de chance de a Berry comida voltar (100% no sol).',
  healer: 'Da reserva da equipe, na caçada: 30% de chance por turno de curar o status do POKE em campo.',
  honey_gather: 'Em campo ou na reserva: a cada inimigo derrotado, 10% de chance de achar uma Poção.',
  huge_power: 'Ataque Físico DOBRADO.',
  hustle: 'Atk Fis 50% maior, com 20% menos de precisão nos golpes físicos.',
  hydration: 'Cura qualquer status alterado a cada turno enquanto chove.',
  hyper_cutter: 'O Ataque Físico nunca é rebaixado pelo oponente.',
  ice_body: 'Cura 1/16 do HP por turno no granizo E na neve, e não sofre dano de clima.',
  illuminate: 'Em campo ou na reserva: atrai selvagens, que reaparecem 20% mais rápido.',
  immunity: 'Não pode ser envenenado.',
  imposter: 'Entra em campo já transformado no oponente: copia golpes, atributos (menos HP), tipos, estágios e habilidade até o fim da luta.',
  infiltrator: 'Ignora Reflect, Light Screen, Safeguard e Mist do alvo.',
  inner_focus: 'Nunca perde o turno por flinch.',
  insomnia: 'Não pode dormir.',
  intimidate: 'Ao entrar em campo, baixa 1 estágio do Ataque Físico do oponente.',
  iron_fist: 'Golpes de soco 20% mais fortes.',
  justified: 'Ao levar um golpe SOMBRIO, ganha +1 de Atk Fis.',
  keen_eye: 'A precisão nunca é rebaixada, e ignora a Evasão do alvo.',
  leaf_guard: 'Imune a status alterado enquanto houver sol forte.',
  levitate: 'Imune a golpes de TERRA.',
  light_metal: 'Peso reduzido a metade.',
  lightning_rod: 'Absorve golpes ELÉTRICOS e ganha +1 de Atk Esp.',
  limber: 'Não pode ser paralisado.',
  liquid_ooze: 'Quem drena HP do portador toma o dano em vez de curar.',
  magic_bounce: 'Golpes sem dano voltam para quem os usou.',
  magic_guard: 'Só sofre dano DIRETO de golpe — nada de veneno, queimadura, clima ou recuo.',
  magma_armor: 'Não pode ser congelado.',
  magnet_pull: 'Em campo ou na reserva: POKE de AÇO não escapa, +50% de chance de capturá-lo.',
  marvel_scale: 'Com um status alterado ativo, a Defesa sobe 50%.',
  mold_breaker: 'Ignora a habilidade defensiva do alvo.',
  moody: 'A cada turno, +2 estágios num atributo sorteado e -1 em outro.',
  moxie: 'Cada POKE derrubado dá +1 de Atk Fis.',
  multiscale: 'Com o HP CHEIO, o dano recebido cai pela metade.',
  natural_cure: 'Cura o próprio status a cada inimigo derrotado.',
  neutralizing_gas: 'Nenhuma habilidade em campo funciona enquanto o portador estiver lá.',
  no_guard: 'Todo golpe acerta — os do portador E os contra ele.',
  oblivious: 'Imune a Provocação (Taunt) e a atração.',
  overcoat: 'Não sofre dano de clima.',
  overgrow: 'Com 1/3 ou menos do HP, os golpes de PLANTA causam 50% a mais.',
  own_tempo: 'Não pode ficar confuso.',
  pickpocket: 'Em campo ou na reserva: a cada inimigo derrotado, 15% de chance de levar uma cópia do item que caiu.',
  pickup: 'Em campo ou na reserva: a cada inimigo derrotado, 10% de chance de achar um item extra da sala.',
  plus: 'Na caçada, Atk Esp 50% maior com Plus ou Minus em outro POKE vivo da equipe.',
  poison_point: '30% de envenenar quem encosta.',
  poison_touch: '30% de envenenar o alvo em golpe de contato.',
  prankster: 'Golpes de status recarregam 30% mais rápido.',
  pressure: 'Os golpes de quem enfrenta o portador recarregam 20% mais devagar.',
  quick_feet: 'Com um status alterado ativo, a Velocidade sobe 50% e o corte da paralisia é ignorado.',
  rain_dish: 'Cura 1/16 do HP por turno enquanto chove.',
  rattled: 'Ao levar golpe SOMBRIO, FANTASMA ou INSETO, ganha +1 de Velocidade.',
  reckless: 'Golpes de recuo 20% mais fortes.',
  regenerator: 'Recupera 1/8 do HP máximo a cada inimigo derrotado.',
  rivalry: 'Golpes 25% mais fortes contra quem compartilha um tipo com o portador.',
  rock_head: 'Não sofre o recuo dos próprios golpes.',
  run_away: 'Nunca fica preso por golpes como Wrap, Bind e Fire Spin.',
  sand_force: 'Na tempestade de areia, golpes de PEDRA, TERRA e AÇO ficam 30% mais fortes. Não sofre dano da areia.',
  sand_rush: 'Velocidade DOBRADA na tempestade de areia, e não sofre dano dela.',
  sand_stream: 'Levanta uma tempestade de areia assim que entra em campo.',
  sand_veil: 'Evasão 25% maior na tempestade de areia, e não sofre dano dela.',
  sap_sipper: 'Absorve golpes de PLANTA e ganha +1 de Atk Fis.',
  scrappy: 'Golpes NORMAIS e de LUTA acertam POKE FANTASMA.',
  serene_grace: 'Dobra a chance dos efeitos secundários dos próprios golpes.',
  shadow_tag: 'Em campo ou na reserva: o inimigo não escapa, +25% de chance de captura.',
  shed_skin: '33% de chance de curar o status alterado a cada turno.',
  sheer_force: 'Golpes com efeito secundário ficam 30% mais fortes, mas perdem o efeito.',
  shell_armor: 'Não recebe golpe crítico.',
  shield_dust: 'Imune aos efeitos secundários dos golpes recebidos.',
  skill_link: 'Golpes de 2 a 5 acertos saem sempre no máximo.',
  sniper: 'Os críticos do portador causam 50% a mais do que um crítico normal.',
  snow_cloak: 'Evasão 25% maior no granizo E na neve, e não sofre dano de clima.',
  solar_power: 'Sob sol forte, Atk Esp 50% maior ao custo de 1/8 do HP por turno.',
  soundproof: 'Imune a golpes de som.',
  speed_boost: '+1 estágio de Velocidade a cada turno.',
  static: '30% de paralisar quem encosta.',
  steadfast: 'Cada flinch sofrido dá +1 de Velocidade.',
  stench: '10% de causar flinch com qualquer golpe.',
  sticky_hold: 'O item não pode ser trocado por Trick nem Switcheroo.',
  sturdy: 'Com o HP cheio, sobrevive com 1 HP a um golpe que derrotaria.',
  suction_cups: 'Grudado no chão: não é empurrado por Roar nem Whirlwind.',
  super_luck: '+1 estágio na chance de crítico.',
  swarm: 'Com 1/3 ou menos do HP, os golpes de INSETO causam 50% a mais.',
  swift_swim: 'Velocidade DOBRADA na chuva.',
  synchronize: 'Devolve veneno, paralisia e queimadura para quem os aplicou.',
  tangled_feet: 'Evasão DOBRADA enquanto estiver confuso.',
  technician: 'Golpes de até 60 de poder ficam 50% mais fortes.',
  telepathy: 'Em campo ou na reserva: o POKE do jogador recebe 25% menos dano de golpes em área. Em duelo, só em campo.',
  thick_fat: 'Metade do dano de golpes de FOGO e GELO.',
  tinted_lens: 'Golpes pouco efetivos causam o DOBRO.',
  torrent: 'Com 1/3 ou menos do HP, os golpes de ÁGUA causam 50% a mais.',
  trace: 'Ao entrar em campo, copia a habilidade do oponente até o fim da batalha.',
  unaware: 'Ignora os estágios de atributo do oponente.',
  unburden: 'Depois de comer a Berry, a Velocidade dobra até o fim da luta.',
  unnerve: 'Ao entrar em campo, impede o oponente de comer Berry nesta luta.',
  vital_spirit: 'Não pode dormir.',
  volt_absorb: 'Absorve golpes ELÉTRICOS e cura 1/4 do HP.',
  water_absorb: 'Absorve golpes de ÁGUA e cura 1/4 do HP.',
  water_veil: 'Não pode ser queimado.',
  weak_armor: 'Ao levar golpe físico: +2 de Velocidade e -1 de Defesa.',
  wonder_skin: 'Golpes sem dano contra o portador caem para 50% de precisão.',
  // --- As 19 habilidades que entraram com a Geracao III (PH-332) --------
  // Texto do que acontece NESTE jogo. Onde a habilidade nao tem efeito aqui,
  // `MOTIVO_SEM_EFEITO` diz por que — e a ficha do POKE mostra os dois.
  air_lock: 'Anula todos os efeitos do clima, dos dois lados.',
  color_change: 'Muda pro tipo do golpe que acabou de acertá-lo.',
  forecast: 'Muda de tipo conforme o clima da área.',
  heavy_metal: 'Dobra o próprio peso.',
  minus: 'Na caçada, Atk Esp 50% maior com Plus ou Minus em outro POKE vivo da equipe.',
  normalize: 'Todo golpe do portador vira tipo Normal e fica 20% mais forte.',
  poison_heal: 'Envenenado, CURA 1/8 do HP máximo por turno em vez de perder.',
  protean: 'Muda pro tipo do golpe que vai usar: todo golpe ganha o bônus de tipo.',
  pure_power: 'DOBRA o Ataque Físico.',
  rough_skin: 'Machuca quem encosta: 1/8 do HP máximo do atacante.',
  simple: 'Toda mudança de atributo no portador conta em DOBRO.',
  solid_rock: 'Golpe super efetivo causa 25% menos dano.',
  stall: 'Todos os golpes recarregam 25% mais devagar.',
  storm_drain: 'Imune a ÁGUA: em vez de dano, sobe um estágio de Atk Esp.',
  toxic_boost: 'Envenenado, o Ataque Físico sobe 50%.',
  truant: 'Age em turnos ALTERNADOS — descansa um turno a cada golpe.',
  white_smoke: 'Nenhum atributo é rebaixado pelo oponente.',
  wind_rider: 'Imune a golpe de vento, e ganha um estágio de Ataque ao levar um.',
  wonder_guard: 'SÓ golpe super efetivo machuca. Qualquer outro não tira HP.',
}

/** A habilidade tem efeito mecanico neste jogo? */
export function traitEstaAtiva(id: string | null | undefined): boolean {
  return Boolean(id) && !(id! in MOTIVO_SEM_EFEITO)
}

/**
 * A frase que a ficha do POKE e a Wiki mostram. Cai no nome da habilidade
 * quando nao ha descricao — nunca em string vazia, que na tela leria como
 * "esta habilidade nao faz nada".
 */
export function descricaoDaTrait(id: string | null | undefined): string {
  if (!id) return ''
  return DESCRICAO_DA_TRAIT[id] ?? TRAITS[id]?.nome ?? id
}

/** Por que ela nao vale aqui. `null` quando vale. */
export function motivoSemEfeito(id: string | null | undefined): string | null {
  if (!id) return null
  return MOTIVO_SEM_EFEITO[id] ?? null
}
