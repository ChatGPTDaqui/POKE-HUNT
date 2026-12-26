// Pecas do perfil de POKE: cabecalho (sprite gen5 animada + identidade +
// barras), grid de stats/IVs, e a tabela de moveset completo.
//
// O cabecalho fica FORA do corpo trocado pelas abas (ver PokeProfileModal): se
// fosse remontado a cada clique de aba, a animacao do GIF reiniciaria do zero.
import type { CSSProperties, ReactNode } from 'react'
import { expProgressForInstance } from '@/engine/systems/progressionSystem'
import { getAbility } from '@/data/abilities'
import { golpesUtilizaveis, MAX_ACTIVE_ABILITIES, nivelDeAprendizado } from '@/data/activeAbilities'
import { resolveAbilityCategory } from '@/data/abilityCategory'
import { controller } from '@/engine/controller'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useToastStore } from '@/stores/toastStore'
import { cn } from '@/lib/utils'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { rarityOf, molduraDaRaridade } from '@/data/rarity'
import { descricaoDaNatureza } from '@/data/natures'
import { STAT_LABEL } from '@/data/statLabels'
import { traitDoPoke, nomeDaTrait, traitEhOculta } from '@/data/traits'
import { descricaoDaTrait, motivoSemEfeito } from '@/data/traitInfo'
import { IV_MAX, caracteristicaDe } from '@/data/characteristics'
import {
  verbeteDaCaracteristica,
  verbeteDaNatureza,
  verbeteDaTrait,
  verbeteDoStat,
  verbeteDosTiposDaEspecie,
} from '@/data/glossario'
import { baseStatTotal } from '@/data/spawnStrength'
import type { PokeInstance, Species } from '@/data/pokes'
import { PokeNameTag } from './PokeNameTag'
import { StatusBadge } from './StatusBadge'
import { TypeChip } from './TypeChip'
import { DescricaoDaEspecie } from './DescricaoDaEspecie'
import { LinhaDeGolpe } from '@/components/celular/LinhaDeGolpe'
import { colorForType } from '@/data/typeColors'
import { useDeviceMode } from '@/stores/uiStore'
import { AbilityTooltip } from './AbilityTooltip'
import { Palavra } from './Explicacao'
import { ProximoGolpe } from './ProximoGolpe'
import { AvisoDoItem } from './AvisoDoItem'
import { IconeDeItemNaGrade } from './IconeDeItemNaGrade'
import { GameSelect, Meter } from '@/components/game/controls'
import { ITENS_SEGURAVEIS, itemSeguravel } from '@/data/itensSeguraveis'
import { avisoDoItem } from '@/engine/systems/avisoDoItem'
import { efeitoDoItemDoPoke } from '@/engine/systems/itemSegurado'
import { mudarItemDoPoke } from '@/features/bag/segurarItem'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import type { AbilityCategory } from '@/data/generated/types'

// Rotulo das 3 categorias reais. Antes era um ternario `physical ? ... : ...`,
// que passou a mentir quando 'status' virou categoria de verdade com os dados
// do Ultra Sun: todo golpe de status apareceria como "Especial".
const ROTULO_CATEGORIA: Record<AbilityCategory, string> = {
  physical: 'Físico',
  special: 'Especial',
  status: 'Status',
}

