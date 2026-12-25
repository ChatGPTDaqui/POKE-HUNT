// Barra de golpes do POKE em campo. Icone do TIPO elemental sobre fundo na cor
// do mesmo tipo, borda na cor da CATEGORIA (fisico/especial), bolinha verde =
// AOE, faixa inferior com o dano base, cortina preta subindo de baixo =
// recarga, faixa OFF no topo = desligado.
//
// PRONTO NAO TEM SINAL PROPRIO, e isso e a decisao (PH-374): num idle de
// recarga curta o estado normal dos quatro slots e "pronto", entao o anel
// branco que existia aqui acendia em quase todos, quase sempre. Quem carrega o
// estado e a AUSENCIA de cortina.
//
// O icone substituiu o rotulo de 3 letras do nome do golpe. Tradeoff assumido:
// dois golpes do mesmo tipo passam a ficar visualmente iguais no slot — o que
// os separa agora e o dano na faixa de baixo e o tooltip. Em troca, a barra
// deixou de ser uma fileira de siglas ("EMB", "FLA", "SCR") e passou a dizer o
// elemento de relance. O rotulo continua existindo como fallback pra tipo sem
// arte (ver data/abilityIcons.ts).
//
// Duplo-clique num slot liga/desliga o golpe pra selecao automatica da IA
// (combatSystem#pickAbility filtra contra `poke.disabledAbilities`) — pedido
// explicito do usuario, util principalmente pra optar por nao usar
// self-destruct, mas funciona como on/off geral por golpe.
//
// Cooldown vem do `WorldEntity` (worldStore), nao do PokeInstance salvo: e
// estado de combate ao vivo, atualizado a cada tick.
import { getAbility, type Ability } from '@/data/abilities'
import { golpesUtilizaveis } from '@/data/activeAbilities'
import { SPECIES, type PokeInstance } from '@/data/pokes'
import { resolveAbilityCategory } from '@/data/abilityCategory'
import { abilityIconUrl } from '@/data/abilityIcons'
import { moveIconUrl } from '@/data/moveIcons'
import { colorForType } from '@/data/typeColors'
import { controller } from '@/engine/controller'
import { cooldownProprio } from '@/engine/entity'
import { ppDeCuraRestante } from '@/engine/ppDeCura'
import { cooldownTotalDoGolpe, recargaEfetivaDoGolpe } from '@/engine/systems/combatSystem'
import { useWorldStore } from '@/stores/worldStore'
import { useWorldAmostrado } from '@/hooks/useWorldAmostrado'
import { useDeviceMode } from '@/stores/uiStore'
import { AbilityTooltip, descricaoDoGolpe } from '@/components/shared/AbilityTooltip'
import { Explicacao, Palavra } from '@/components/shared/Explicacao'
import { verbeteDoTipoDoGolpe, type VerbeteId } from '@/data/glossario'
import { Sheet } from '@/components/game/Sheet'
import { GameButton } from '@/components/game/controls'
import { BotaoTatica } from './BotaoTatica'
import { AOE_RADIUS, DANO_SEM_PODER_BASE, TURNO_SEGUNDOS } from '@/data/abilities'
import { AVISO_DANO_POR_REGRA_PROPRIA } from '@/data/moveDescriptions'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const CATEGORY_BORDER: Record<string, string> = {
  physical: 'var(--color-cat-physical)',
  special: 'var(--color-cat-special)',
  // BUG REAL CORRIGIDO: a barra so mostrava golpe com dano (`isDamagingAbility`
  // filtrava golpe de status fora). Jogador que escolhia um golpe de status
  // como um dos 4 ativos (aba Golpes, PokeStatDetail) via a selecao "sumir" da
  // barra — sem icone, sem slot, nada dizendo que o golpe estava mesmo ativo.
  // A IA (combatSystem#pickAbility) sempre considerou golpe de status pra
  // selecao; so a barra que nao mostrava.
  status: 'var(--color-n500)',
}

function shortLabel(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 3)
}

