// Tipos da arvore de estado EFEMERA de combate (o "world" de main.js) —
// separada de gameStateStore.ts (persistente). Porta js/entities/Entity.js
// (+Player.js/Enemy.js) e js/entities/Effect.js pra dado plano tipado.
//
// Desvio deliberado do original (nao e so traducao de sintaxe, ver plano
// Fase 3->4): no jogo vanilla, `entity.target`/`effect.owner`/
// `pendingHit.attacker`/`pendingHit.target` guardavam REFERENCIA DIRETA a
// outro objeto Entity mutavel. Com o motor rodando dentro de uma store
// Zustand+immer (cada update produz um novo objeto imutavel), guardar uma
// referencia direta arrisca apontar pra uma versao "velha" do objeto depois
// do proximo update. Toda referencia a outra entidade vira **id** (string) +
// lookup no momento do uso (`world.enemies.find(e => e.id === targetId)`) —
// mesma logica, forma diferente de apontar. Ability em pendingHit continua
// referencia direta porque `AbilityDataEntry` e dado estatico (nunca muda
// depois de carregado), sem risco de staleness.
import type { Partitura } from './partitura'
import type { PokeInstance, StatBlock } from '@/data/pokes'
import type { RarityKey } from '@/data/rarity'
import type { NatureKey } from '@/data/natures'
import type { MapDef } from '@/data/maps'
import type { ElementType } from '@/data/generated/types'
import type { EspecialidadeNiveis } from '@/data/especialidades'
import type { EfeitosDeProfissao } from '@/data/profissoes'
import type { Ability } from '@/data/abilities'
import type { ResolvedBattleAnim } from '@/data/battleSprites'
import type { AnimName } from '@/data/battleSpriteAnims'
import type { AberturaDoDuelo } from './systems/aberturaDoDuelo'
import type { StatusAtivo, EstagiosDeStat, EstagiosFonte, StatDeEstagio } from '@/data/statusEffects'
import type { Rng } from '@/core/rng'

export type EntityState = 'idle' | 'wander' | 'chase' | 'engaged' | 'dead'
// Qualquer pose do acervo: a do golpe sai de engine/poseDoGolpe.ts (18/10/2026).
// Sem pose propria, Attack no duelo e Shoot/Charge no livre.
export type AttackAnimKind = AnimName

// Escudos ("Screens"): Reflect/Light Screen/Safeguard/Mist/Lucky Chant/Wide
// Guard. Cada valor e segundos restantes (mesmo padrao de `imunidadeDeStatus`
// abaixo) — ausente ou 0 = inativo. Volateis pelo mesmo motivo de
// `estagios`/`statusVolatil`: nos jogos zeram quando o POKE sai de campo, e a
// entidade e o que e recriado a cada troca de cena.
export interface Escudos {
  reflect?: number
  lightScreen?: number
  safeguard?: number
  mist?: number
  luckyChant?: number
  wideGuard?: number
}

export interface Point {
  x: number
  y: number
}

export interface DamageRecord {
  amount: number
  age: number
}

export interface EffectLaneClaim {
  id: string
  lane: number
  size: number
}

// Campos compartilhados por Player e Enemy (era a classe base Entity).
export interface BaseEntity {
  id: string
  poke: PokeInstance
  x: number
  y: number
  facing: Point
  radius: number
  state: EntityState
  cooldowns: Record<string, number>
  /** Usos de cada golpe de cura contra o alvo atual (engine/ppDeCura.ts). */
  usosDeCura?: Record<string, number>
  /** O alvo contra o qual `usosDeCura` foi contado; trocar de alvo zera. */
  alvoDaCura?: string | null
  /** Segundos de luta contra o mesmo POKE; enfraquece a cura (engine/cansacoDaLuta.ts). */
  tempoDeLuta?: number
  globalCooldown: number
  targetId: string | null // era `target` (referencia direta), ver nota do topo
  deathHandled: boolean
  flashTimer: number
  // Lido por Counter (fisico) / Mirror Coat (especial) pra refletir 2x o
  // ultimo dano daquela categoria — ver CombatSystem.js#counterDamage.
  lastDamageTaken: { physical: DamageRecord; special: DamageRecord }
  battleAnim: ResolvedBattleAnim | null
  animFrame: number
  animElapsed: number
  attackAnim: AttackAnimKind | null
  attackAnimTimer: number
  /**
   * Segundos que o POKE ainda fica PARADO depois que o proprio golpe pousou
   * (`TRAVA_DEPOIS_DO_GOLPE`, combatSystem.ts), pro golpe nao ficar pra tras.
   * Armada fora do modo silent: o servidor re-simula o movimento e tem que
   * travar igual ao cliente. Ausente = 0.
   */
  travaDoGolpe?: number
  /**
   * Golpe de dois turnos em curso (data/golpesDeDoisTurnos.ts). `uid` amarra ao
   * POKE que comecou: a entidade do jogador e a mesma depois de uma troca.
   */
  preparando?: {
    abilityId: string
    uid: string
    turnos: number
    /** Dano levado desde o comeco (Bide devolve, Focus Punch cancela). */
    dano: number
    idade: number
    /** Sky Drop: quem foi levado junto. So o desenho usa. */
    alvoId?: string
  }
  /** Duelo: perde a proxima vez (recarga, ou levado pelo Sky Drop). */
  perdeVez?: { motivo: 'recarga' | 'erguido'; uid: string }
  /** Dano guardado pelo Bide, lido quando ele solta. */
  danoDoBide?: number
  effectLanes: EffectLaneClaim[]
  pathWaypoints: Point[] | null
  pathIndex: number
  pathRecalcTimer: number
  pathTargetX: number | null
  pathTargetY: number | null
  /**
   * Segundos seguidos em que `slideToward` nao conseguiu mover nada (os 3
   * jeitos — diagonal, so X, so Y — cairam em celula bloqueada). Bug real
   * achado testando body-block com geometria irregular (o abismo):
   * `hasLineOfSight` amostra a cada meia celula e pode pular uma parede
   * fina entre duas amostras, entao "linha limpa" as vezes mente pro
   * slide, que fica preso pra sempre num canto concavo sem tentar de
   * novo — o mesmo (tx,ty) recalculado da EXATAMENTE o mesmo resultado.
   * Ver movementSystem.ts#moveToward.
   */
  pathStuckSeconds: number

  // --- Marcadores visuais de cura -------------------------------------------
  // Segundos que ainda faltam pra faisca de cura terminar de tocar sobre o
  // corpo. Sao TIMERS NA ENTIDADE, e nao `WorldEffect` como o resto do VFX,
  // por um motivo concreto: cura acontece em nove lugares diferentes
  // (poção, dreno, Wish, Ingrain, Water Absorb, Poison Heal, ...) e a
  // maioria deles so tem a entidade em maos, nao o `world` — enfileirar um
  // efeito exigiria passar `world.effects`/`world.counters` por toda essa
  // cadeia. Marcados aqui, `heal()`/`curarStatus()` cobrem TODA fonte de uma
  // vez, que e exatamente o pedido ("curado por qualquer fonte").
  // Descontados em animationSystem#tickAttackAnimTimers. Ausente = nao esta
  // tocando.
  vfxCuraHp?: number
  vfxCuraStatus?: number
  /**
   * PH-542: segundos que faltam pra pose `Hurt` (flinch de levar dano)
   * terminar. So o COMBATE DUELO (`mapDef.encarada`: Lance, lendarios, arena
   * PvP) arma isto, e so quando um unico acerto tira 20%+ do HP maximo —
   * o combate livre nunca mostra a pose. Mesma regra dos timers de cura:
   * descontado em animationSystem#tickAttackAnimTimers (silent inclusive),
   * pra servidor e cliente carregarem o mesmo estado. Ausente = nao toca.
   */
  hurtAnimTimer?: number
  /**
   * Flinch que chegou durante a PROPRIA pose de golpe: espera ela acabar e vira
   * `hurtAnimTimer` (animationSystem#tickAttackAnimTimers). Uma animacao nao
   * corta a outra (coreografia de batalha, 23/11/2026).
   */
  hurtNaFila?: number
  /**
   * O golpe que este POKE esta dando, como frase (engine/partitura.ts). Vive ate
   * o fim da frase, alem da trava do corpo. Quase so desenho: a unica regra que
   * le daqui e a duracao do flinch de quem levou, igual nos dois lados.
   */
  frase?: FraseEmCena
  /** Quantas frases ja deu: a `frase` some ao acabar, o numero da proxima nao pode repetir. */
  frasesDadas?: number
  /**
   * Levou um golpe no meio do PROPRIO golpe: o HP e o numero caem na hora, o
   * corpo so reage quando o golpe dele termina (pedido do dono, 22/12/2026).
   */
  reacaoNaFila?: Pick<ImpactoVisual, 'grau' | 'angulo' | 'frase'>
  /**
   * So desenho: tremor, recuo e hitstop do ultimo acerto recebido. Armado fora
   * do modo silent (combatSystem#resolveHit) e lido so por render/sprites.ts e
   * por `updateAnimations` (que congela o quadro no hitstop).
   */
  impactoVisual?: ImpactoVisual
  /**
   * So desenho: o golpe que mirava este POKE errou e ele esquiva pro lado no
   * instante em que seria atingido (combatSystem#golpeErrouNaCena). `espera`
   * = segundos ate o impacto; `angulo` = direcao do golpe; `lado` = +1/-1.
   */
  esquivaVisual?: { espera: number; idade: number; angulo: number; lado: number }