export function ProfileHero({ poke, species }: { poke: PokeInstance; species: Species }) {
  const url = gen5SpriteUrl(poke.speciesId, poke.isShiny)
  const hpPct = Math.max(0, (poke.hp / poke.stats.hp) * 100)
  const progress = expProgressForInstance(poke, species)
  const expPct = Math.max(0, Math.min(100, (progress.into / progress.needed) * 100))
  const emPe = useDeviceMode().mode === 'compacto'

  return (
    <div className="journey-profile-hero flex items-start gap-[.5em] border-b border-menu-line p-[.5em] pr-[3.5em]">
      <div
        // `object-contain` num box fixo: o GIF nativo varia muito de tamanho
        // (Charmander 41x42, Gyarados 102x84) e sem o box a arte "pula" de
        // tamanho a cada POKE aberto.
        // O aro e o fundo contam a raridade (src/raridade.css).
        {...molduraDaRaridade(poke, 'var(--color-menu-card)')}
        className="moldura-raridade h-[7em] w-[7em] shrink-0 rounded-[.7em] [--mr-largura:3px]"
      >
        <span data-raridade={rarityOf(poke).key} className="fundo-raridade flex h-full w-full items-center justify-center overflow-hidden rounded-[.5em]">
        {/* `h-full w-full` (e nao `max-h/max-w`): os GIFs nativos variam muito
            de tamanho — Charmander e 41x42, Gyarados e 102x84 — e com `max-*` os
            pequenos ficavam perdidos no meio de um box de 7em. Assim toda
            especie preenche o mesmo espaco, com upscale pixelado. */}
        <img
          src={url}
          alt={species.name}
          className="h-full w-full object-contain [image-rendering:pixelated]"
          onError={(e) => e.currentTarget.remove()}
        />
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-[.35em]">
        <div className="flex flex-wrap items-center gap-[.4em]">
          <PokeNameTag poke={poke} species={species} />
          <ProximoGolpe poke={poke} species={species}><span className="text-menu-muted">Lv{poke.level}</span></ProximoGolpe>
        </div>
        {/* Um gatilho pros DOIS chips, nao um por chip: a fraqueza de verdade
            sai da combinacao dos dois tipos (o 4x so existe assim), entao duas
            bolhas separadas dariam duas respostas incompletas. */}
        <Palavra
          verbete={verbeteDosTiposDaEspecie(species)}
          side="bottom"
          className="inline-flex gap-[.3em] no-underline"
        >
          <TypeChip type={species.type} />
          {species.type2 && <TypeChip type={species.type2} />}
        </Palavra>
        <div className="flex items-center gap-[.4em] text-[.75em] text-menu-muted">
          <span>HP {Math.floor(poke.hp)}/{poke.stats.hp}</span>
          {emPe && <span>EXP {Math.max(0, Math.floor(progress.into))}/{progress.needed}</span>}
          {/* So o nao-volatil aqui: a ficha abre pra qualquer POKE da equipe ou
              da mochila, e confusao so existe pra quem esta em campo. */}
          <StatusBadge status={poke.status} />
        </div>
        <Meter pct={hpPct} height=".45em" color={hpPct < 30 ? 'var(--color-hp-low)' : 'var(--color-hp)'} />
        <Meter pct={expPct} height=".3em" color="var(--color-exp)" />
      </div>
    </div>
  )
}

const IV_LABELS: Record<string, string> = {
  hp: 'HP', atkFis: 'AF', atkEsp: 'AE', def: 'DF', defEsp: 'DE', speed: 'VL',
}

/** O item segurado, com troca ali mesmo quando o POKE e meu. */
function ItemNaMao({ poke }: { poke: PokeInstance }) {
  // A ficha pode estar com a copia do mundo; a da equipe/mochila e a que muda.
  const meu = useGameStateStore((s) => s.team.find((p) => p.uid === poke.uid) ?? s.bagPokes.find((p) => p.uid === poke.uid))
  const items = useGameStateStore((s) => s.items)
  const acao = useAcaoPendente()
  const atual = itemSeguravel((meu ?? poke).itemSegurado)
  const opcoes = meu ? Object.values(ITENS_SEGURAVEIS).filter((i) => i.id !== atual?.id && items[i.id] > 0
    && efeitoDoItemDoPoke({ ...meu, itemSegurado: i.id }) != null) : []
  if (!atual && !meu) return null
  return (
    <div className="flex flex-col gap-[.2em]">
      <div className="flex items-center justify-between gap-[.5em]">
        <span className="shrink-0 text-menu-muted">Item</span>
        <span className="flex min-w-0 items-center gap-[.35em] font-medium">
          {atual && <IconeDeItemNaGrade itemId={atual.id} nome={atual.name} tamanho="1.5em" />}
          <span className="truncate">{atual?.name ?? 'Nenhum'}</span>
        </span>
      </div>
      {atual && <p className="text-[.85em] leading-tight text-menu-muted">{atual.description}</p>}
      {atual && meu && <AvisoDoItem texto={avisoDoItem(meu, atual.id)} />}
      {meu && (atual || opcoes.length > 0) && (
          <GameSelect aria-label="Mudar o item do POKE" value="" disabled={acao.pendingKey != null}
            onChange={(e) => {
              const v = e.target.value
              if (v) void acao.run('item', () => mudarItemDoPoke(meu.uid, v === 'tirar' ? null : v))
            }}>
            <option value="">Mudar item…</option>
            {atual && <option value="tirar">Tirar</option>}
            {opcoes.map((i) => <option key={i.id} value={i.id}>{avisoDoItem(meu!, i.id) ? `${i.name} ⚠` : i.name}</option>)}
          </GameSelect>
      )}
    </div>
  )
}