/**
 * Sigla do golpe pro desempate de slots do MESMO tipo (PH-193, item 6).
 *
 * Nao reusa `shortLabel`: aquele quebra so em espaco, e nome com hifen —
 * "Lanca-Chamas" — vira uma letra so. Com dois golpes Fire de nome hifenizado o
 * "desempate" empatava. Aqui o hifen tambem separa palavra, e nome de palavra
 * unica cai pras tres primeiras letras em vez de uma inicial solitaria.
 *
 * Nao garante unicidade absoluta (dois golpes "Lab..." do mesmo tipo ainda
 * colidiriam). Nao vale complicar por isso: o criterio e ser distinguivel, e o
 * tooltip/ficha continuam sendo a resposta exata.
 *
 * PH-294: SO LETRA E DIGITO contam como palavra. Enquanto o corte era
 * `[\s-]+`, o golpe AoE por tipo — "Explosao Elemental (FIRE)" — quebrava em
 * tres pedacos e a inicial do terceiro era o PARENTESE: a barra mostrava
 * "EE(". Nao era caso raro — toda especie recebe o AoE do proprio tipo
 * (`typedAoeMoves`), entao qualquer POKE com outro golpe do mesmo tipo caia
 * nisso, incluindo o Charmeleon de tres golpes Fire que motivou a sigla.
 *
 * Descartar o "(FIRE)" tambem e certo pelo conteudo: o TIPO ja e o icone do
 * slot, e repeti-lo na sigla gastaria a unica informacao que ela tem a dar.
 */
export function siglaDoGolpe(name: string): string {
  // O trecho entre parenteses sai ANTES do corte, e nao vira palavra. Ele so
  // aparece no AoE por tipo, onde carrega o TIPO — que ja e o icone do slot. Um
  // "F" de FIRE na sigla nao distingue nada (cada POKE tem UM AoE, o do proprio
  // tipo) e gastaria um terco do espaco repetindo o que o icone diz.
  const semParenteses = name.replace(/\([^)]*\)/g, ' ')
  const palavras = semParenteses.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  if (palavras.length >= 2) return palavras.map((p) => p[0]).join('').toUpperCase().slice(0, 3)
  // Sem nenhuma palavra (nome so de pontuacao) devolve vazio em vez de repetir
  // a pontuacao: nao existe golpe assim no catalogo, e o teste varre o catalogo
  // inteiro pra garantir — mas a alternativa era mostrar "!!!" na barra.
  return (palavras[0] ?? '').slice(0, 3).toUpperCase()
}

// Tamanho do slot por regime de largura. Duas coisas acontecem aqui:
//
// 1. O padrao caiu de 3.4em pra 2.6em (pedido explicito: icones menores).
// 2. Ele encolhe mais em tela estreita.
//
// O ESTREITO SUBIU DE 2.05em PRA 2.75em (PH-374), e o motivo e que a premissa
// do encolhimento nao existe mais.
//
// A regra 2 foi calibrada quando "o numero de slots cresce com o nivel do POKE"
// e uma fileira de OITO quebrava em duas linhas no celular, inflando o rodape
// que o chat e o botao Auto medem. Hoje sao no maximo
// `MAX_ACTIVE_ABILITIES = 4` (data/activeAbilities.ts): a fileira nao tem como
// crescer, e o slot continuava pagando por um problema aposentado.
//
// O que os 2.05em custavam, medido em 390px (1em = 16px, piso do clamp da
// `.hud-root`) num slot de 32,8px:
//
//   faixa de dano no rodape       15,5px   47% do slot
//   sigla de tipo repetido / OFF  11,5px   35% do slot
//   sobra pro icone do elemento    5,8px   18% do slot
//
// Ou seja: o icone sumia justamente no caso em que ele decide alguma coisa —
// dois golpes do mesmo tipo, que e quando a sigla acende. E o alvo de toque
// ficava em 38,8px de LARGURA (32,8 + 2x3 de `--alvo-folga-x`), abaixo dos 44px
// que a propria `.alvo-toque` do index.css declara como piso.
//
// A folga estava la o tempo todo: em 320px, descontando zoom, botao Auto e
// vaos, sobram ~220px pra fileira; 4 slots de 2.75em (44px) usam 197,6px.
// Junto com o `leading` apertado das faixas (abaixo), o texto cai de 82% pra
// ~51% do slot.
const TAMANHO_SLOT = { largo: '2.6em', medio: '2.35em', estreito: '2.75em' } as const
const TAMANHO_ROTULO = { largo: '.8em', medio: '.75em', estreito: '.68em' } as const