  /**
   * PH-397: este POKE esta girando na encarada do duelo NESTE tick.
   *
   * Efemera e reescrita todo tick por `aplicarEncarada` — nao ha estado a
   * preservar aqui, o estado do par vive em `WorldState.encarada`.
   *
   * Existe porque `desiredAnimName` precisa saber que o corpo esta andando pra
   * escolher 'Walk' em vez de 'Idle', e a informacao NAO pode vir de
   * `entity.state`: `updateCombat` filtra os inimigos por `state === 'engaged'`,
   * entao trocar o estado pra 'chase' so pra ganhar a animacao pararia o
   * combate.
   */
  encarando?: boolean
  /**
   * PH-552: pose forcada pela abertura do duelo (`Pose` na ameaca, `Swing` na
   * habilidade de entrada). Vence tudo em `desiredAnimName` menos o desmaio.
   * So `systems/aberturaDoDuelo.ts` escreve e apaga; ausente = sem pose forcada.
   */
  animOverride?: AnimName
  /**
   * PH-552: ainda dentro da bola — a etapa `bola` da abertura esta correndo.
   * O motor ja tem a entidade (posicao, HP), o cliente nao a desenha ate a
   * etapa acabar. Ausente = em campo.
   */
  nascendo?: boolean

  // --- Status ---------------------------------------------------------------
  // O status NAO-VOLATIL (veneno, queimadura, paralisia, sono, congelamento)
  // mora no `poke`, nao aqui: ele sobrevive a hunt e vai pro banco, como nos
  // jogos, onde so o Centro Pokemon ou um item tira.
  //
  // A CONFUSAO mora aqui porque e VOLATIL: nos jogos ela some quando o POKE
  // sai de campo ou a batalha acaba. Como este combate nao acaba, o analogo e
  // a entidade — que e recriada a cada troca de cena.
  statusVolatil: StatusAtivo | null
  // Estagios de atributo (-6 a +6). Volateis pelo mesmo motivo da confusao:
  // nos jogos zeram quando o POKE sai de campo, e a entidade e o que e
  // recriado a cada troca de cena. Ausente = estagio 0 (multiplicador 1).
  estagios: EstagiosDeStat
  // DE ONDE veio cada estagio (PH-121) — golpe, e de quem. Puramente cosmetico:
  // nenhuma regra de combate le, `multiplicadorDeStat` continua olhando so
  // `estagios`. Opcional porque a informacao nao existe pra estagio aplicado
  // antes desta versao, e porque nao ha o que preencher no momento em que a
  // entidade nasce. Volatil junto com `estagios` (limparEstadoVolatil).
  estagiosFonte?: EstagiosFonte
  // Foresight/Miracle Eye: remove UMA imunidade de tipo especifica deste alvo
  // (Fantasma vs Normal/Lutador, ou Sombrio vs Psiquico) e ignora o estagio de
  // evasao dele, pelo resto da luta — sem timer, so `limparEstadoVolatil` tira.
  // Ausente = nenhuma das duas foi usada nele ainda.
  revelado?: 'ghost' | 'dark'
  // Contador PARALELO de estagio de critico (Focus Energy). NAO reaproveita
  // `estagios`/StatChange porque aqueles sao presos aos 5 stats do catalogo
  // gerado (+ accuracy/evasion, ja mesclado) — critico nao e um desses stats.
  // Sem timer proprio: persiste ate fim de luta, igual `estagios`. Ausente =
  // 0 estagios extra. Volatil pelo mesmo motivo de `estagios`: zerado em
  // `limparEstadoVolatil`.
  estagioDeCritico?: number
  // Flag de uso unico (Laser Focus): o PROXIMO golpe de DANO que esta entidade
  // usar sai critico garantido (ver computeDamage), e a flag e consumida
  // (volta a false) nesse momento. Golpe de status nao consome. Tambem
  // zerada em `limparEstadoVolatil` no fim de luta (nao deve sobreviver pra
  // proxima).
  proximoGolpeCriticoGarantido?: boolean
  /**
   * TRUANT (PH-332): este POKE JA agiu, entao o proximo turno e de folga.
   *
   * Volatil pelo mesmo motivo de `estagios` — nos jogos o contador de Truant
   * zera quando o POKE sai de campo, e a entidade e o que e recriado a cada
   * troca de cena. Zerado em `limparEstadoVolatil`.
   *
   * Ausente/false = pode agir. So Slaking tem a habilidade no elenco, entao o
   * campo e `undefined` em praticamente toda entidade do jogo.
   */
  truantDeFolga?: boolean
  // Segundos restantes de imunidade a novo status, contados depois que um
  // status sai (cura ou fim natural). Desvio aprovado, ver
  // scripts/usum/status.json#reaplicacao.
  imunidadeDeStatus: number
  // Quanto falta pro proximo "turno" de status deste POKE (dano de veneno,
  // contador de sono, roll de descongelar). Conta separado do cooldown de
  // acao: um POKE dormindo nao age, mas o sono precisa continuar passando.
  proximoTurnoDeStatus: number
  // Ver `Escudos` acima. Opcional porque nem toda entidade chega a usar um
  // golpe de Screen numa hunt — evita inicializar mais um objeto por entidade
  // criada quando nenhuma delas nunca vai usar.
  escudos?: Escudos
  substitutoHp?: number
  atracaoRestante?: number
  embargoRestante?: number
  ultimoQuash?: string
  // --- item seguravel (systems/itemSegurado.ts), tudo efemero ---
  /** Metronome: quantas vezes cada golpe ja saiu contra este alvo. */
  repeticaoDoItem?: { alvoId: string; uid: string; usos: Record<string, number> }
  /** Contador de usos de golpe; Life Orb cobra uma vez por uso, nao por alvo. */
  usosDeGolpe?: number
  usoCobradoPeloItem?: number
  /** Quick Claw saiu neste uso. */
  garraNesteUso?: boolean
  // Imunidade de TIPO temporaria concedida por um golpe (hoje so Magnet Rise,
  // self-target: tipo='GROUND'). Diferente de `revelado` (que so IGNORA uma
  // imunidade natural), este campo CRIA uma — ver
  // combatSystem.ts#resolverImunidadeDeTipo. `restante` conta em segundos e
  // desce em entity.ts#tickCooldowns, que zera o campo quando acaba. Ausente =
  // nao esta imune a nenhum tipo por golpe agora.
  imuneAoTipoVolatil?: { tipo: ElementType; restante: number }
  // Trait Flash Fire: liga quando este POKE absorve um golpe FIRE (ver
  // resolverImunidadeDeTipo) e da +50% de dano aos PROPRIOS golpes FIRE dali
  // em diante. Permanente-ate-fim-de-luta, como os jogos — sem timer, so
  // `limparEstadoVolatil` desliga.
  flashFireAtivo?: boolean

  // --- Lock/disable (Taunt/Spite/Disable/Encore/Torment) --------------------
  // Ultimo golpe (nao-Ataque-Basico) que esta entidade escolheu e executou.
  // Spite/Disable/Encore agem sobre "o golpe que o alvo acabou de usar" — sem
  // isto nao ha o que travar/forcar/punir. Null enquanto a entidade nao usou
  // nenhum golpe ainda (o efeito falha nesse caso, ver combatSystem#resolveHit).
  lastUsedAbilityId?: string | null
  // Taunt: segundos restantes de silencio. Enquanto > 0, pickAbility pula
  // inteiro o bloco de golpe de status e vai direto pro golpe de dano.
  silenciadoAte?: number
  // Disable: golpe especifico travado + segundos restantes. Enquanto o timer
  // e > 0, esse id fica fora dos candidatos de pickAbility (mesmo ponto de
  // filtro que golpe permanentemente desligado pelo jogador via config).
  disabledAbilityId?: string | null
  disabledAbilityUntil?: number
  // Encore: golpe forcado + segundos restantes. Enquanto o timer e > 0,
  // pickAbility so pode escolher este id (cai pro Ataque Basico se ele
  // estiver em cooldown no momento).
  forcedAbilityId?: string | null
  forcedAbilityUntil?: number
  // Torment: segundos restantes. Enquanto > 0, pickAbility exclui
  // `lastUsedAbilityId` dos candidatos, recalculado a cada escolha (nunca
  // deixa repetir o golpe anterior, mas qual foi o anterior muda a cada turno).
  tormentedUntil?: number
  // Proximo indice a tentar em `poke.activeAbilities` (fila do jogador, na
  // ordem que ele escolheu). So avanca quando um golpe da fila E de fato
  // usado — pular por cooldown/filtro NAO avanca, pra tentar o mesmo golpe de
  // novo no proximo turno em vez de "perder a vez dele" pra sempre.
  filaGolpeIndex?: number