/**
 * Os TRES tracos individuais dos jogos, na ficha do POKE.
 *
 * Ficam JUNTOS e no topo de proposito: os tres respondem a mesma pergunta ("o
 * que este individuo tem de diferente de outro da mesma especie e nivel") e
 * separa-los faria a Natureza parecer parte dos atributos e a Caracteristica,
 * enfeite. A Caracteristica em especial so faz sentido lida ao lado dos IVs
 * logo abaixo — ela e uma PISTA do IV mais alto.
 */
function TracosIndividuais({ poke }: { poke: PokeInstance }) {
  const trait = traitDoPoke(poke)
  const oculta = traitEhOculta(poke.speciesId, trait)
  const semEfeito = motivoSemEfeito(trait)
  const caracteristica = caracteristicaDe(poke.ivs)

  return (
    // DUAS bolhas por linha, e nao uma: o ROTULO explica o CAMPO ("o que e
    // natureza") e o VALOR explica AQUELE sorteio ("o que Hardy faz"). Pedido
    // explicito do usuario, e a divisao se sustenta — quem toca o rotulo nao sabe
    // o que o campo e; quem toca o valor ja sabe e quer o efeito.
    <div className="flex flex-col gap-[.35em] rounded-[.4em] border border-menu-line bg-menu-card px-[.55em] py-[.45em] text-[.85em]">
      <div className="flex items-baseline justify-between gap-[.5em]">
        <Palavra verbete="natureza" className="shrink-0 text-menu-muted">Natureza</Palavra>
        <Palavra
          verbete={verbeteDaNatureza(poke.nature)}
          className="min-w-0 truncate text-right font-medium"
        >
          {descricaoDaNatureza(poke.nature, (s) => STAT_LABEL[s])}
        </Palavra>
      </div>

      {trait && (
        <div className="flex flex-col gap-[.15em]">
          <div className="flex items-baseline justify-between gap-[.5em]">
            <Palavra verbete="habilidade" className="shrink-0 text-menu-muted">Habilidade</Palavra>
            <Palavra
              verbete={verbeteDaTrait(trait, oculta)}
              className="min-w-0 truncate text-right font-medium"
            >
              {nomeDaTrait(trait)}
              {/* Habilidade OCULTA e rara (5% no nascimento) e nao aparece em
                  nenhum outro lugar do jogo — sem a marca, o jogador nao teria
                  como saber que tirou uma. */}
              {oculta && <span className="ml-[.35em] text-[.85em] text-amber-400 no-underline">oculta</span>}
            </Palavra>
          </div>
          <p className="text-[.85em] leading-tight text-menu-muted">{descricaoDaTrait(trait)}</p>
          {/* Habilidade sem efeito AQUI e dita em voz alta, com o motivo. O
              contrario — mostrar a descricao real de uma habilidade que o motor
              ignora — seria a ficha mentindo pro jogador. */}
          {semEfeito && (
            <p className="text-[.8em] leading-tight text-amber-500/80">Sem efeito neste jogo: {semEfeito}</p>
          )}
        </div>
      )}

      <ItemNaMao poke={poke} />

      {caracteristica && (
        <div className="flex items-baseline justify-between gap-[.5em]">
          <Palavra verbete="caracteristica" className="shrink-0 text-menu-muted">Característica</Palavra>
          <Palavra
            verbete={verbeteDaCaracteristica(caracteristica)}
            className="min-w-0 truncate text-right font-medium"
          >
            {caracteristica.texto}
          </Palavra>
        </div>
      )}
    </div>
  )
}