/** `emPe`: a fileira única do celular (components/celular). Os slots ocupam as
 * colunas da grade de quem chama, e o relógio do turno vira um fio em cima deles. */
export function AbilityHud({ emPe = false }: { emPe?: boolean } = {}) {
  const player = useWorldAmostrado((s) => s.player, (p) => p?.poke.uid)
  // Clima entra na conta da recarga por causa de Chlorophyll/Swift Swim/Sand
  // Rush, que DOBRAM a Velocidade — sem ele a barra do HUD contaria mais devagar
  // que o combate de verdade.
  const clima = useWorldStore((s) => s.clima?.tipo ?? null)
  const { mode, coarse } = useDeviceMode()
  // No dedo NAO existe hover, e o tooltip do golpe (a unica fonte de dano,
  // precisao, recarga e descricao) simplesmente nunca abria — informacao
  // inalcancavel, sem nenhum sinal de que existia. No toque o slot abre um
  // sheet com o mesmo conteudo, que tambem hospeda o liga/desliga: o
  // duplo-clique que fazia isso e um gesto que o celular usa pra zoom.
  const [detalhe, setDetalhe] = useState<Ability | null>(null)

  const poke = player?.poke ?? null
  if (!poke) return null

  const regime = mode === 'compacto' ? 'estreito' : mode === 'deitado' ? 'medio' : 'largo'
  const lado = emPe ? '100%' : TAMANHO_SLOT[regime]
  const fonteRotulo = emPe ? '15px' : TAMANHO_ROTULO[regime]

  const disabled = poke.disabledAbilities || {}
  // EXATAMENTE os slots escolhidos, no maximo 4 — a mesma funcao que
  // `combatSystem#pickAbility` le, entao a barra nunca mostra golpe que a IA
  // nao pode usar nem esconde um que ela pode.
  //
  // O Ataque Basico deixou de ser anexado no fim: desde 2026-08-18 ele so
  // aparece se o jogador tiver gasto um slot nele (ver data/activeAbilities.ts).
  // Enquanto ele era anexo, a barra mostrava 5 ou 6 icones e a tela de Golpes
  // dizia "4/4" logo ao lado.
  const abilities = golpesUtilizaveis(poke, SPECIES[poke.speciesId], false)
    .map((id) => getAbility(id))
    .filter((a): a is Ability => a != null)

  // POKE SEM NENHUM GOLPE PRA USAR: a unica coisa na tela que denuncia isso.
  //
  // Desde 2026-08-18 o Ataque Basico ocupa slot e o fallback escondido saiu do
  // caminho do jogador (`combatSystem#pickAbility` devolve `null` — o
  // `tentarAtaqueBasico` e exclusivo do selvagem). Ficar sem golpe continua
  // sendo escolha permitida, mas o POKE simplesmente para de atacar, e antes
  // disto a barra devolvia `null`: campo vazio, POKE parado, zero explicacao.
  // Le como jogo travado, e nao como consequencia de dois cliques na tela de
  // golpes.
  //
  // DOIS caminhos chegam no mesmo lugar, e por isso o aviso nao pode olhar so
  // pra contagem de slots:
  //
  //  - slots vazios (desmarcou os 4 em `MovesetTable`);
  //  - slots cheios e TODOS desligados (duplo clique/sheet aqui na barra grava
  //    `disabledAbilities`) — esse caso nem aparecia na contagem "4/4" da tela
  //    de golpes, porque o slot continua ocupado.
  const semGolpeUtilizavel = abilities.every((ability) => disabled[ability.id])

  return (
    <div className={emPe ? 'contents' : 'pointer-events-auto flex flex-col items-center gap-[.35em]'}>
      {semGolpeUtilizavel && (
        <div
          role="status"
          className={cn(emPe && 'celular-sem-golpe', 'vidro flex items-center gap-[.4em] rounded-full border border-bad/50 px-[.7em] py-[.25em] text-[.78em] text-bad')}
        >
          <span aria-hidden>⚠</span>
          <span>
            {abilities.length === 0
              ? 'Sem golpe escolhido — seu POKE não ataca.'
              : 'Todos os golpes desligados — seu POKE não ataca.'}
          </span>
        </div>
      )}
      <div className={emPe ? 'contents' : 'journey-ability-row'}>
      {emPe && abilities.length > 0 && <TurnoEmFio restante={player?.globalCooldown ?? 0} />}
      {!emPe && abilities.length > 0 && (
        // No celular os dois empilham: lado a lado, o 4o golpe caia de linha em 390px.
        <div className="journey-turno-e-tatica">
          <RelogioDoTurno restante={player?.globalCooldown ?? 0} />
          <BotaoTatica golpes={abilities.filter((a) => !disabled[a.id])} />
        </div>
      )}
      <div className={emPe ? 'contents' : 'journey-ability-slots'}>
      {abilities.map((ability) => {
        // DESEMPATE SO QUANDO HA EMPATE (PH-193, item 6). O cabecalho deste
        // arquivo assume o tradeoff de trocar o rotulo pelo icone do tipo; o
        // que ele nao previu e que o pior caso — Charmeleon com tres golpes
        // Fire — e comum, e ali a barra vira tres quadrados laranja iguais,
        // separados so pelo dano da faixa de baixo.
        //
        // A sigla so aparece nos slots cujo tipo se repete NESTA barra. Com
        // quatro tipos diferentes nada muda, que e o caso comum e onde gastar
        // pixel com texto seria regressao.
        const tipoRepetido = abilities.filter((a) => a.type === ability.type).length > 1
        const isOff = Boolean(disabled[ability.id])
        // A recarga DESTE golpe e a recarga cheia dele pra este POKE (ja com a
        // Velocidade), que e o denominador da cortina. O turno global nao entra
        // aqui: ele e igual nos quatro slots e mora no `RelogioDoTurno`.
        const cdProprio = player ? cooldownProprio(player, ability.id) : 0
        const cdTotal = player ? cooldownTotalDoGolpe(player, ability, clima) : 0
        const ppCura = player ? ppDeCuraRestante(player, ability) : null
        const semPp = ppCura === 0
        // Fracao JA RECARREGADA deste golpe. 1 = pronto. `cdTotal` pode ser 0
        // (golpe sem cooldown no catalogo) — nesse caso a barra fica cheia em
        // vez de dividir por zero.
        const fracaoPronta = cdTotal > 0 ? Math.max(0, Math.min(1, 1 - cdProprio / cdTotal)) : 1
        const borderColor = CATEGORY_BORDER[resolveAbilityCategory(ability, poke)] || CATEGORY_BORDER.physical
        // Arte propria do golpe (ilustracao cheia, sem fundo preto) quando existe;
        // senao o icone do tipo (pixel-art que precisa de `screen`).
        const iconeDoGolpe = moveIconUrl(ability.id)
        const icone = iconeDoGolpe ?? abilityIconUrl(ability.type)

        return (
          <EnvolucroSlot
            key={ability.id}
            ability={ability}
            poke={poke}
            coarse={coarse}
            desligado={isOff}
            onAbrirDetalhe={() => setDetalhe(ability)}
          >
          <div
            // PH-165: o `title=` nativo que dizia "duplo clique desliga da
            // rotacao" saiu daqui. Ele so valia no ponteiro fino (era ele mesmo
            // que se anulava no `coarse`), e a dica agora vai na BOLHA do golpe,
            // que abre no mesmo hover e num lugar onde o jogador ja esta lendo o
            // resto do golpe. No dedo o caminho continua sendo a ficha, que tem
            // o botao "Ligar/Desligar na rotacao" escrito.
            onDoubleClick={coarse ? undefined : () => controller.toggleAbility(poke.uid, ability.id)}
            // SEM ANEL DE "PRONTO" (PH-374). Ele era
            // `ready && shadow-[0_0_0_2px_rgba(255,255,255,.85)]`, aceso em todo
            // slot fora de recarga.
            //
            // Num idle de recarga curta o estado normal dos (no maximo) quatro
            // slots e justamente "pronto": o anel valia pro caso COMUM, e
            // destaque que vale pro caso comum nao destaca — vira moldura, e o
            // jogador para de ler. Pior, era a coisa mais brilhante do rodape,
            // gastando o recurso visual mais caro da tela na informacao menos
            // util.
            //
            // Nenhum estado ficou sem sinal: recarga continua na cortina que
            // sobe de baixo (que le de relance qual golpe sai antes) mais o
            // numero de segundos, e desligado continua na faixa `OFF` mais a
            // dessaturacao do icone.
            className="relative flex cursor-pointer items-center justify-center rounded-[.5em] select-none"
            style={{
              width: lado,
              height: lado,
              background: colorForType(ability.type),
              // Borda proporcional ao slot: em `.28em` fixos ela comia metade do
              // icone no tamanho estreito.
              border: `.2em solid ${borderColor}`,
            }}
          >
            {icone ? (
              // Duas coisas resolvem o "preto ao redor do icone", e so a
              // primeira e `object-fit`:
              //
              // 1. `object-cover` + `h/w-full` faz a arte PREENCHER o slot. Na
              //    versao anterior ela ocupava 78% com `object-contain`, e
              //    sobrava um anel da cor do tipo entre a arte e a borda de
              //    categoria.
              // 2. `mix-blend-mode: screen` apaga o PRETO DA PROPRIA ARTE.
              //    Os icones do repositorio de origem nao tem transparencia:
              //    sao ladrilhos 32x32 com fundo preto opaco, entao nenhum
              //    `object-fit` daria conta — o preto esta dentro do PNG. No
              //    modo `screen`, pixel preto vira neutro (deixa passar o que
              //    esta atras) e so o desenho fica, sobre a cor do tipo que ja
              //    e o fundo do slot.
              //
              // `pixelated` porque a arte e 32x32 desenhada pra ser vista
              // grande; suavizar borraria a pixel-art.
              //
              // BUG REAL CORRIGIDO: golpe desligado (Ataque Basico e o AOE de
              // Nivel 50 sao os dois que o jogador realmente desliga, ja que os
              // 4 escolhidos raramente saem de rotacao) ficava com o icone
              // ILEGIVEL — o overlay "OFF" antigo era `bg-black/75` cobrindo o
              // slot inteiro por CIMA da imagem, sobrando so 25% de opacidade
              // do desenho original por baixo de um preto quase solido. Na
              // pratica o jogador via um quadrado preto com "OFF" escrito, sem
              // nenhuma pista de qual golpe era aquele. Agora o desligamento
              // dessatura e escurece o PROPRIO icone (`grayscale` +
              // `opacity-40`) em vez de tapa-lo com uma camada opaca — o
              // desenho continua reconhecivel, so visivelmente "apagado".
              <img
                src={icone}
                alt=""
                aria-hidden
                draggable={false}
                className={cn(
                  'pointer-events-none h-full w-full object-cover',
                  (isOff || semPp) && 'grayscale opacity-40',
                )}
                style={
                  iconeDoGolpe ? undefined : { imageRendering: 'pixelated', mixBlendMode: 'screen' }
                }
              />
            ) : (
              <span
                className={cn('font-mono font-bold text-white', isOff && 'opacity-40')}
                style={{ fontSize: fonteRotulo, textShadow: '0 1px 3px rgba(0,0,0,.8)' }}
              >
                {shortLabel(ability.name)}
              </span>
            )}

            {ability.target === 'aoe' && (
              <span className="absolute -top-[.3em] -right-[.3em] h-[.8em] w-[.8em] rounded-full border border-[#052e16] bg-[#4ade80]" />
            )}

            {/* CORTINA DE RECARGA DO PROPRIO GOLPE: sobe de baixo pra cima na
                proporcao do que falta. Diferente do numero, ela le de relance —
                quatro slots com alturas diferentes dizem na hora qual esta mais
                perto de sair. */}
            {cdProprio > 0 && !isOff && (
              <span
                className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] rounded-b-[.32em] bg-black/55 transition-[height] duration-100 ease-linear motion-reduce:transition-none"
                style={{ height: `${(1 - fracaoPronta) * 100}%` }}
              />
            )}

            {cdProprio > 0 && !isOff && (
              // So a recarga DESTE golpe. O turno tem o proprio relogio
              // (`RelogioDoTurno`): misturar os dois fazia o numero mudar de
              // significado no meio da contagem.
              <span
                className="absolute inset-0 z-[1] flex items-center justify-center rounded-[.32em] font-bold text-white tabular-nums"
                style={{ fontSize: fonteRotulo, textShadow: '0 1px 2px #000, 0 0 3px #000' }}
              >
                {cdProprio < 10 ? cdProprio.toFixed(1) : Math.ceil(cdProprio)}
              </span>
            )}
            {tipoRepetido && !isOff && (
              // Mesma faixa de topo do `OFF`, e por isso ela so aparece com o
              // golpe ligado: os dois nunca disputam o mesmo lugar, e entre
              // "este golpe esta desligado" e "este e o Lanca-Chamas, nao a
              // Labareda", o estado ganha.
              <span
                // `leading-[1.1]` (PH-374): a faixa herdava o `line-height: 1.35`
                // da `.hud-root`, entao 8,9px de fonte viravam 12,1px de faixa
                // opaca. As tres faixas do slot usam o mesmo aperto — juntas
                // elas cobriam 82% de um slot de 32,8px no celular.
                className="pointer-events-none absolute inset-x-0 top-0 z-[2] rounded-t-[.32em] bg-black/70 text-center font-bold leading-[1.1] tracking-[.06em] text-[#e5e5e5]"
                style={{ fontSize: `calc(${fonteRotulo} * .78)` }}
              >
                {siglaDoGolpe(ability.name)}
              </span>
            )}
            {isOff && (
              // Faixa no rodape, nao cobertura total: o icone dessaturado (ver
              // acima) e quem carrega a informacao de QUAL golpe esta desligado
              // agora; este rotulo so confirma o estado, mesmo padrao visual da
              // faixa de dano logo abaixo dele (que continua por cima, z-[2]).
              <span
                className="absolute inset-x-0 top-0 rounded-t-[.32em] bg-black/70 text-center leading-[1.1] tracking-[.08em] text-n300"
                style={{ fontSize: `calc(${fonteRotulo} * .78)` }}
              >
                OFF
              </span>
            )}

            {/* z-[2] pra faixa de dano continuar legivel POR CIMA do overlay de
                cooldown, que cobre o slot inteiro. */}
            <span data-poder="" className="absolute inset-x-0 bottom-0 z-[2] rounded-b-[.32em] bg-black/70 text-center text-[.72em] leading-[1.1] text-[#e5e5e5]">
              {/* Golpe de cura mostra o PP que resta contra o alvo atual (19/10/2026). */}
              {ppCura != null ? `${ppCura}/${ability.pp}` : ability.power > 0 ? ability.power : '—'}
            </span>
          </div>
          </EnvolucroSlot>
        )
      })}
      </div>
      {emPe && <BotaoTatica emPe golpes={abilities.filter((a) => !disabled[a.id])} />}
      </div>

      {detalhe && (
        <SheetDoGolpe
          ability={detalhe}
          poke={poke}
          desligado={Boolean(disabled[detalhe.id])}
          onClose={() => setDetalhe(null)}
        />
      )}
    </div>
  )
}