  // --- Golpes de tick volatil (leech_seed/curse/nightmare/ingrain/aqua_ring) -
  // Mesma familia do statusVolatil/estagios acima: nascem no combate, morrem
  // no fim dele (ver limparEstadoVolatil em statusSystem.ts) ou quando o
  // portador desmaia. Tickados dentro de tickStatus, no MESMO relogio de
  // proximoTurnoDeStatus (ver systems/statusSystem.ts#tickStatus).
  /** Leech Seed: quem plantou a semente, pra tickStatus saber quem curar. */
  seeded?: { sourceId: string }
  /** Curse (variante Ghost): 1/4 do HP MAXIMO por turno, sem timer. */
  curseDot?: boolean
  /** Nightmare: 1/4 do HP MAXIMO por turno, SO enquanto o alvo estiver com status sleep. */
  nightmareDot?: boolean
  /** Ingrain/Aqua Ring (mesmo campo pros dois): fracao do HP MAXIMO curada por turno (1/16). */
  regenPercent?: number
  /**
   * PRESO (PH-72): Wrap/Bind/Fire Spin/Clamp/Whirlpool/Sand Tomb/Infestation.
   * Segundos restantes, no mesmo formato de `silenciadoAte`/`tormentedUntil` (a
   * duracao nasce em turnos e vira segundos por TURNO_SEGUNDOS). Enquanto > 0, o
   * POKE do JOGADOR nao pode ser trocado por outro da equipe.
   *
   * SO ISSO: prender nao causa dano por turno. O campo tambem e setado no
   * selvagem (o efeito do golpe nao olha de que lado o alvo esta), mas ali nao
   * muda nada — selvagem nao tem equipe pra trocar.
   */
  presoAte?: number

  // Guarda contra reaplicar o HOOK DE ENTRADA EM COMBATE (Intimidate/Download/
  // clima automatico — ver combatSystem.ts#resolveEntryHook) todo frame
  // enquanto o estado continua 'engaged'. Ausente/false = ainda nao disparou
  // pra esta "entrada em campo". Reseta pra false quando a entidade desengaja
  // (ver updateCombat e limparEstadoVolatil) — a proxima vez que reengajar, o
  // hook dispara de novo, como uma troca de POKE nos jogos reais. Uma
  // entidade NOVA ja nasce com isto undefined, entao nunca precisa de reset
  // manual na criacao.
  //
  // NO DUELO (`mapDef.encarada`, PH-552) quem dispara o hook e a etapa de
  // habilidade da abertura (systems/aberturaDoDuelo.ts), que marca isto no
  // fim; `updateCombat` nao dispara no engajar la.
  entradaProcessada?: boolean

  // --- Fase 12: golpes sem-dano e Traits passivas ----------------------------
  // Todos volateis (fim de batalha limpa, ver statusSystem#limparEstadoVolatil)
  // e todos opcionais: entidade que nunca usou/recebeu o efeito correspondente
  // simplesmente nao tem o campo.
  /**
   * Endure usado neste turno: sobrevive com 1 HP se o PROXIMO golpe recebido
   * mataria. Consumida nesse hit — mate ele ou nao — depois volta a false.
   */
  enduraAtiva?: boolean
  /**
   * Quantas vezes SEGUIDAS um golpe de protecao (Protect/Detect/Endure) ja
   * funcionou nesta entidade.
   *
   * REGRA REAL (Gen V+): cada uso consecutivo bem-sucedido tem METADE da chance
   * do anterior — 100%, 50%, 25%, 12,5%. Usar qualquer outro golpe zera.
   *
   * POR QUE ISTO EXISTE, e o bug que ele fecha: sem a regra, um selvagem com
   * Endure fica em 1 de HP para sempre. Endure recarrega em 4s e o POKE do
   * jogador ataca a cada ~2-3s, entao o hit que mataria caia em cima da flag
   * quase toda vez. Relatado pelo usuario como "o Kangaskhan ficava com a vida
   * vazia e nao morria por minutos"; medido depois num duelo controlado.
   *
   * Nao e PP: o PP deste jogo e a base do COOLDOWN e nada mais. A regra que
   * equilibra protecao nos jogos reais e esta, nao o PP.
   */
  protecoesSeguidas?: number
  /**
   * A habilidade que este POKE tinha ANTES de TRACE sobrescrever `poke.trait`.
   *
   * Trace grava no proprio POKE porque todo o motor le a habilidade de la — e
   * o POKE do jogador e GRAVADO no banco pelo snapshot da sessao de hunt. Sem
   * este backup, um Porygon que copiou Intimidate de um Gyarados sairia da
   * hunt sendo um Porygon com Intimidate, permanentemente, e nada no jogo
   * explicaria por que. `limparEstadoVolatil` (fim de batalha) devolve o valor.
   *
   * `null` e valor legitimo aqui: significa "o POKE nao tinha habilidade
   * gravada", diferente de `undefined`, que significa "Trace nao rodou".
   */
  traitOriginal?: string | null
  /**
   * Protect/Detect ativo: bloqueia o proximo golpe recebido que realmente mire
   * nesta entidade (golpe de auto-alvo, tipo Danca das Espadas ou Recover,
   * ignora — ver combatSystem#golpeAtingeOAlvo). Consumida no hit bloqueado.
   */
  protegida?: boolean
  /**
   * Destiny Bond primado neste turno: se esta entidade morrer enquanto isto
   * for true, quem a matou tambem morre.
   */
  destinyBondAtiva?: boolean
  /**
   * Segundos restantes de Heal Block: golpe de cura ou dreno positivo nao faz
   * nada enquanto isto for > 0. Mesmo padrao de decaimento por dt que
   * `imunidadeDeStatus`, so que trava cura em vez de reaplicacao de status.
   */
  curaBloqueadaAte?: number
  /**
   * Id do alvo contra quem o PROXIMO ataque desta entidade acerta garantido
   * (Lock-On/Mind Reader). Consumido no proximo golpe usado contra esse alvo,
   * independente de precisar do sorteio de precisao.
   */
  miraGarantidaAlvoId?: string | null
  /**
   * Tipo que Soak forcou sobre esta entidade. Usado NO LUGAR do tipo da
   * especie so pro calculo de efetividade do dano que ela RECEBE — nao mexe
   * em STAB nem em imunidade de status.
   */
  tipoForcado?: ElementType
  /**
   * Turnos restantes ate a Cancao da Perdicao matar esta entidade
   * (Perish Song). `null`/ausente = sem contador ativo.
   */
  perishCountdown?: number | null
  /**
   * Turnos restantes ate o sono atrasado de Yawn pegar. `null`/ausente = sem
   * Yawn pendente nesta entidade.
   */
  yawnTurnos?: number | null
  /**
   * Efeitos de golpe com prazo, em segundos restantes, por chave (Tailwind,
   * Telekinesis, Magic Coat, Snatch, Spiky Shield, Imprison, Grudge, Helping
   * Hand, Power Trick...). Um mapa so em vez de um campo por golpe: todos
   * decaem igual (statusSystem#tickStatus) e somem igual no fim da luta
   * (limparEstadoVolatil). Ver engine/systems/efeitosTemporarios.ts.
   */
  efeitosTemporarios?: Partial<Record<string, number>>
  /**
   * Golpes que esta entidade usa NO LUGAR dos proprios ate o fim da luta
   * (Transform/Imposter copiam os 4 do oponente; Mimic/Sketch trocam o slot).
   * Fica na ENTIDADE, nunca em `poke.activeAbilities`: o `poke` e o objeto que
   * volta pro save no abate.
   */
  golpesCopiados?: string[]
  /** Razao por atributo (Transform, Power/Guard Split). Ver efeitosTemporarios.ts. */
  razaoDeAtributos?: Partial<Record<'atkFis' | 'atkEsp' | 'def' | 'defEsp' | 'speed', number>>
  /**
   * Tipos que valem em batalha no lugar dos da especie (Transform, Protean,
   * Color Change, Conversion, Reflect Type, Camouflage). Vale pro STAB e pra
   * efetividade recebida; `tipoForcado` (Soak) tem precedencia na defesa.
   */
  tiposEmBatalha?: [ElementType, ElementType | null]
  /**
   * Item que vale NESTA luta no lugar de `poke.itemSegurado` (Trick,
   * Switcheroo, Bestow). `null` = de maos vazias. Ausente = o do save.
   */
  itemDaLuta?: string | null
}

export interface PlayerEntity extends BaseEntity {
  /** Quem ele esta perseguindo; nao troca a cada passo (movementSystem#alvoDaPerseguicao). */
  perseguindo?: string | null
  kind: 'player'
  moveSpeed: number
  wanderTarget: Point | null
  wanderPause: number
  fainted: boolean
}

export interface EnemyEntity extends BaseEntity {
  kind: 'enemy'
  encounterId: string
  spawnPoint: Point
  moveSpeed: number
  wanderTarget: Point | null
  wanderPause: number
  aggroRadius: number
  wanderRadius: number
  leashRadius: number
  // Setado por stepWorld apos handleEnemyDefeated — cadaver fica visivel ate
  // o timer zerar (ou pra sempre, se mapDef.keepCorpses).
  deathRemovalTimer: number | null
  /** uid do POKE contra quem `tempoDeLuta` conta; outro POKE em campo recomeca. */
  lutaCom?: string
  /** Quanto tempo o jogador bate neste selvagem sem tirar vida, e a vida vista por ultimo. */
  semDanoSegundos?: number
  vidaVista?: number
  /**
   * PH-202/236: Guardian/Lord do sistema de andares (bioma piloto).
   * So marca a entidade — o estado que precisa SOBREVIVER entre janelas de
   * flush (uid/especie/ivs/raridade/shiny/natureza/trait/hp) vive em
   * `WorldState.protetorPendente`, nao aqui.
   */
  isProtetor?: boolean
  /**
   * PH-539: luta com os 4 golpes escolhidos do proprio POKE (`activeAbilities`),
   * como o lado do jogador, em vez do kit de selvagem por nivel. Ligado no
   * convidado do PvP: e um jogador real com time montado na Build, nao um
   * inimigo de campo.
   */
  golpesProprios?: boolean
}