const ATRIBUTOS = [
  ['HP', 'hp'], ['Ataque', 'atkFis'], ['Defesa', 'def'],
  ['At. especial', 'atkEsp'], ['Def. especial', 'defEsp'], ['Velocidade', 'speed'],
] as const

/** Em pé, valor e IV de cada atributo dividem a mesma linha, com a barra do IV até 31. */
function AtributosEmPe({ poke }: { poke: PokeInstance }) {
  return (
    <section className="ficha-atributos">
      <div className="ficha-cabeca"><h3>Atributos</h3><Palavra verbete="iv">IVs</Palavra></div>
      {ATRIBUTOS.map(([rotulo, chave]) => {
        const iv = poke.ivs[chave]
        return (
          <div key={chave} className="ficha-atributo" data-perfeito={iv >= IV_MAX || undefined}>
            <Palavra verbete={verbeteDoStat(chave)} className="no-underline">{rotulo}</Palavra>
            <b>{poke.stats[chave]}</b>
            <span aria-hidden><i style={{ width: `${(iv / IV_MAX) * 100}%` }} /></span>
            <span>{iv}/{IV_MAX}</span>
          </div>
        )
      })}
      <div className="ficha-total"><span>Total base</span><b>{baseStatTotal(poke.speciesId)}</b></div>
    </section>
  )
}

export function StatDetail({ poke, weaknessSection }: { poke: PokeInstance; weaknessSection: ReactNode }) {
  const emPe = useDeviceMode().mode === 'compacto'
  if (emPe) return (
    <div className="ficha-em-pe">
      <DescricaoDaEspecie speciesId={poke.speciesId} />
      <AtributosEmPe poke={poke} />
      <section><h3>Traços</h3><TracosIndividuais poke={poke} /></section>
      <section><h3>Forças e fraquezas</h3>{weaknessSection}</section>
      {poke.originalTrainer && <div className="ficha-total"><span>Treinador original</span><b>{poke.originalTrainer}</b></div>}
    </div>
  )
  return (
    <div className="flex flex-col gap-[.5em]">
      <DescricaoDaEspecie speciesId={poke.speciesId} />
      <TracosIndividuais poke={poke} />
      {/* Ausente em POKE anterior a coluna `original_trainer` que o backfill
          nao alcancou (nenhum hoje) — a linha some em vez de mostrar vazio. */}
      {poke.originalTrainer && (
        <div className="flex items-center justify-between rounded-[.4em] border border-menu-line bg-menu-card px-[.55em] py-[.4em] text-[.85em]">
          <span className="text-menu-muted">Treinador original</span>
          <b className="min-w-0 truncate font-medium">{poke.originalTrainer}</b>
        </div>
      )}
      <div className="grid grid-cols-3 gap-[.4em]">
        {/* O rotulo aqui e o nome LONGO ("Defesa"), diferente do STAT_LABEL
            curto que a bolha usa como titulo — de proposito: o card tem largura
            pra escrever por extenso e a bolha nao. */}
        {([
          ['Atk Fis', 'atkFis', poke.stats.atkFis],
          ['Atk Esp', 'atkEsp', poke.stats.atkEsp],
          ['Defesa', 'def', poke.stats.def],
          ['Def Esp', 'defEsp', poke.stats.defEsp],
          ['Velocidade', 'speed', poke.stats.speed],
        ] as const).map(([label, stat, value]) => (
          <div key={label} className="flex justify-between rounded-[.4em] border border-menu-line bg-menu-card px-[.55em] py-[.4em]">
            <Palavra verbete={verbeteDoStat(stat)} className="text-[.85em] text-menu-muted">{label}</Palavra>
            <b className="font-medium">{value}</b>
          </div>
        ))}
        {/* Soma dos seis atributos base da ESPECIE: igual pra todo POKE dela. */}
        <div className="flex justify-between rounded-[.4em] border border-menu-brand bg-menu-card px-[.55em] py-[.4em]" title="Soma dos seis status base da espécie">
          <span className="text-[.85em] text-menu-muted">Total base</span>
          <b className="font-medium">{baseStatTotal(poke.speciesId)}</b>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-[.3em]">
        {/* A fileira nunca disse em nenhum lugar que aqueles seis numeros SAO os
            IVs — quem nao conhece o termo via "HP 24 AF 31" e mais nada. */}
        <Palavra verbete="iv" className="text-[.72em] text-menu-muted">IVs</Palavra>
        {Object.entries(poke.ivs).map(([key, value]) => {
          const perfeito = value >= IV_MAX
          return (
            <Palavra key={key} verbete={verbeteDoStat(key as keyof typeof poke.ivs)} className="no-underline">
              <span
                className="rounded-[.4em] border px-[.5em] py-[.15em] text-[.72em]"
                style={{
                  color: perfeito ? 'var(--journey-leaf, #4ade80)' : 'var(--color-menu-muted)',
                  borderColor: perfeito ? '#4ade80' : 'var(--color-n700)',
                }}
              >
                {IV_LABELS[key] || key} {value}
              </span>
            </Palavra>
          )
        })}
      </div>

      {weaknessSection}
    </div>
  )
}