/**
 * O turno do POKE, separado da recarga de cada golpe: um anel pequeno que enche
 * ate a vez de agir. Cheio = pode atacar.
 */
function RelogioDoTurno({ restante }: { restante: number }) {
  const falta = Math.max(0, Math.min(1, restante / TURNO_SEGUNDOS))
  const pronto = falta === 0
  return (
    <Explicacao
      className="journey-turn-clock"
      rotulo="Turno"
      conteudo={`Turno: depois de usar um golpe, o POKE espera ${TURNO_SEGUNDOS}s para agir de novo. O número em cada golpe é a recarga só dele.`}
    >
      <svg viewBox="0 0 24 24" aria-hidden data-pronto={pronto || undefined}>
        <circle cx="12" cy="12" r="9" className="trilho" />
        <circle cx="12" cy="12" r="9" className="arco" pathLength={1} strokeDasharray={`${1 - falta} 1`} />
        <path d="M12 7.5V12l3 2" className="ponteiro" />
      </svg>
    </Explicacao>
  )
}

/** O mesmo turno, no celular em pé: enche da esquerda para a direita. */
function TurnoEmFio({ restante }: { restante: number }) {
  const falta = Math.max(0, Math.min(1, restante / TURNO_SEGUNDOS))
  return <span aria-hidden className="celular-turno"><i data-pronto={falta === 0 || undefined} style={{ width: `${(1 - falta) * 100}%` }} /></span>
}