/**
 * PH-201/202/204/236: protetor pendente da sala atual (Guardian ou Lord), o
 * suficiente pra RECRIAR a entidade fielmente numa reconstrucao de mundo
 * sem consumir RNG de novo — `createPokeInstance` sorteia shiny e trait
 * mesmo passando IV/raridade fixos, entao "recriar" com ele geraria um
 * protetor diferente a cada flush (~30s) se algum desses campos nao viesse
 * pronto. Level entra aqui e nao e re-derivado da regra (teto da
 * janela/faixa) pra nao mudar sozinho debaixo do jogador se a regra for
 * rebalanceada depois com o protetor ja em campo.
 */
export interface ProtetorPendente {
  uid: string
  speciesId: string
  /** Chave do encontro no catalogo de spawn — NAO e a especie. `awardKillLoot`
   * usa isso pra decidir a tabela de loot daquela linha especifica. */
  encounterId: string
  level: number
  ivs: StatBlock
  rarity: RarityKey
  isShiny: boolean
  nature?: NatureKey
  trait?: string
  hpAtual: number
}

/**
 * O protetor da sala, do jeito que a AUTORIDADE o conhece (PH-475).
 *
 * POR QUE ESTE CAMPO TINHA QUE EXISTIR. A resposta de flush e autoritativa
 * sobre `sala` e `clima` e nao dizia nada sobre o protetor — entao havia DOIS
 * protetores por sala: o do servidor, sorteado com a semente da sessao e
 * persistido em `sala_protetor`, e o do cliente, sorteado por
 * `garantirProtetorDaSala` com a sequencia LOCAL, que e predicao. Podiam ser
 * ESPECIES DIFERENTES, e o HP deles nao se falava.
 *
 * O que o jogador vivia, e foi o relato:
 *
 *  1. ele matava o protetor local; `resolverProtetorDaSala` sai sem avancar
 *     nada sob autoridade (de proposito), e a sala ficava parada — "matei o
 *     chefe e nada aconteceu";
 *  2. minutos depois o servidor matava o DELE, o flush trazia a sala seguinte,
 *     e `aplicarTransicaoDeSala` zerava `world.enemies` no meio da luta — "a
 *     sala trocou enquanto eu lutava com o chefe".
 *
 * E o mesmo argumento que o campo `clima` ja registra ("o cliente nao tem a
 * semente, sem este campo os dois lados derivariam climas diferentes"), com
 * consequencia maior: o clima erra o dano, o protetor erra o pedagio da sala.
 */
export interface ProtetorDaAutoridade {
  /**
   * O protetor VIVO da sala do servidor, com o HP dele. `null` quando nao ha —
   * e o `resolvido` ao lado e quem diz se e "ainda nao nasceu" ou "ja caiu".
   */
  pendente: ProtetorPendente | null
  /**
   * O protetor DESTA sala ja foi derrotado no servidor.
   *
   * Separado de `pendente: null` porque os dois estados pedem coisas opostas do
   * cliente: "ainda nao nasceu" e esperar, "ja caiu" e parar de mostrar chefe e
   * liberar a sala. Foi exatamente essa ambiguidade — a linha de
   * `sala_protetor` sendo APAGADA nos dois casos — que fez o protetor renascer
   * com HP cheio na janela seguinte (PH-472).
   */
  resolvido: boolean
}

/** PH-544: um round do combate duelo. Ver systems/rodadaDeDuelo.ts. */
export interface RodadaDeDuelo {
  /** Segundos de quem esta na vez, livre e sem agir; no limite ele perde a vez. */
  semAgir?: number
  /** Conta a partir de 1; so diagnostico. */
  numero: number
  /** Ids das duas entidades na ordem em que agem neste round. */
  ordem: string[]
  /** Posicao em `ordem` de quem esta na vez. `ordem.length` == round fechado. */
  indice: number
  /** Segundos ate o proximo poder agir. */
  espera: number
  /**
   * PH-545: golpe escolhido por cada lado NA ABERTURA do round (id da
   * entidade -> golpe). A prioridade dele decidiu a ordem, e e ele que o
   * executor usa na vez — escolher de novo avancaria `filaGolpeIndex` duas
   * vezes. `null` = nao tinha golpe na abertura (dormindo sem Sleep Talk);
   * o executor escolhe na hora, como no combate livre.
   */
  golpes: Record<string, Ability | null>
}

/**
 * PH-397: a coreografia de encarada de UM par em duelo.
 *
 * Mora aqui e nao em `systems/encaradaSystem.ts` pela mesma convencao de
 * `SalaAtiva`/`ProtetorPendente`: `types.ts` nao importa de `systems/`, so de
 * `data/` e `core/`, e e `WorldState` que precisa da forma.
 */
export interface EstadoDaEncarada {
  /** `id` dos dois, pra detectar troca de POKE em campo (a sequencia do Lance). */
  parKey: string
  /**
   * Ponto medio do par quando o DUELO comecou. So a coleira le: e a partir daqui
   * que se mede o quanto a danca ja se afastou. Sem ela, pernas sorteadas viram
   * um passeio aleatorio e o duelo migra pela arena ate raspar numa parede.
   */
  origemX: number
  origemY: number
  /**
   * Ancora da PERNA atual — ponto medio e eixo do par quando ela comecou. As
   * posicoes-alvo saem daqui por rotacao rigida, e nao de um centro recalculado
   * a cada tick: sem ancora, alguns ticks de parede segurando um dos dois giram
   * o eixo por acidente e o par sai derivando (PH-402).
   */
  centroX: number
  centroY: number
  anguloBase: number
  /** Quantas pernas ja foram percorridas. Semente do sorteio da proxima. */
  perna: number
  /** De que lado do eixo cai o pivo desta perna — pra que lado a curva entorta. */
  lado: 1 | -1
  /** Distancia do pivo ao par nesta perna: o quanto a meia-lua e fechada. */
  raioDaCurva: number
  /** Arco total desta perna, com sinal. O sinal e o sentido do giro. */
  arcoDaPerna: number
  /** Quanto da perna atual ja foi percorrido, 0..1. Em 1 ela acabou. */
  progresso: number
  /** Golpes trocados desde o inicio desta encarada. Semente do sorteio de sentido. */
  trocas: number
  /** Havia pose de ataque no tick anterior — usado pra achar a BORDA de subida. */
  poseAtiva: boolean
  paradoSegundos: number

  // --- Ajuste fino, so pra bancada -------------------------------------------
  // Sobrepoem as constantes de `encaradaSystem.ts` quando presentes. O JOGO
  // nunca os escreve; quem escreve e `scripts/harness/encarada-no-duelo.html`,
  // pra dar pra achar a sensacao certa mexendo na URL em vez de recompilar — a
  // rodada anterior custou um ciclo inteiro de PR pra descobrir que o passo
  // estava estreito demais.
  //
  // Moram AQUI, e nao numa variavel de modulo mutavel, de proposito: um ajuste
  // global seria lido tambem pela simulacao do servidor, e um valor escrito de
  // um lado so e a forma classica de cliente e autoridade discordarem em
  // silencio. Por mundo, isso nao tem como acontecer.
  passo?: number
  coleira?: number
  velocidade?: number
}

export type WorldEntity = PlayerEntity | EnemyEntity

export type EffectType = 'damageNumber' | 'abilityName' | 'rewardText' | 'abilityEffect' | 'captureAnim'