// A coluna de PRECISAO entrou em 2026-08-18 a pedido do usuario, e o motivo e
// mecanico: a IA de combate ja ranqueia golpe por DANO ESPERADO (poder x
// precisao — ver combatSystem#danoEsperado), entao um golpe de 110 de poder com
// 70% de precisao vale menos que um de 90 com 100%. Sem a coluna, a tela pedia
// ao jogador uma escolha que ela nao tinha como informar.
const MOVE_GRID = 'journey-move-row grid grid-cols-[2.4em_1fr_3.4em_3.8em_3em_3em_2.4em_2.6em] items-center gap-[.4em]'

/**
 * "100%" / "70%". Golpe SEM dano nao mostra precisao — Danca das Espadas com
 * "100%" ao lado sugere um teste de acerto que nao existe pra ele.
 */
function textoDePrecisao(ability: { accuracy?: number; power: number }): string {
  if (ability.power <= 0) return '—'
  return `${ability.accuracy ?? 100}%`
}

// Celula da coluna "Usar". Desde 2026-08-18 vale pra TODOS os golpes,
// inclusive Ataque Basico e Explosao Elemental — os dois deixaram de ser
// liga/desliga fora do slot e passaram a disputar os 4 como o resto.
//
// Mostra a ORDEM (1o/2o/3o/4o) baseada no indice em `activeAbilities` em vez
// de um check: a posicao importa de verdade, a rotacao percorre a fila nessa
// ordem (ver pickAbilityDaFila em combatSystem.ts).
//
// `desligado` e um estado SEPARADO da ordem: o golpe pode ocupar slot e ainda
// estar fora da rotacao pelo duplo-clique no AbilityHud
// (`disabledAbilities`). Sem mostrar isso aqui, o jogador via "2º na fila"
// num golpe que o motor estava ignorando, sem nada explicando por que.
function CelulaOrdem(
  { aprendido, ordem, habilitado, desligado, onClick }:
  { aprendido: boolean; ordem: number | null; habilitado: boolean; desligado?: boolean; onClick: () => void },
) {
  if (!aprendido) return <span className="text-menu-ink">—</span>
  const ativo = ordem != null
  return (
    <button
      type="button"
      disabled={!habilitado}
      onClick={onClick}
      title={
        !habilitado
          ? 'Saia da hunt para trocar de golpe'
          : ativo
            ? `${ordem}º na fila — clique pra remover${desligado ? ' (desligado no HUD: duplo clique no ícone religa)' : ''}`
            : 'Adicionar ao fim da fila'
      }
      className={cn(
        'journey-move-choice h-[1.4em] w-[1.4em] rounded-[.25em] border font-[inherit] text-[.85em] leading-none',
        ativo ? 'border-menu-brand bg-menu-brand text-menu-ink' : 'border-menu-line bg-transparent text-menu-ink',
        ativo && desligado && 'border-menu-line bg-menu-card text-menu-ink line-through',
        habilitado ? 'cursor-pointer' : 'cursor-not-allowed opacity-45',
      )}
    >
      {ativo ? ordem : ''}
    </button>
  )
}