/**
 * Tooltip no mouse, toque no dedo. Sao dois caminhos porque o gesto e outro:
 * hover nao existe no celular, e um tooltip preso ao toque fica aberto sem
 * nada que o feche.
 */
function EnvolucroSlot({
  ability, poke, coarse, desligado, onAbrirDetalhe, children,
}: {
  ability: Ability
  poke: PokeInstance
  coarse: boolean
  desligado: boolean
  onAbrirDetalhe: () => void
  children: ReactNode
}) {
  // O slot e um `button` NOS DOIS regimes: como `div` ele nao existia pro
  // teclado nem pro leitor de tela, e quem nao usa mouse nao tinha caminho
  // nenhum ate dano, precisao e recarga.
  //
  // Quem abre a ficha muda com o meio, e por isso o `event.detail`: o clique de
  // MOUSE nao pode abrir nada, senao o duplo clique que liga/desliga o golpe
  // abriria a ficha duas vezes no caminho. `detail === 0` e o clique vindo do
  // TECLADO (Enter/Espaco) — esse abre, e e o unico jeito de o teclado chegar
  // na informacao que o mouse pega no hover.
  const botao = (
    <button
      type="button"
      data-keep-open
      aria-label={`Detalhes de ${ability.name}`}
      onClick={(e) => {
        if (coarse || e.detail === 0) onAbrirDetalhe()
      }}
      // O tamanho do slot e calibrado com a fileira (8 golpes tem que caber numa
      // linha), entao ele nao estica no toque — cresce so a area, ver
      // `.alvo-estendido`.
      className="alvo-estendido relative cursor-pointer p-0 font-[inherit]"
      style={{ '--alvo-folga': '-6px', '--alvo-folga-x': '-3px' } as CSSProperties}
    >
      {children}
    </button>
  )
  if (!coarse) {
    return <AbilityTooltip ability={ability} poke={poke} desligado={desligado}>{botao}</AbilityTooltip>
  }
  return botao
}