export interface WorldEffect {
  id: string
  type: EffectType
  /** 'habilidade' = nome de trait ativada, desenhado com placa propria. */
  estilo?: 'habilidade' | 'semResultado'
  x: number
  y: number
  targetX?: number
  targetY?: number
  radius: number
  color: string
  duration: number
  delay: number
  age: number
  value?: number
  effectiveness?: string
  effectivenessLabel?: string
  /**
   * O hit que gerou este numero foi CRITICO (PH-131). So o desenho usa: a
   * resolucao ja aconteceu, e `dmg` ja vem multiplicado.
   *
   * Vive no efeito, e nao e recalculado na hora de desenhar, pelo mesmo motivo
   * de `anguloDeAtaque`: o efeito sobrevive ao hit, e nao ha mais nada no
   * mundo dizendo que AQUELE numero saiu de um critico.
   *
   * CANAL SEPARADO da efetividade de propósito: critico e efetividade sao
   * ortogonais (um hit pode ser os dois), entao dividir a cor entre eles faria
   * um esconder o outro. `color` continua sendo efetividade; isto vira tamanho
   * e marca escrita.
   */
  isCrit?: boolean
  /** De onde veio o numero quando nao foi golpe recebido: 'Veneno', 'Recuo'. So o desenho le. */
  causas?: string[]
  text?: string
  unit?: string
  /** `rewardText` de item (`unit: 'item'`): qual item caiu. Ver render/itemNoChao.ts. */
  itemId?: string
  isAoe?: boolean
  worldSize?: number
  elementType?: ElementType
  // Id do golpe que criou este efeito. So o desenho usa (data/moveVfx.ts —
  // arte por GOLPE, consultada antes da arte por TIPO); a simulacao nunca le.
  // Existe porque `elementType` nao distingue Bullet Punch de Metal Claw, e os
  // dois desenhariam o mesmo efeito de aco.
  abilityId?: string
  /** Contatos efetivamente resolvidos; somente o VFX lê, nunca o cálculo de dano. */
  acertosVisuais?: number
  // Angulo (radianos) do ATACANTE para o ALVO, no momento em que o golpe
  // concretizou. So o desenho usa, e so pra arte marcada `direcional` em
  // data/moveVfx.ts: burst radial (todo o lote por tipo elemental) ignora.
  // Fica no efeito, e nao e recalculado na hora de desenhar, porque o efeito
  // sobrevive ao atacante — POKE pode morrer, trocar de alvo ou andar dentro
  // dos 0,35s de vida do impacto, e a arte apontaria pra outro lugar no meio
  // da animacao.
  anguloDeAtaque?: number
  // Posicao do ATACANTE no instante do golpe. So o VFX procedural usa
  // (render/vfx): coreografia de projetil precisa saber de onde o jato sai, e o
  // angulo sozinho nao diz a distancia. Congelada pelo mesmo motivo do angulo, e
  // de proposito NAO transladada por `seguirId` — quem anda junto e a arte no
  // alvo, nao o ponto de partida. A simulacao nunca le.
  origemX?: number
  origemY?: number
  // Presente so em `abilityEffect` de golpe de STATUS — troca o burst de
  // impacto normal pela arte de buff/debuff (data/estagioVfx.ts).
  statusDirection?: 'aumenta' | 'diminui'
  // QUAL atributo o golpe mexeu (PH-416). Ausente com `statusDirection`
  // presente = golpe de condicao, que nao mexe em atributo nenhum e usa a peca
  // generica.
  //
  // Anda no EFEITO, e nao e derivado na hora de desenhar, pelo mesmo motivo do
  // `anguloDeAtaque` logo acima: o efeito sobrevive ao golpe, e recalcular na
  // hora do desenho leria o estado do POKE 1,1s depois — depois de outro golpe
  // ter mexido em outro atributo.
  statusStat?: StatDeEstagio
  // TODAS as mudancas de atributo do golpe, com a intensidade (plano
  // 2026-12-06-buffs-debuffs, P0). `statusStat` diz so a primeira, e por isso
  // Dragon Dance anunciava `+AtkF` e calava a Velocidade, e +1 e +2 saiam
  // iguais. O selo desenha uma linha por item.
  statusMudancas?: { stat: StatDeEstagio; estagios: number }[]
  ballItemId?: string
  success?: boolean
  laneSize: number
  ownerId: string | null // era `owner` (referencia direta), ver nota do topo
  lane: number
  // Entidade cuja posicao este efeito ACOMPANHA enquanto vive. Diferente de
  // `ownerId`: aquele e a coluna de TEXTO (numero de dano, nome do golpe) e
  // reserva uma raia; este so arrasta a arte junto com o POKE e nao reserva
  // nada. Sem ele a arte do golpe fica congelada onde a entidade estava no
  // instante do impacto e, como o efeito dura 1,0-1,2s, ela descola de quem
  // esta andando (ver o laco de tick de efeitos em combatSystem.ts).
  seguirId?: string
  // Posicao da entidade seguida no ultimo tick. O laco translada o efeito pelo
  // DESLOCAMENTO dela (nao reancorando por offset fixo) pra nao precisar saber
  // o que cada campo de coordenada significa em cada tipo de efeito: `x`/`y` e
  // `targetX`/`targetY` andam juntos, seja qual for a folga que o call-site
  // tenha somado. Se a entidade sumir do mundo antes do fim, o efeito
  // simplesmente para de andar e termina onde estava.
  seguirUltimoX?: number
  seguirUltimoY?: number
  // Entidade pra qual o rastro continua APONTANDO enquanto o efeito vive — o
  // atacante (PH-110). Presente SO em arte direcional: aquela e um risco que
  // liga atacante e alvo, e com o angulo congelado no instante do hit o
  // atacante andar descola o rastro do punho dele. Arte nao direcional nunca
  // recebe este campo, entao o congelamento (decisao registrada no call-site)
  // continua valendo pra ela.
  apontarParaId?: string
  /** Pausas de contato, em segundos de vida do VFX: a arte congela nelas (render/sprites.ts). */
  pausas?: { em: number; dura: number }[]
  /** Numero de dano: o lado de FORA do alvo (+1 direita, -1 esquerda), longe de quem bateu. */
  lado?: 1 | -1
}

/** Ver `BaseEntity.frase`. */
export interface FraseEmCena {
  /** Numero do golpe na entidade: distingue uma frase da seguinte. */
  n: number
  partitura: Partitura
  /** Segundos na tela desde o disparo. */
  idade: number
  /** Direcao e distancia ate o alvo no disparo. `null` = golpe em si mesmo. */
  angulo: number | null
  distancia: number
  alvoId: string | null
  tipo: ElementType
  /** VFX do golpe, pra pausar junto no contato. */
  efeitoId?: string
}

/** Ver `BaseEntity.impactoVisual`. `angulo` = direcao do golpe (de quem bateu pra quem levou). */
export interface ImpactoVisual {
  grau: 1 | 2 | 3
  angulo: number | null
  /** Segundos desde o impacto. */
  idade: number
  pulsos: number
  intervalo: number
  /**
   * HP que cada acerto tirou, na ordem. O motor aplica a sequencia inteira no
   * primeiro impacto; o desenho mostra o acerto `i` so em `i * intervalo` —
   * barra de HP e numero caem no ritmo dos impactos (`hpEmCena`).
   */
  danos?: number[]
  /** A frase do golpe recebido, contada do contato: o corpo segue a consequencia dela. */
  frase: Partitura
  /** Chegou no meio do proprio golpe: a barra le, o corpo ignora (ver `reacaoNaFila`). */
  adiado?: boolean
}

export interface PendingHit {
  id: string
  timer: number
  attackerId: string
  targetId: string | null // null pra hits isAoeVisual (sem alvo unico, ver combatSystem.ts#queueAoeVisual)
  ability: Ability
  isAoeVisual?: boolean
  /** `usosDeGolpe` do atacante no disparo. */
  uso?: number
  /** Quick Claw: resolve na frente de quem e mais rapido. */
  naFrente?: boolean
  /**
   * Acertos de golpe multiplo sorteados no DISPARO (11/10): o VFX nasce no
   * apice, antes da resolucao, e ja desenha a quantidade certa de golpes.
   */
  acertos?: number
  /** VFX do golpe criado no disparo; some junto se o golpe for cancelado. */
  efeitoId?: string
  /** `FraseEmCena.n` do atacante no disparo: so a frase deste uso recebe o peso. */
  frase?: number
  /** Golpe atrasado (Future Sight): `uid` de quem usou; acerta quem estiver na frente. */
  atrasadoDe?: string
  /**
   * Segundos do disparo ate o pouso (`timer` inicial). `pouso - timer` e o
   * tempo desde o disparo — igual pra dois golpes disparados no mesmo tick.
   */
  pouso?: number
}

// Fila de Wish (cura atrasada 2 turnos) — MESMO padrao de PendingHit: tick
// down, resolve quando timer<=0, lookup por id (findEntityById) em vez de
// referencia direta. `targetId` guarda o id da ENTIDADE que lancou o golpe
// (world.player ou o enemy), nao o id do poke: world.player mantem o mesmo id
// mesmo trocando de poke ativo por desmaio (ver simulation.ts —
// autoSwitchTeamOnFaint troca `player.poke`, nunca `player.id`).
export interface PendingWish {
  timer: number
  healAmount: number
  targetId: string
}

// UM cooldown so, do TREINADOR — nao um por tipo de item.
//
// Antes eram dois (`pot` e `revive`, 1s cada), o que deixava o bot usar pocao e
// revive no MESMO instante: dois timers independentes nunca se esperam. Com o
// Treinador virando personagem, quem tem o cooldown e ELE: uma mao, um item de
// cada vez.
//
// Poke Ball nao passa por aqui de proposito (decisao explicita): capturar nao
// e curar, e amarrar as duas coisas ao mesmo relogio faria o jogador perder
// capturas por ter tomado uma pocao.
export interface AutoTimers {
  treinador: number
}

// A arvore de estado efemera inteira — reconstruida do zero a cada troca de
// cena (buildHospitalWorld/buildMapWorld no main.js original), nunca
// persistida. `mapDef: null` = cena do Hospital.
// Contadores de id que antes eram `let nextXId = 1` no topo de entity.ts,
// effect.ts e combatSystem.ts. Singleton de modulo nao serve pra um mundo
// reproduzivel: o id passa a depender de quantas cenas o jogador visitou nesta
// aba, e nao do estado do mundo. Isso ja mordeu de verdade duas vezes neste
// projeto (ver "Gotchas conhecidos" no CLAUDE.md: um `import()` extra resetava o
// contador e gerava ids colidindo com os do jogo). Vivendo aqui, sao salvos e
// retomados junto com o resto do mundo.
export interface WorldCounters {
  entity: number
  effect: number
  pendingHit: number
}

/**
 * A sala em que o jogador esta dentro da hunt.
 *
 * Uma hunt tem 10 salas; cada sala e um SUB-BIOMA sorteado do bioma dela, com
 * pool de especies e loot proprios. Ver engine/systems/salaSystem.ts pro
 * porque a condicao de limpeza e quota de abates e nao "zerar o campo".
 */
export interface SalaAtiva {
  /** 0 a SALAS_POR_HUNT-1. */
  indice: number
  /** Chave do sub-bioma (casa com SUB_BIOMA_ESPECIES / data/biomas.ts). */
  chave: string
  abates: number
  /** Quantas voltas completas de 10 salas ja foram fechadas nesta sessao. */
  ciclos: number
}