export function MovesetTable({ poke, species }: { poke: PokeInstance; species: Species }) {
  // O learnset COMPLETO da especie, nao so `poke.unlockedAbilities`: a tabela
  // tambem serve como preview de "o que vem por ai".
  // Inclui o que as formas anteriores ensinam, que o POKE evoluido mantem.
  const porNivel = nivelDeAprendizado(species)
  const rows = [...[...porNivel].map(([key, levelReq]) => ({ key, levelReq })), ...(poke.golpesDeMaquina ?? [])
    .filter(key => !porNivel.has(key))
    .map(key => ({ key, levelReq: 0 }))]
    .map((entry) => ({ entry, ability: getAbility(entry.key) }))
    .filter((r): r is { entry: typeof r.entry; ability: NonNullable<typeof r.ability> } => Boolean(r.ability))
    .sort((a, b) => a.entry.levelReq - b.entry.levelReq)

  // A selecao dos 4 so aparece pra POKE QUE E SEU. Este mesmo componente abre
  // na Pokedex com um POKE de preview (createPokeInstance com uid solto), e la
  // nao ha nada a configurar — dai a checagem por uid no estado, e nao uma prop
  // que cada chamador teria que lembrar de passar.
  const equipe = useGameStateStore((s) => s.team)
  const mochila = useGameStateStore((s) => s.bagPokes)
  const emHunt = useGameStateStore((s) => s.currentMapId) != null
  const meu = [...equipe, ...mochila].some((p) => p.uid === poke.uid)

  // `poke` JA CHEGA VIVO — nao resolva o snapshot de novo aqui.
  //
  // Quem resolve e o `usePokeVivo` do `PokeProfileModal`, uma vez, pro modal
  // inteiro. Ate PH-155 esta tabela tinha a propria resolucao, so pra ela: isso
  // consertava o sintoma achado ao vivo (marcar/desmarcar um golpe chamava a
  // acao certa mas o proprio checkbox continuava no valor antigo) e deixava o
  // resto do modal congelado — o `Lv` do cabecalho nao mudava quando o POKE
  // upava com o perfil aberto. Contornar por componente e o que fez o mesmo bug
  // sobreviver a propria correcao.

  // SANEADO, nao cru: `golpesUtilizaveis` e a mesma porta que o combate usa,
  // entao a contagem "n/4" e os numeros da coluna Usar passam a descrever
  // exatamente o que o POKE leva pra luta.
  //
  // Lendo cru, uma escolha gravada com golpe que o learnset atual nao tem mais
  // (regra do Recordador, rename do Ultra Sun) contava pro teto de 4 sem
  // aparecer em linha nenhuma da tabela — o jogador via "4/4" com 3 numeros,
  // nao tinha o que desmarcar, e cada clique mandava a chave orfa de volta pra
  // RPC, que recusava a edicao inteira. Ver
  // data/activeAbilities.ts#sanearEscolhaDeGolpes.
  const ativos = golpesUtilizaveis(poke, species, false)
  // Pedido explicito do usuario (revertendo uma leva anterior, que a tinha
  // removido a pedido DELE tambem): build fixo durante o combate, editavel so
  // fora da hunt. Tecnicamente nao havia risco de corromper nada (o servidor
  // so le `active_abilities`/`disabled_abilities` na proxima janela de flush,
  // <=30s) — a trava aqui e regra de jogo, nao protecao de dado, e a RPC quem
  // decide de verdade (`definir_golpes_ativos`/`alternar_habilidade`, ambas
  // recusando com sessao viva — migration 20260815190000). A tela so espelha.
  const podeEscolher = meu && !emHunt
  const emPe = useDeviceMode().mode === 'compacto'
  const desabilitados = poke.disabledAbilities ?? {}

  function alternar(key: string): void {
    if (!podeEscolher) return
    const ja = ativos.includes(key)
    if (!ja && ativos.length >= MAX_ACTIVE_ABILITIES) {
      useToastStore.getState().pushToast(`Máximo de ${MAX_ACTIVE_ABILITIES} golpes — desmarque um primeiro.`, 'info', 'world')
      return
    }
    // TIRAR O ULTIMO e permitido — a liberdade de montar a build sem restricao
    // e pedido explicito registrado em data/activeAbilities.ts —, mas nao pode
    // ser silencioso: sem golpe nenhum o POKE nao ataca, ponto
    // (combatSystem#pickAbility nao tem fallback pro jogador desde
    // 2026-08-18). O sintoma aparece longe daqui, dentro da hunt, como um POKE
    // parado em campo sem nada na tela explicando — que le como jogo travado.
    if (ja && ativos.length === 1) {
      useToastStore.getState().pushToast(
        'Sem nenhum golpe escolhido seu POKE não ataca. Escolha ao menos um.', 'error', 'world',
      )
    }
    controller.setActiveAbilities(poke.uid, ja ? ativos.filter((k) => k !== key) : [...ativos, key])
  }

  if (emPe) {
    const linha = ({ entry, ability }: (typeof rows)[number]) => {
      const porTm = poke.golpesDeMaquina?.includes(entry.key) ?? false
      const aprendido = porTm || entry.levelReq <= poke.level
      const lugar = ativos.indexOf(entry.key)
      return (
        <LinhaDeGolpe
          key={entry.key}
          ability={ability}
          poke={poke}
          categoria={ROTULO_CATEGORIA[resolveAbilityCategory(ability, poke)]}
          nivel={porTm ? 'TM' : entry.levelReq}
          aprendido={aprendido}
          ordem={meu && lugar >= 0 ? lugar + 1 : null}
          desligado={meu && lugar >= 0 && Boolean(desabilitados[entry.key])}
          onUsar={podeEscolher && aprendido ? () => alternar(entry.key) : undefined}
        />
      )
    }
    const sabe = (r: (typeof rows)[number]) => r.entry.levelReq <= poke.level || (poke.golpesDeMaquina?.includes(r.entry.key) ?? false)
    const depois = rows.filter((r) => !sabe(r))
    return (
      <div className="golpes-em-pe">
        {meu && (
          <div className="golpes-fila">
            <div className="golpes-fila-topo">
              <b>{`Golpes ativos ${ativos.length}/${MAX_ACTIVE_ABILITIES}`}</b>
              {/* O aviso flutuante sai no campo, atrás desta tela: o motivo de o toque
                  não fazer nada precisa estar aqui. */}
              <span data-trava={emHunt || ativos.length === 0 || undefined}>
                {emHunt ? 'Saia da hunt para trocar de golpe.'
                  : ativos.length === 0 ? 'Sem golpe na fila, seu POKE não ataca.'
                    : ativos.length >= MAX_ACTIVE_ABILITIES ? 'Fila cheia: tire um para trocar.'
                      : 'Toque para pôr ou tirar da fila.'}
              </span>
            </div>
            <ol aria-label="Fila de golpes">
              {Array.from({ length: MAX_ACTIVE_ABILITIES }, (_, i) => {
                const golpe = ativos[i] ? getAbility(ativos[i]) : undefined
                return (
                  <li key={ativos[i] ?? i}>
                    {golpe ? (
                      <button type="button" disabled={!podeEscolher} aria-label={`Tirar ${golpe.name} da fila`}
                        onClick={() => alternar(ativos[i])} style={{ '--tipo': colorForType(golpe.type) } as CSSProperties}>
                        <i>{i + 1}</i><span>{golpe.name}</span>
                      </button>
                    ) : <span className="golpes-vaga">{i + 1}</span>}
                  </li>
                )
              })}
            </ol>
          </div>
        )}
        <ul>{rows.filter(sabe).map(linha)}</ul>
        {depois.length > 0 && <><h3>Aprende depois</h3><ul>{depois.map(linha)}</ul></>}
      </div>
    )
  }

  return (
    <div className="journey-moveset overflow-x-auto rounded-[.4em] border border-menu-line text-[.8em]">
      {meu && (
        <div className="flex flex-col gap-[.3em] border-b border-menu-line bg-menu-card px-[.5em] py-[.35em]">
          <div className="flex items-center justify-between gap-[.5em]">
            <span className="text-menu-muted">
              Golpes ativos <span className="text-menu-ink">{ativos.length}/{MAX_ACTIVE_ABILITIES}</span>
            </span>
            <span className="min-w-0 truncate text-menu-muted">
              {emHunt ? 'Saia da hunt para trocar de golpe.' : 'Clique na coluna Usar: o número é a ordem de uso.'}
            </span>
          </div>
        </div>
      )}
      <div
        className={`${MOVE_GRID} overflow-y-hidden border-b border-menu-line bg-menu-wash/60 px-[.5em] py-[.3em] font-medium`}
        style={{ scrollbarGutter: 'stable' }}
      >
        <span>Nv</span><span>Golpe</span><span>Tipo</span><span>Cat.</span><span>Dano</span><span>Prec.</span><span>AOE</span><span>Usar</span>
      </div>
      {/* `scrollbar-gutter: stable` nos dois: sem isso, a barra de rolagem
          nativa (so aparece aqui, quando a lista estoura 18em) reduz a
          largura util so do corpo, desalinhando as colunas contra o
          cabecalho de cima (que nunca rola). Reservando o gutter sempre nos
          dois, a largura util fica igual com ou sem overflow. */}
      <div className="max-h-[18em] overflow-y-auto" style={{ scrollbarGutter: 'stable' }}>
        {rows.map(({ entry, ability }, index) => {
          const porTm = poke.golpesDeMaquina?.includes(entry.key) ?? false
          const learned = porTm || entry.levelReq <= poke.level
          const idxNaFila = ativos.indexOf(entry.key)
          return (
            <div
              // A chave inclui o indice porque uma especie PODE aprender o
              // mesmo golpe em dois niveis (forma evoluida herda no nivel 1 e
              // reaprende no nivel real dela) — so a chave do golpe duplicaria.
              key={`${entry.key}-${index}`}
              className={`${MOVE_GRID} border-b border-menu-line px-[.5em] py-[.3em] last:border-b-0 ${
                learned ? 'bg-menu-card text-menu-ink' : 'text-menu-muted opacity-45'
              }`}
            >
              <span className={porTm ? 'text-sky-400' : 'text-menu-muted'}>{porTm ? 'TM' : entry.levelReq}</span>
              <AbilityTooltip ability={ability} poke={poke}>
                <span className="cursor-help truncate underline decoration-dotted underline-offset-2">
                  {ability.name}
                </span>
              </AbilityTooltip>
              <span><TypeChip type={ability.type} /></span>
              <span className="text-menu-muted">
                {ROTULO_CATEGORIA[resolveAbilityCategory(ability, poke)]}
              </span>
              <span>{ability.power > 0 ? ability.power : '—'}</span>
              {/* Abaixo de 100% em amarelo: o numero cru some no meio da linha,
                  e "esse golpe erra" e exatamente a informacao que muda a
                  escolha. 100% fica em cinza pra nao virar ruido em toda linha. */}
              <span className={(ability.accuracy ?? 100) < 100 && ability.power > 0 ? 'text-warn' : 'text-menu-muted'}>
                {textoDePrecisao(ability)}
              </span>
              <span className="text-menu-muted">{ability.target === 'aoe' ? '✓' : '—'}</span>
              {/* A Explosao Elemental (aoe50) usava uma celula propria de
                  liga/desliga porque nao ocupava slot. Desde 2026-08-18 ela e
                  golpe comum e cai na MESMA celula de ordem do resto. */}
              <span>{meu && (
                <CelulaOrdem
                  aprendido={learned}
                  ordem={idxNaFila === -1 ? null : idxNaFila + 1}
                  habilitado={podeEscolher}
                  desligado={Boolean(desabilitados[entry.key])}
                  onClick={() => alternar(entry.key)}
                />
              )}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