const ROTULO_CATEGORIA: Record<string, string> = {
  physical: 'Físico', special: 'Especial', status: 'Status',
}

function SheetDoGolpe({
  ability, poke, desligado, onClose,
}: {
  ability: Ability
  poke: PokeInstance
  desligado: boolean
  onClose: () => void
}) {
  const categoria = resolveAbilityCategory(ability, poke)
  return (
    <Sheet appearance="journey" winKey="golpe" snap="conteudo" zIndex={33} onClose={onClose} title={ability.name}>
      <div className="flex flex-col gap-[.7em]">
        <div className="flex flex-wrap items-center gap-[.4em]">
          <Palavra
            verbete={verbeteDoTipoDoGolpe(ability.type)}
            className="no-underline"
          >
            <span
              className="rounded-[.4em] px-[.5em] py-[.1em] text-[.8em] text-white"
              style={{ background: colorForType(ability.type) }}
            >
              {ability.type}
            </span>
          </Palavra>
          <Palavra verbete="categoriaDoGolpe" className="text-[.85em] text-menu-muted">
            {ROTULO_CATEGORIA[String(categoria)] ?? String(categoria)}
          </Palavra>
        </div>

        {/* Cada rotulo desta grade era jargao sem legenda, e os quatro explicam
            a si mesmos agora.

            PH-512: O PP SAIU DAQUI, e nao foi enxugada de tela. Ele nunca foi
            um recurso neste jogo — nada fica indisponivel por falta dele —, era
            so a variavel de onde a recarga e derivada. Mostrar os dois lado a
            lado pedia que o jogador fizesse a conta que o motor ja fez: a
            Recarga logo abaixo E a resposta, em segundos, ja com a Velocidade
            aplicada e ja com o piso do turno. O PP continua no dado do golpe. */}
        <div className="grid grid-cols-2 gap-[.4em] text-[.85em]">
          <Ficha
            verbete="danoBase"
            rotulo="Dano base"
            valor={ability.power > 0 ? String(ability.power) : '—'}
          />
          <Ficha verbete="precisao" rotulo="Precisão" valor={`${ability.accuracy ?? 100}%`} />
          {/* PH-493: A RECARGA REAL, e nao a nominal do catalogo.
              `ability.cooldown` e o numero derivado do PP antes de a Velocidade
              dividir e antes do piso do turno — a ficha prometia um tempo e o
              combate entregava outro, que foi a queixa do dono do projeto. Ver
              `recargaEfetivaDoGolpe`.

              `poke.stats.speed` e a Velocidade BASE: a ficha e lida com o jogo
              aberto e o POKE podendo estar paralisado ou buffado, mas ela
              descreve o GOLPE, e um numero que muda enquanto o jogador le nao
              serve de referencia. Quem quer o valor do instante tem a barra de
              recarga do proprio slot, que usa a Velocidade efetiva. */}
          <Ficha
            verbete="recarga"
            rotulo="Recarga"
            valor={ability.cooldown != null ? `${recargaEfetivaDoGolpe(ability, poke.stats.speed).toFixed(1)}s` : '—'}
          />
          <Ficha
            verbete="area"
            rotulo="Alcance"
            valor={ability.target === 'aoe' ? `Área (raio ${ability.radius ?? AOE_RADIUS})` : 'Alvo único'}
          />
        </div>

        <p className="text-[.85em] text-menu-ink">{descricaoDoGolpe(ability)}</p>
        {/* Mesma correcao do tooltip: o "Dano base —" acima nao diz de onde o
            dano sai, e nesses golpes ele sai de uma regra propria. */}
        {DANO_SEM_PODER_BASE.has(ability.id) && (
          <p className="text-[.85em] text-menu-muted">{AVISO_DANO_POR_REGRA_PROPRIA}</p>
        )}

        {/* Substitui o duplo-clique do desktop. O rotulo diz o ESTADO RESULTANTE
            do toque, nao o atual — "Desligar" num golpe ligado. */}
        <GameButton
          variant={desligado ? 'primary' : 'secondary'}
          block
          className="justify-center"
          onClick={() => {
            controller.toggleAbility(poke.uid, ability.id)
            onClose()
          }}
        >
          {desligado ? 'Ligar na rotação' : 'Desligar da rotação'}
        </GameButton>
      </div>
    </Sheet>
  )
}

function Ficha({ rotulo, valor, verbete }: { rotulo: string; valor: string; verbete: VerbeteId }) {
  return (
    <div className="flex flex-col gap-[.1em] rounded-[.5em] border border-menu-line px-[.6em] py-[.4em]">
      <Palavra verbete={verbete} className="text-[.8em] text-menu-muted">{rotulo}</Palavra>
      <b className="font-medium tabular-nums">{valor}</b>
    </div>
  )
}