// Clima de combate (Gen3+): efeito de CAMPO, nao de entidade -- um unico
// valor no WorldState (nao por-lado), afeta jogador e inimigos por igual.
// Golpe novo SOBRESCREVE o clima atual (last-caster-wins, sem empilhar) --
// ver rain_dance/sunny_day/hail/sandstorm em data/abilities.ts#CLIMA_DO_GOLPE.
// Tambem ligado automaticamente por Trait no hook de entrada em combate
// (Drizzle -> chuva, Sand Stream -> areia, Snow Warning -> granizo, Drought ->
// sol — ver combatSystem.ts#resolveEntryHook).
//
// PH-140: 'neve' e 'nevoa' entraram, e nenhum dos dois e sinonimo de outro.
//
// NEVE NAO E GRANIZO. Desde a Gen 9 a Neve substituiu o Granizo e trocou o
// efeito: da +50% de DEFESA pra tipos ICE e nao causa dano nenhum, enquanto o
// granizo tira 1/16 do HP maximo por turno e nao mexe em Defesa. Os dois
// convivem no dado de sub-bioma (`ice-cave` tem 50% de neve e 12,5% de
// granizo), entao fundir os dois transformaria o bioma de gelo inteiro em dano
// continuo.
//
// NEVOA NAO TEM GOLPE QUE A CRIE, e isso e fidelidade e nao limitacao: nao
// existe "Fog Dance" em geracao nenhuma. Ela e clima de AMBIENTE puro (Gen 4,
// Diamond/Pearl/Platinum) — e Defog existe justamente pra limpa-la. Efeito
// principal: precisao de todo golpe x0,6.
export type ClimaTipo = 'chuva' | 'sol' | 'granizo' | 'areia' | 'neve' | 'nevoa'

export interface Clima {
  tipo: ClimaTipo
  /**
   * Quantos turnos de prazo sobram. So conta pro clima de GOLPE/HABILIDADE;
   * clima de ambiente usa `Infinity`, porque quem o derruba e a troca de sala.
   *
   * PH-329: e FRACIONARIO, e o prazo e gasto em TEMPO CORRIDO
   * (`climaAmbiente.ts#tickClimaDeGolpe`, chamado de `stepWorld` a cada tick),
   * nao de um em um a cada turno de combate. A unidade continua sendo turno
   * porque e o que a tela mostra e o que o balanceamento fala; o que mudou e
   * que 10 turnos agora significam `10 * TURNO_SEGUNDOS` segundos, com ou sem
   * luta acontecendo. Quem le pra exibir usa `Math.ceil`.
   */
  turnosRestantes: number
  /**
   * De onde este clima veio (PH-140). O que depende disso:
   *
   * - `'ambiente'` — sorteado ao entrar na sala, pela tabela do sub-bioma.
   *   Sobrevive ao fim de cada batalha e ao flush do servidor porque e
   *   DERIVADO de `(seed, sala)`, nao guardado (ver systems/climaAmbiente.ts).
   * - `'golpe'` — Rain Dance e companhia, ou Trait de entrada. Sobrepoe o
   *   ambiente por 10 turnos e, ao expirar, o ambiente da sala VOLTA — o ceu
   *   nao fica limpo so porque o Sunny Day acabou. PH-329: o nome do valor
   *   cobre golpe E habilidade (Drizzle e as outras tres), que ate ali tinham
   *   prazo `Infinity` e agora tem o mesmo prazo do golpe. Renomear o valor
   *   custaria migrar nada (o campo e efemero, nunca persistido), mas mexeria em
   *   toda leitura de `origem === 'golpe'` do motor, da tela e do render por
   *   ganho puramente cosmetico.
   */
  origem: 'ambiente' | 'golpe'
}

// Armadilhas de campo do lado INIMIGO (Spikes/Toxic Spikes/Stealth Rock/
// Sticky Web) — setadas pelo JOGADOR usando o golpe correspondente (ver
// combatSystem.ts#resolveHit) e descarregadas no INIMIGO no instante do spawn
// (ver simulation.ts#aplicarHazardsAoInimigo). Contadores, nao booleanos puros,
// porque Spikes empilha ate 3 camadas e Toxic Spikes ate 2.
export interface EnemyHazards {
  spikes: number
  toxicSpikes: number
  stealthRock: boolean
  stickyWeb: boolean
}

/**
 * As duas fases do ciclo de LURE (ver engine/systems/lureSystem.ts).
 *
 *  - `reunindo`: o jogador esta PUXANDO selvagem — o alvo de movimento dele
 *    deixa de ser "o inimigo vivo mais proximo" e passa a ser "o inimigo vivo
 *    mais proximo que ainda NAO esta atras dele".
 *  - `lutando`: comportamento de sempre (anda no mais proximo e bate).
 */
export type FaseDeLure = 'reunindo' | 'lutando'

/**
 * O estado do LURE neste tick. `world.lure === null` quer dizer "lure nao se
 * aplica agora" (desligado na config, jogador desmaiado, hospital) — e nesse
 * caso NADA no movimento muda em relacao ao que o jogo sempre fez.
 *
 * EFEMERO, mesma familia de `clima`/`salaCountdownRemaining`: nao atravessa a
 * reconstrucao de mundo por janela de flush do servidor, e nao precisa — a
 * reconstrucao devolve inimigos novos, em estado `idle`, entao o ciclo comeca do
 * zero dos DOIS lados pelo mesmo motivo e nao ha o que sincronizar.
 *
 * `reunidos` e REDERIVADO das entidades vivas todo tick em vez de acumulado: um
 * selvagem que morre ou solta o aggro no meio da reuniao precisa sair da conta,
 * senao a fase fica esperando um numero que nunca mais fecha.
 */
export interface EstadoDeLure {
  fase: FaseDeLure
  /** Quantos o jogador pediu (1..4), ja clampeado. */
  alvo: number
  /** Quantos selvagens estao com aggro no jogador AGORA. */
  reunidos: number
  /**
   * Segundos que faltam pro tempo-limite da fase `reunindo`. Ele existe pra a
   * fase NUNCA travar: candidato atras de parede, retardatario que nao chega,
   * selvagem que morre no meio da reuniao — todos terminam aqui, em vez de
   * deixar o POKE andando sem bater pra sempre.
   */
  tempoRestante: number
  /**
   * Pra onde o movimento deve levar o jogador nesta fase. `null` em `lutando`
   * (quem manda e o movimento normal) e tambem em `reunindo` quando o jogador
   * esta SEGURANDO a posicao pra um retardatario alcancar.
   */
  destino: Point | null
  /** Segurando a posicao porque um dos reunidos esta perto de soltar o aggro. */
  esperandoRetardatario: boolean
}

export interface WorldState {
  /** Rotacao de golpes do jogador ligada (Automacoes). Ausente/false = melhor dano. */
  rotacaoDeGolpes?: boolean
  /** Tatica do jogador ligada: usa buff/debuff/status quando compensa (ver systems/tatica.ts). */
  tatica?: boolean
  /** Trick Room inverte a ordem dos hits simultâneos por cinco turnos. */
  trickRoomRestante?: number
  /**
   * Efeitos de CAMPO com prazo, em segundos (Gravity, Magic Room, Wonder Room,
   * Mud/Water Sport, Ion Deluge, terrenos). Ver efeitosTemporarios.ts.
   */
  campo?: Partial<Record<string, number>>
  /**
   * A equipe do jogador vista do combate: habilidades das RESERVAS vivas e
   * quantos estao vivos. Preenchido pela simulacao a cada tick (o combate nao
   * conhece a store). Ausente = sem banco (duelo, PvP, testes).
   */
  banco?: { traits: string[]; vivos: number }
  /** Baton Pass: estagios guardados pro proximo POKE do jogador que entrar. */
  bastao?: EstagiosFonte
  /** Healing Wish: o proximo POKE do jogador entra curado. */
  desejoDeCura?: boolean
  mapDef: MapDef | null
  player: PlayerEntity | null
  enemies: EnemyEntity[]
  effects: WorldEffect[]
  pendingHits: PendingHit[]
  pendingWishes: PendingWish[]
  autoTimers: AutoTimers
  reviveCountdown: number | null
  respawnTimer: number | null
  /**
   * Segundos que faltam pro proximo POKE da equipe entrar em campo depois de
   * um desmaio, nos mapas com `autoSwitchTeamOnFaint` (hoje so a arena do
   * Campeao Lance). Nulo == ninguem esperando.
   *
   * EFEMERO DE PROPOSITO, e o `stepWorld` o REDERIVA em vez de carregar:
   * "jogador desmaiado + alguem vivo no banco" e uma condicao observavel a
   * qualquer momento, entao uma janela de flush que corte no meio da espera
   * so recomeca a contagem na janela seguinte. Carregar o numero exigiria
   * mais um campo em `ProgressoDaSessao` e no payload do servidor, e um
   * esquecimento ali travaria a luta pra sempre — o POKE fica desmaiado em
   * campo e a troca nunca acontece, que e o modo de falha de `sequenceIndex`
   * que `engine/lance.test.ts` existe pra impedir.
   */
  trocaEmCampo: number | null
  /**
   * PH-397: estado da coreografia de encarada do par em duelo, ou `null` quando
   * nao ha duelo acontecendo.
   *
   * EFEMERO como `trocaEmCampo`, e pelo mesmo tipo de razao: e uma pose, nao um
   * progresso. Um flush que corte no meio de uma varredura de arco so faz o par
   * recomecar do eixo atual na janela seguinte — nada que o jogador consiga
   * apontar, e nada que justifique um campo novo no payload do servidor.
   */
  encarada: EstadoDaEncarada | null
  /**
   * PH-544: round em curso do combate duelo (quem age, quem espera, quanto
   * falta), ou `null` fora do duelo / entre rounds sem par de pe.
   * EFEMERO como `encarada`: um flush no meio so faz o proximo round abrir do
   * zero, com a ordem recalculada — que e o que ele faria de qualquer jeito.
   * Ver systems/rodadaDeDuelo.ts.
   */
  rodadaDeDuelo: RodadaDeDuelo | null
  /**
   * PH-552: apresentacao em curso do combate duelo (bola, pose de ameaca,
   * habilidade de entrada — a cada entrada de POKE), ou `null` fora dela.
   * Enquanto existir, movimento e combate ficam congelados. EFEMERO como
   * `rodadaDeDuelo`. Ver systems/aberturaDoDuelo.ts.
   */
  aberturaDoDuelo: AberturaDoDuelo | null
  /**
   * PH-552: no duelo, o JOGADOR e o dono da casa (apresenta primeiro)? Falso
   * no Lance, nos covis e na arena ranqueada/bot (a casa e o rival); no
   * amistoso e o anfitriao. Vem da sessao — servidor e os dois clientes
   * recebem o mesmo valor, sem sorteio.
   */
  casaEhOJogador: boolean
  sequenceIndex: number
  sequenceCleared: boolean
  countdownRemaining: number | null
  /** Nulo nas hunts sem salas: a inicial, as 11 BOSS e a do Campeao Lance. */
  sala: SalaAtiva | null
  /**
   * PH-202/203/236: protetor (Guardian ou Lord) da sala atual, ainda vivo.
   * Nulo == sala nao pede protetor, ou o protetor ja foi
   * derrotado/capturado. Enquanto nao for nulo,
   * `garantirTransicaoDeQuotaFechada` bloqueia o avanco de sala
   * INCONDICIONAL — mesmo com o toggle de avanco manual desligado.
   */
  protetorPendente: ProtetorPendente | null
  /**
   * PH-230: o protetor desta sala JA foi derrotado/capturado nesta instancia de
   * mundo. Existe porque `protetorPendente: null` sozinho e ambiguo — le igual
   * pra "ainda nao nasceu" e pra "ja morreu", e `protetorDaSala` so olha
   * bioma+indice, que nao mudam quando o protetor cai.
   *
   * Sem isto, sob `salaSobAutoridade` o motor entrava em respawn infinito: o
   * cliente nao arma a transicao (so o servidor decide a sala), a sala
   * continua a mesma, e o tick seguinte lia "esta sala pede protetor, nao ha
   * protetor" e sorteava OUTRO. Alem do gauntlet sem fim na tela, o
   * `garantirProtetorDaSala?.()` de `garantirTransicaoDeQuotaFechada`
   * retornava true pra sempre e o `salaEsperaDaAutoridade` logo abaixo nunca
   * acumulava — o fallback de predicao local, que existe exatamente pro caso
   * de servidor mudo, nunca disparava.
   *
   * Efemero como `salaPredita`/`salaCountdownRemaining`, e pelo mesmo motivo:
   * quem reconstroi o mundo por janela e a autoridade, e la ela ja tera
   * avancado a sala. Uma reconstrucao contra um servidor que NAO avancou
   * (versao antiga, sem sistema de protetor) volta a sortear um protetor — mas
   * ai o teto e um por janela, nao um por tick, e o fallback tem folga pra
   * acumular e disparar.
   *
   * PH-472: ELE DEIXOU DE SER SO EFEMERO. `protetorCaido`, abaixo, e o que
   * carrega a mesma informacao ATRAVES da janela — e a nota deste campo
   * descrevia o buraco sem o chamar de buraco ("uma reconstrucao contra um
   * servidor que NAO avancou volta a sortear um protetor"). Voltava contra o
   * servidor ATUAL tambem, sempre que o chefe caia perto da borda da janela.
   */
  protetorResolvido: boolean
  /**
   * PH-472: o protetor que JA CAIU nesta sala, guardado so pra atravessar a
   * janela de flush.
   *
   * O BUG QUE ISTO FECHA. `protetorResolvido` e efemero e nao tinha coluna. O
   * que o flush gravava era `sala_abates` cheio e o DELETE da linha de
   * `sala_protetor` — e a AUSENCIA dessa linha significa as duas coisas
   * opostas: "nunca nasceu nesta sala" e "ja morreu". `buildMapWorld` lia o
   * estado ambiguo e escolhia a leitura errada: sorteava um protetor NOVO, com
   * HP cheio. O jogador matava o chefe no fim de uma janela e o chefe voltava
   * inteiro na seguinte.
   *
   * A SOLUCAO E A DA PH-307, e por isso ela nao pede coluna nova. Aquela issue
   * resolveu a MESMA ambiguidade pro POKE da sequencia do Campeao Lance com
   * tres valores numa coluna que ja existia (`sequence_hp`: `null` = sem
   * informacao, `> 0` = luta em andamento, `0` = ja caiu). `sala_protetor.
   * hp_atual` e `integer not null` sem CHECK, entao `hp_atual = 0` e
   * armazenavel hoje:
   *
   *     linha ausente     a sala nunca sorteou protetor (ou a sala trocou)
   *     hp_atual > 0      luta em andamento — recria fiel, como sempre
   *     hp_atual = 0      o protetor DESTA sala ja caiu — nao recria
   *
   * POR QUE UM CAMPO PROPRIO, e nao manter `protetorPendente` com `hpAtual: 0`.
   * `protetorPendente != null` significa "ha protetor VIVO" em tres gates que
   * ja custaram issue cada um: o `return true` de `garantirProtetorDaSala`
   * (PH-230), o gate de respawn de selvagem comum (PH-217) e o espelho de HP
   * com o cao de guarda do impasse (PH-301). O de respawn erraria pro lado
   * ruim — o campo ficaria vazio pra sempre depois do chefe, desfazendo o
   * "farm volta enquanto espera a autoridade" que a PH-475 documenta.
   *
   * Este campo e lido por DOIS lugares e mais nenhum: `payloadDoProtetor` (que
   * o grava como `hpAtual: 0`) e `buildMapWorld` (que le a linha de volta).
   * Nenhum gate existente muda.
   */
  protetorCaido: ProtetorPendente | null
  /**
   * uids dos chefes ja derrotados NESTA sessao do cliente (21/10/2026). Uma
   * resposta atrasada do servidor pode trazer como `pendente` o chefe de uma
   * sala que o cliente ja passou; sem esta lista ele era recriado na sala nova.
   * Nao zera na troca de sala de proposito.
   */
  chefesDerrotados?: string[]
  /**
   * O jogador ja fechou este estagio alguma vez? (PH-428)
   *
   * Calculado UMA VEZ em `buildMapWorld`, a partir do progresso do jogador, e
   * nao perguntado a cada tick: `protetorDaSala` e chamada tambem pelo
   * renderer e pelo desenho de sprite, que nao tem o estado do jogador em
   * maos. Um flag no mundo deixa a pergunta pura onde ela precisa ser pura e
   * respondida onde ela precisa ser verdadeira.
   *
   * Efemero como `protetorResolvido`: o servidor reconstroi o mundo a cada
   * flush e recalcula.
   */
  estagioJaLimpo: boolean
  /**
   * O mapId do estagio pra onde a hunt deve ir assim que o estagio fechar
   * (PH-428), ou `null` pra repetir o mesmo.
   *
   * PEDIDO, E NAO ACAO. Trocar de estagio e trocar de HUNT — abre sessao nova
   * no servidor, com gate de entrada e heranca de sala —, e nada disso cabe
   * dentro de um tick sincrono do motor. O motor deixa o pedido no mundo e
   * quem executa e o laco do jogo, que pode esperar a resposta.
   *
   * Efemero, e so o cliente le. O servidor NAO avanca o estagio sozinho: ele
   * simula a hunt que a sessao aponta, e a sessao so muda quando o cliente
   * pede.
   */
  avancarParaEstagio: string | null
  /**
   * Ha quantos segundos cada uma das derrotas recentes do jogador aconteceu
   * (PH-493) — o contador do "Recuar se perder".
   *
   * IDADE, e nao carimbo de relogio. O motor nao tem relogio de parede: ele
   * anda por `dt`, e o mesmo `stepWorld` roda ao vivo, no catch-up de aba
   * oculta e no resim do servidor, em passos de tamanho diferente. Guardar
   * `Date.now()` faria a janela de 15s medir tempo REAL numa simulacao que pode
   * ter avancado 200 segundos de jogo num unico laco.
   *
   * EFEMERO, e isso e limitacao conhecida e aceita: o mundo e reconstruido a
   * cada janela de flush (~30s) e a lista nasce vazia. Uma sequencia de tres
   * derrotas partida ao meio por um flush nao dispara o recuo. Persistir isso
   * custaria coluna nova em `players` — a linha mais quente do banco — pra uma
   * automacao de conveniencia; o caso que o dono descreveu (o POKE morrendo em
   * laco, sem progresso) dispara de novo em 15 segundos de qualquer forma.
   */
  desmaiosRecentes: number[]
  /**
   * PH-301: ha quantos segundos o protetor esta ENGAJADO sem perder um ponto
   * de HP. Zera a cada ponto de dano e a cada troca de protetor; ao passar de
   * `PROTETOR_SEM_DANO_LIMITE` (simulation.ts) o protetor e trocado por outro.
   *
   * Existe porque "a sala nao avanca" nao tem sintoma nenhum: o POKE fica
   * batendo, o HP nao cai, e nada no jogo denuncia. Medido em bancada — um
   * Charmander monotipo de FOGO contra um Ponyta com Flash Fire deixou o
   * `hp_atual` do protetor parado em 46 por janela apos janela, sem fim.
   *
   * Efemero como `protetorResolvido` e pelo mesmo motivo (a autoridade
   * reconstroi o mundo por janela), e por isso o limite e MENOR que a janela de
   * flush: ele precisa caber inteiro dentro de uma.
   */
  protetorSemDanoSegundos: number
  /** Quantas vezes o chefe desta sala fugiu do impasse (PH-301) — entra na semente do proximo. */
  protetorTrocas?: number
  /**
   * Contagem regressiva "Entrando em nova area" (ver
   * engine/systems/salaSystem.ts#registrarAbate/aplicarTransicaoDeSala).
   * Nao nulo == quota de abates da sala atual ja fechou e o jogo esta
   * congelado ate a proxima sala entrar. Efemero de proposito, igual
   * `clima`: nao precisa atravessar reconstrucao de mundo por janela do
   * servidor — se um flush cortar bem no meio dela, a proxima janela so
   * reincide o gatilho no abate seguinte, autocurativo.
   */
  salaCountdownRemaining: number | null
  /** Sala ja sorteada (o "carregamento" adiantado) esperando a contagem
   *  regressiva zerar pra virar `sala` de verdade. */
  salaPendente: SalaAtiva | null
  /**
   * Quem decide a proxima sala e o SERVIDOR — ligado pelo cliente quando ha
   * sessao de hunt aberta (engine/controller.ts#enterMap).
   *
   * Com isto ligado, `registrarAbate` conta o abate e NAO sorteia: a sala
   * seguinte chega no flush, por `reconciliarSalaDaAutoridade`. Desligado (jogo
   * sem servidor, e a propria simulacao do servidor) o sorteio local vale, que e
   * o comportamento de sempre.
   *
   * Efemero como `salaCountdownRemaining`: nao atravessa reconstrucao de mundo
   * por janela — quem reconstroi do lado do servidor e a autoridade, e la ele e
   * false por definicao.
   */
  salaSobAutoridade: boolean
  /**
   * So a demo do visitante (features/demo) escreve: multiplica a chance de
   * captura. O servidor constroi o proprio mundo e nunca tem este campo.
   */
  capturaFacilitada?: number
  /** So a demo: nestes niveis para a EXP, porque a conta so recebe ate eles. */
  tetoDeNivel?: { poke: number; treinador: number }
  /**
   * Segundos de SILENCIO da autoridade com a quota da sala fechada (PH-271).
   * Estourando ESPERA_MAXIMA_PELA_AUTORIDADE, a predicao local volta a valer.
   *
   * Silencio, e nao "tempo desde que a quota fechou": QUALQUER resposta da
   * autoridade zera este relogio, mesmo trazendo a mesma sala pela centesima
   * vez. Servidor que responde esta vivo, e servidor vivo e o dono da sala —
   * ele pode estar legitimamente parado na mesma sala por minutos matando o
   * protetor dela. Contar o tempo em vez do silencio era o que fazia o
   * sub-bioma trocar sozinho na tela. Ver
   * salaSystem.ts#garantirTransicaoDeQuotaFechada.
   *
   * Zera tambem em toda troca de sala e enquanto a quota estiver aberta.
   */
  salaEsperaDaAutoridade: number
  /**
   * A sala em vigor saiu do FALLBACK local (a espera acima estourou), e nao da
   * autoridade — ou seja, e palpite que o servidor ainda nao confirmou.
   *
   * Serve pra duas coisas em `salaSystem.ts`, e as duas existem pro mesmo bug:
   * sem elas a predicao passava a frente do servidor pra sempre.
   *
   *  - `reconciliarSalaDaAutoridade` aceita a sala do servidor mesmo em posicao
   *    ANTERIOR enquanto isto estiver ligado. Sem isso, a protecao
   *    anti-regressao (escrita pro caso legitimo de flush atrasado) descartava
   *    todas as salas do servidor dali pra frente.
   *  - `garantirTransicaoDeQuotaFechada` nao arma uma SEGUNDA transicao local
   *    enquanto a primeira nao foi confirmada: o fallback vale por uma sala de
   *    adiantamento, nao por um trilho paralelo.
   *
   * Efemero como os vizinhos: no servidor `salaSobAutoridade` e false e nada
   * aqui e escrito.
   */
  salaPredita: boolean
  // Toda aleatoriedade da simulacao sai daqui. Ver core/rng.ts pro porque e
  // pros limites (isto torna a SEQUENCIA DE SORTEIOS reproduzivel; nao promete
  // replay bit-a-bit de coordenadas entre engines diferentes).
  rng: Rng
  /**
   * A semente da SESSAO, guardada alem do `rng` (PH-140).
   *
   * `rng.state` nao serve pra isso: ele avanca a cada sorteio, entao nao
   * identifica a sessao. Quem precisa de um sorteio DERIVADO e estavel — o
   * clima de ambiente, que tem que dar o mesmo resultado em toda reconstrucao
   * de mundo — parte daqui, via `deriveRng` (ver systems/climaAmbiente.ts).
   *
   * Atravessa a reconstrucao junto com `rng`/`counters` (SequenciaDeSorteio).
   */
  seed: number
  counters: WorldCounters
  // Combate no PIOR CASO, usado so pelo farm offline: variacao de dano no
  // minimo e zero critico. Regra do usuario — offline nunca pode render mais
  // que jogar de verdade.
  //
  // Cobre a RESOLUCAO do combate, e nao o spawn: as duas alavancas aqui so
  // fazem matar mais devagar, entao o resultado e monotonicamente menor. Fixar
  // tambem qual inimigo aparece parecia pessimismo e nao era — ver a nota em
  // simulation.ts#spawnEnemyAt, onde isso deixava a mochila com centenas de
  // copias de uma unica especie e ainda capturava MAIS que o jogo ao vivo.
  //
  // Vive no WorldState (e nao num parametro solto) porque o combate decide no
  // meio de um respawn, longe de quem iniciou a simulacao.
  pessimista: boolean
  // Ver `Clima` acima. `null` = ceu limpo (default). Volatil como
  // estagios/statusVolatil: nao atravessa reconstrucao de mundo (novoMundo
  // nao herda `clima` do `carry`), entao um flush do servidor limpa o clima
  // igual limpa estagio de atributo.
  clima: Clima | null
  /**
   * Progresso de "Especialidades" (PH-198) — bonus de dano/defesa por tipo
   * elemental do JOGADOR (nunca do inimigo, ver combatSystem.ts#computeDamage,
   * que so aplica quando `entity.kind === 'player'`). `null` = sem bonus
   * nenhum (equivalente a todo tipo no nivel 0).
   *
   * Preenchido em `buildMapWorld`/`buildHospitalWorld` a partir de
   * `gameState.especialidades` no momento da construcao do mundo — nao e
   * relido a cada tick. Igual a `pessimista`, um upgrade comprado no meio de
   * uma janela de combate so vale na PROXIMA reconstrucao de mundo (proximo
   * flush/entrada de mapa), nunca no meio dela.
   */
  especialidadeNiveis: EspecialidadeNiveis | null
  /** Talentos de Profissao em numeros. Ausente = nenhum (PvP, ginasio, jogo sem talento). */
  profissao?: EfeitosDeProfissao | null
  /** Feitos de Especialidade contados nesta simulacao (engine/feitos.ts). */
  feitos?: Record<string, number>
  /**
   * O clima do LUGAR — o que a sala tem quando nenhum golpe esta em campo
   * (PH-140).
   *
   * Separado de `clima` (o efetivo) porque as duas coisas tem donos
   * diferentes: `clima` muda com Rain Dance e volta ao normal quando ele
   * expira, e o "normal" e ISTO. Sem guardar, cada ponto que hoje limpa o
   * clima (fim de batalha, expiracao do golpe) precisaria saber re-sortear —
   * e sob autoridade ele nao PODE, porque o cliente nao tem a semente.
   *
   * Quem preenche:
   *  - jogo local: derivado de `(seed, sala)` na construcao do mundo;
   *  - com servidor: vem pronto no flush, junto da sala autoritativa.
   */
  climaAmbiente: Clima | null
  /**
   * Estado do LURE neste tick — ver `EstadoDeLure`. `null` = lure inativo, e ai
   * o movimento e exatamente o de sempre.
   */
  lure: EstadoDeLure | null
  /**
   * PH-540: arena de duelo (PvP/Modo Duelo) rodando no motor do modo livre.
   * Presente = `stepWorld` delega pra `stepArena` e nada e creditado. Ver
   * engine/arena.ts.
   */
  arena: import('./arena').EstadoDaArena | null
  // Ver `EnemyHazards` acima. Ausente = nenhuma armadilha plantada ainda.
  // MESMO DESVIO que `clima`: nao atravessa reconstrucao de mundo (fora do
  // `ProgressoDaSessao` que `sala`/`sequenceIndex` usam pra sobreviver ao
  // flush do servidor) — plantar Spikes vale so dentro da MESMA janela de
  // simulacao. Se a persistencia entre flushes vier a importar, precisa
  // entrar em `ProgressoDaSessao` (engine/simulation.ts) explicitamente.
  enemyHazards?: EnemyHazards
}
