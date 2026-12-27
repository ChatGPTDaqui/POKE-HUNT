// Corpo do painel de automacoes.
//
// REORGANIZACAO (pedido explicito): as tres automacoes viraram tres blocos
// fechados — Auto-catch, Auto-pot e Auto-revive —, cada um com o proprio toggle
// no cabecalho e as proprias regras dentro. Antes os toggles e as regras
// estavam intercalados em fluxo unico: "Auto-pot", a regra de pocao, "Auto-
// catch", "Catch Shiny", as bolas, as regras por especie, e so no fim
// "Auto-revive" — quem procurava a configuracao de captura passava por uma
// regra de pocao no caminho.
//
// Duas coisas do vanilla continuam nao sendo portadas de proposito:
//  - `updateAutoPanelCounts` rodando a cada frame pra manter os badges vivos:
//    era workaround pra nao reconstruir DOM interativo debaixo do ponteiro.
//    Aqui as contagens saem de selectors do Zustand.
//  - `controller.save()` apos cada mutacao: o `persist` grava sozinho.
import { CampoNumerico } from '@/components/game/CampoNumerico'
import { useEffect, useMemo, useState } from 'react'
import { Warning } from '@phosphor-icons/react'
import { ITEMS } from '@/data/items'
import { SPECIES } from '@/data/pokes'
import { getEncounter } from '@/data/enemies'
import { BEST_POTION_OPTION } from '@/engine/systems/autoSystem'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useWorldStore } from '@/stores/worldStore'
import { useTutorialStore, TUTORIAL_BOT } from '@/stores/tutorialStore'
import { demoAtiva } from '@/lib/modoDemo'
import { GameButton, GameCheck, GameSelect, GameSwitch, SegmentedTabs } from '@/components/game/controls'
import { estoqueDoItemDeRegra, itensEmUso, LIMIAR_ESTOQUE_BAIXO, FAMILIA_REVIVE } from './estoqueBaixo'
import { usePrevisaoDeConsumo, formatarTempoRestante, rotuloDoRecurso } from './consumo'
import { ItemPicker, type OpcaoDeItem } from './ItemPicker'
import { BlocoAuto, InfoIcon } from './BlocoAuto'
import { EXPLICA_TATICA } from '@/components/hud/BotaoTatica'
import { LurePanel } from './LurePanel'
import { cn } from '@/lib/utils'

const MAX_AUTO_POT_RULES = 3

const POTION_OPTIONS = Object.values(ITEMS).filter((i) => i.kind === 'potion')
const BALL_OPTIONS = Object.values(ITEMS).filter((i) => i.kind === 'ball')

/**
 * Monta as opcoes do ItemPicker com estoque e alerta ja resolvidos.
 *
 * `familia` (PH-144): quando os itens desta lista se SUBSTITUEM (os revives, as
 * curas de status), o alerta olha o total do grupo em vez do item. Ficar sem
 * Revive nao e ficar sem suprimento se ha Max Revive na mochila — e o aviso que
 * grita nesse caso e o que ensina o jogador a ignorar todos os outros.
 */
function useOpcoes(
  base: { id: string; name: string }[],
  emUso: boolean,
  extra?: OpcaoDeItem,
  familia?: string,
): OpcaoDeItem[] {
  const items = useGameStateStore((s) => s.items)
  const autoStatusConfig = useGameStateStore((s) => s.autoStatusConfig)
  const estoqueDaFamilia = familia != null
    ? estoqueDoItemDeRegra(items, familia, autoStatusConfig)
    : null
  const lista = base.map((item) => {
    const quantidade = estoqueDoItemDeRegra(items, item.id, autoStatusConfig)
    return {
      id: item.id,
      nome: item.name,
      quantidade,
      // `emUso` decide se alerta. Um item selecionado numa automacao DESLIGADA
      // nao pisca: o bot nao vai gasta-lo, e um alerta que grita sem motivo e
      // um alerta que o jogador aprende a ignorar.
      //
      // PH-144: item que o jogador DESMARCOU tambem nao pisca, pelo mesmo
      // motivo — o bot nao vai encostar nele. `=== false` e nao `!== true`:
      // ausente significa habilitado, mesmo default que o bot usa.
      alerta: emUso
        && autoStatusConfig[item.id] !== false
        && (estoqueDaFamilia ?? quantidade) < LIMIAR_ESTOQUE_BAIXO,
    }
  })
  return extra ? [extra, ...lista] : lista
}

/** Aviso minimalista de "os suprimentos estao acabando". */
function PrevisaoDeRecursos() {
  // `itensEmUso` devolve um ARRAY NOVO a cada chamada, entao usa-lo direto como
  // selector do zustand nunca compara igual e o componente re-renderiza pra
  // sempre ("Maximum update depth exceeded", reproduzido ao vivo). Os quatro
  // pedacos de estado sao selecionados individualmente (referencias estaveis) e
  // a lista e derivada num `useMemo`.
  const autoToggles = useGameStateStore((s) => s.autoToggles)
  const autoPotRules = useGameStateStore((s) => s.autoPotRules)
  const autoCatchConfig = useGameStateStore((s) => s.autoCatchConfig)
  const autoCatchRules = useGameStateStore((s) => s.autoCatchRules)
  // PH-144: `autoStatusConfig` entra na conta — item de cura DESLIGADO pelo
  // jogador nao pode contar como suprimento em uso.
  const autoStatusConfig = useGameStateStore((s) => s.autoStatusConfig)
  const emUso = useMemo(
    () => itensEmUso({ autoToggles, autoPotRules, autoCatchConfig, autoCatchRules, autoStatusConfig }),
    [autoToggles, autoPotRules, autoCatchConfig, autoCatchRules, autoStatusConfig],
  )
  const previsoes = usePrevisaoDeConsumo(emUso)
  if (previsoes.length === 0) return null
  return (
    <div className="flex flex-col gap-[.2em] rounded-[.6em] border border-bad/50 bg-bad/8 px-[.6em] py-[.45em] text-[.8em]">
      <span className="flex items-center gap-[.35em] font-medium text-bad">
        <Warning weight="fill" /> Suprimentos acabando
      </span>
      {previsoes.map((p) => {
        const rotulo = rotuloDoRecurso(p.itemId, (id) => ITEMS[id]?.name ?? id)
        return (
          <span key={p.itemId} className="flex justify-between gap-[.45em] text-menu-ink">
            {/* `min-w-0` junto do `truncate` (PH-260): sem ele o `truncate` nao
                tem efeito nenhum dentro de um flex — a base do item e `auto`, o
                texto empurra a caixa e quem cede e a COLUNA DA DIREITA, que
                perdia o "12h · 40/h". Ou seja, o aviso de suprimento acabando
                cortava justamente o numero que ele existe pra dar.
                O `title` cobre o nome longo que agora trunca de verdade. */}
            <span className="min-w-0 truncate" title={rotulo}>{rotulo}</span>
            <span className="shrink-0 tabular-nums">
              {formatarTempoRestante(p.horasRestantes)}
              <span className="text-menu-muted"> · {Math.round(p.porHora)}/h</span>
            </span>
          </span>
        )
      })}
    </div>
  )
}

// Especies que podem nascer na hunt atual — mesma cadeia enemyPool ->
// encounter -> species que o HuntMenu usa. Deduplicado, ja que a mesma especie
// pode ter varias linhas de encontro no mesmo pool.
function useCurrentHuntSpecies() {
  const mapDef = useWorldStore((s) => s.mapDef)
  if (!mapDef) return []
  const seen = new Map<string, (typeof SPECIES)[string]>()
  for (const encounterId of mapDef.enemyPool) {
    const enc = getEncounter(encounterId)
    const species = enc && SPECIES[enc.speciesId]
    if (species && !seen.has(species.id)) seen.set(species.id, species)
  }
  return [...seen.values()]
}

/**
 * As automacoes de sempre — auto-catch, auto-pot, auto-status, auto-revive e o
 * avanco manual de sala. Virou uma ABA quando o Lure entrou (ver `AutoPanel`
 * no fim do arquivo): sao duas familias de configuracao diferentes, e empilhar
 * as duas numa coluna de 19em faria a de baixo nunca ser encontrada.
 */
function AbaDeAutomacoes() {
  const autoToggles = useGameStateStore((s) => s.autoToggles)
  const autoPotRules = useGameStateStore((s) => s.autoPotRules)
  const autoCatchConfig = useGameStateStore((s) => s.autoCatchConfig)
  const autoCatchRules = useGameStateStore((s) => s.autoCatchRules)
  const autoStatusConfig = useGameStateStore((s) => s.autoStatusConfig)
  const setAutoToggle = useGameStateStore((s) => s.setAutoToggle)
  const setAutoStatusItem = useGameStateStore((s) => s.setAutoStatusItem)
  const addAutoPotRule = useGameStateStore((s) => s.addAutoPotRule)
  const updateAutoPotRule = useGameStateStore((s) => s.updateAutoPotRule)
  const removeAutoPotRule = useGameStateStore((s) => s.removeAutoPotRule)
  const setAutoCatchConfig = useGameStateStore((s) => s.setAutoCatchConfig)
  const addAutoCatchRule = useGameStateStore((s) => s.addAutoCatchRule)
  const updateAutoCatchRule = useGameStateStore((s) => s.updateAutoCatchRule)
  const removeAutoCatchRule = useGameStateStore((s) => s.removeAutoCatchRule)

  // A SINCRONIZACAO COM O SERVIDOR NAO MORA MAIS AQUI (PH-490). Ela era um
  // `useEffect` deste componente, e isso valia enquanto TODO controle de auto
  // ficava dentro deste painel. Com o "Avançar de estágio ao concluir" na
  // trilha do bioma, um toggle mudado com este painel FECHADO nunca chegaria ao
  // servidor — e o servidor le essa config na simulacao. Agora ela e
  // `useSincronizarAuto`, montado uma vez em `JogoCarregado`.
  const huntSpecies = useCurrentHuntSpecies()
  const opcoesPocao = useOpcoes(POTION_OPTIONS, autoToggles.autoPot, {
    id: BEST_POTION_OPTION, nome: 'Escolher melhor', quantidade: null,
  })
  const opcoesBola = useOpcoes(BALL_OPTIONS, autoToggles.autoCatch)
  const opcoesBolaShiny = useOpcoes(BALL_OPTIONS, autoToggles.autoCatch && autoCatchConfig.catchShinyEnabled)
  const opcoesRevive = useOpcoes(
    Object.values(ITEMS).filter((i) => i.kind === 'revive'),
    autoToggles.autoRevive,
    undefined,
    FAMILIA_REVIVE,
  )
  const opcoesCuraDeStatus = useOpcoes(
    Object.values(ITEMS).filter((i) => i.kind === 'status_heal'),
    autoToggles.autoStatus,
  )

  return (
    <div className="flex flex-col gap-[.45em]">
      <PrevisaoDeRecursos />

      {/* Rotacao de golpes (19/10/2026): desligada, a IA escolhe o golpe de mais
          dano contra cada inimigo; ligada, segue a ordem montada na Equipe. Em
          qualquer caso, golpe de status so sai quando o alvo aguenta mais de
          dois golpes. */}
      <BlocoAuto
        titulo="Rotação de golpes"
        resumo={autoToggles.rotacaoDeGolpes ? 'Segue a ordem da Equipe' : 'Golpe de mais dano em cada inimigo'}
        dica="Ligada: os golpes saem na ordem que você montou na Equipe. Desligada: o bot escolhe o golpe que mais machuca cada inimigo."
        ligado={autoToggles.rotacaoDeGolpes}
        aoLigar={(v) => setAutoToggle('rotacaoDeGolpes', v)}
      />

      {/* Tatica (23/12/2026): completa o modo de mais dano. Ligar uma desliga a outra. */}
      <BlocoAuto
        titulo="Tática"
        resumo={autoToggles.tatica ? 'Usa buffs, debuffs e status na hora certa' : 'Desligada'}
        dica={`${EXPLICA_TATICA} Ligar a Tática desliga a Rotação de golpes.`}
        ligado={autoToggles.tatica}
        aoLigar={(v) => setAutoToggle('tatica', v)}
      />

      <BlocoAuto
        titulo="Auto-catch"
        alvo="auto-catch"
        alerta={opcoesBola.find(o => o.id === autoCatchConfig.ballId)?.alerta || opcoesBolaShiny.find(o => o.id === autoCatchConfig.shinyBallId)?.alerta || autoCatchRules.some(r => opcoesBola.find(o => o.id === r.ballItemId)?.alerta)}
        resumo={`${ITEMS[autoCatchConfig.ballId]?.name ?? autoCatchConfig.ballId} ×${opcoesBola.find(o => o.id === autoCatchConfig.ballId)?.quantidade ?? 0}${autoCatchConfig.catchShinyEnabled ? ` · Shiny: ${ITEMS[autoCatchConfig.shinyBallId]?.name ?? autoCatchConfig.shinyBallId}` : ''}`}
        dica="Lança a bola em todo inimigo derrotado; capturas vão para a mochila."
        ligado={autoToggles.autoCatch}
        aoLigar={(v) => setAutoToggle('autoCatch', v)}
      >
        {/* Cabeçalhos compartilham a mesma linha: o switch shiny não desloca seu seletor. */}
        <div className="grid min-w-0 grid-cols-2 items-center gap-x-[.5em] gap-y-[.25em]">
          <span className="text-menu-muted">Bola padrão</span>
          <div className="flex min-w-0 items-center justify-between gap-[.3em] text-menu-muted">
            <span>Bola Shiny</span>
            <GameSwitch
              checked={autoCatchConfig.catchShinyEnabled}
              onChange={(v) => setAutoCatchConfig({ catchShinyEnabled: v })}
              label="Usar bola diferente em shinies"
            />
          </div>
          <ItemPicker
            label="Bola padrão"
            value={autoCatchConfig.ballId}
            opcoes={opcoesBola}
            onChange={(ballId) => setAutoCatchConfig({ ballId })}
          />
          <ItemPicker
            label="Bola Shiny"
            value={autoCatchConfig.shinyBallId}
            opcoes={opcoesBolaShiny}
            disabled={!autoCatchConfig.catchShinyEnabled}
            onChange={(shinyBallId) => setAutoCatchConfig({ shinyBallId })}
          />
        </div>

        <div className="flex items-center gap-[.4em] font-medium">
          Regras por espécie
          <InfoIcon text="Define uma bola especifica pra uma espécie da hunt atual. Tem prioridade sobre a bola padrão/shiny. Se a bola escolhida acabar, o bot usa a próxima inferior que você tiver." />
        </div>

        {huntSpecies.length === 0 && (
          <div className="text-menu-muted">Entre numa hunt pra configurar regras por espécie.</div>
        )}

        {autoCatchRules.map((rule, index) => {
          // A especie de uma regra pode sobreviver a hunt em que foi criada (o
          // jogador seguiu em frente) — mantem ela selecionavel/visivel em vez
          // de sumir silenciosamente do proprio dropdown.
          const options = new Map(huntSpecies.map((s) => [s.id, s.name]))
          if (rule.speciesId && !options.has(rule.speciesId)) {
            const stale = SPECIES[rule.speciesId]
            options.set(rule.speciesId, stale ? `${stale.name} (fora da hunt atual)` : rule.speciesId)
          }
          return (
            // DUAS LINHAS, e nao uma (PH-260). Os tres controles disputavam
            // ~17em uteis (a janela tem 19em, ver AutoFloatingPanel): sobravam
            // ~5em pro nome da especie, e "Butterfree (fora da hunt atual)"
            // aparecia como "Butt…". O `flex-wrap` ate quebrava a linha, mas so
            // depois de espremer os tres — a quebra e por falta de espaco, e o
            // espaco ja tinha acabado.
            //
            // Agora a especie ocupa a largura inteira em cima, e a bola + o
            // remover dividem a linha de baixo. Mesma altura de antes na
            // pratica (a linha ja quebrava), e o nome cabe.
            <div key={index} className="flex flex-col gap-[.35em] rounded-[.5em] border border-menu-line p-[.4em]">
              <GameSelect
                value={rule.speciesId}
                onChange={(e) => updateAutoCatchRule(index, { speciesId: e.target.value })}
                className="w-full"
              >
                {[...options.entries()].map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </GameSelect>
              <div className="flex items-center gap-[.4em]">
                <ItemPicker
                  label="Bola da regra"
                  className="min-w-0 flex-1"
                  value={rule.ballItemId}
                  opcoes={opcoesBola}
                  onChange={(ballItemId) => updateAutoCatchRule(index, { ballItemId })}
                />
                <GameButton variant="ghost" className="shrink-0" onClick={() => removeAutoCatchRule(index)}>
                  Remover
                </GameButton>
              </div>
            </div>
          )
        })}

        <GameButton
          variant="ghost"
          block
          disabled={huntSpecies.length === 0}
          onClick={() => {
            if (huntSpecies.length === 0) return
            const jaTemRegra = new Set(autoCatchRules.map((r) => r.speciesId))
            const primeiraLivre = huntSpecies.find((s) => !jaTemRegra.has(s.id)) || huntSpecies[0]
            addAutoCatchRule({ speciesId: primeiraLivre.id, ballItemId: autoCatchConfig.ballId })
          }}
        >
          + Adicionar regra
        </GameButton>
      </BlocoAuto>

      <BlocoAuto
        titulo="Auto-pot"
        alerta={autoPotRules.some(r => opcoesPocao.find(o => o.id === r.itemId)?.alerta)}
        resumo={autoPotRules.map(r => `HP ≤ ${r.hpPercent}% · ${r.itemId === BEST_POTION_OPTION ? 'Melhor poção' : ITEMS[r.itemId]?.name ?? r.itemId}`).join(' / ') || 'Nenhuma regra'}
        dica="Usa poção quando o HP cai do limite. A primeira regra que casar (na ordem da lista) e usada. Se a poção da regra acabar, usa a próxima inferior que você tiver."
        ligado={autoToggles.autoPot}
        aoLigar={(v) => setAutoToggle('autoPot', v)}
      >
        {autoPotRules.map((rule, index) => (
          <div key={index} className="flex flex-wrap items-center gap-[.4em]">
            <span>Vida ≤</span>
            <CampoNumerico
              min={1}
              max={99}
              valor={rule.hpPercent}
              aoMudar={(n) => updateAutoPotRule(index, { hpPercent: n })}
              // Largura fixa e pequena: sem ela o input numerico cai no tamanho
              // default do navegador (~20 caracteres) e transborda a janela de
              // 19em na horizontal.
              //
              // 4.6em, e nao 3.4em (PH-270). O valor antigo nao contava o SPINNER
              // nativo do Chrome, que come largura util dentro do campo: medido no
              // jogo com a regra padrao (70), `clientWidth` 35px contra
              // `scrollWidth` 40px — o campo mostrava "7". A diferenca entre 7% e
              // 70% de vida e a diferenca entre curar quase morto e curar cedo.
              //
              // `jogo-campo-sem-spinner` (index.css) esconde as setas: num campo
              // de 1 a 99 que o jogador digita, elas so custam largura. Os dois
              // juntos — largura maior e spinner fora — sao o que faz 99 caber
              // sem transbordar a janela.
              className="jogo-campo-sem-spinner w-[4.6em] text-center"
            />
            <span>% usar</span>
            <ItemPicker
              label="Poção da regra"
              className="min-w-[8em] flex-1"
              value={rule.itemId}
              opcoes={opcoesPocao}
              onChange={(itemId) => updateAutoPotRule(index, { itemId })}
            />
            {autoPotRules.length > 1 && (
              <GameButton variant="ghost" onClick={() => removeAutoPotRule(index)}>Remover</GameButton>
            )}
          </div>
        ))}
        <GameButton
          variant="ghost"
          block
          disabled={autoPotRules.length >= MAX_AUTO_POT_RULES}
          onClick={() => addAutoPotRule({ hpPercent: 70, itemId: BEST_POTION_OPTION })}
        >
          + Adicionar regra
        </GameButton>
      </BlocoAuto>

      <BlocoAuto
        titulo="Auto-status"
        alerta={opcoesCuraDeStatus.some(o => o.alerta)}
        resumo={`${opcoesCuraDeStatus.filter(o => autoStatusConfig[o.id] !== false).length} curas permitidas · ${opcoesCuraDeStatus.filter(o => autoStatusConfig[o.id] !== false).reduce((n, o) => n + (o.quantidade ?? 0), 0)} em estoque`}
        dica="Cura veneno, queimadura, paralisia, sono, congelamento e confusao com o item mais barato que resolver."
        ligado={autoToggles.autoStatus}
        aoLigar={(v) => setAutoToggle('autoStatus', v)}
      >
        {/* O bot pega sempre o MAIS BARATO que cobre o status que o POKE tem
            (autoSystem.ts#melhorCuraDeStatus) — um Despertar de 30 no lugar de
            um Full Heal de 120. O checkbox de cada linha NAO escolhe qual
            usar (isso continua automatico): so tira aquele item especifico
            da lista de candidatos, pro jogador guardar um item sem precisar
            desligar a automacao inteira. */}
        <div className="flex flex-col gap-[.25em]">
          {opcoesCuraDeStatus.map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-[.5em] text-menu-muted">
              {/* `min-w-0` no rotulo (PH-260): o `GameCheck` e um flex inline, e
                  sem isto o nome do item empurrava a linha e a contagem saia da
                  janela de 19em. Com ele o nome trunca (com `title`) e o numero
                  fica. */}
              <GameCheck
                className="min-w-0"
                checked={autoStatusConfig[o.id] !== false}
                onChange={(v) => setAutoStatusItem(o.id, v)}
              >
                <span className="truncate" title={o.nome}>{o.nome}</span>
              </GameCheck>
              {/* `shrink-0` (PH-260): a contagem e o dado que decide se a
                  automacao vai parar, e sem ele ela cedia largura pro nome do
                  item — numa janela de 19em, com nome longo, o numero era o que
                  sumia. */}
              <span className={cn('shrink-0 tabular-nums', o.alerta && 'font-semibold text-bad')}>x{o.quantidade}</span>
            </div>
          ))}
        </div>
      </BlocoAuto>

      <BlocoAuto
        titulo="Auto-revive"
        alerta={opcoesRevive.some(o => o.alerta)}
        resumo={opcoesRevive.filter(o => autoStatusConfig[o.id] !== false).map(o => `${o.nome} ×${o.quantidade}`).join(' · ') || 'Nenhum revive marcado'}
        dica="Se o POKE em campo desmaiar, usa um revive marcado da mochila. Com os dois marcados, gasta primeiro o Revive comum."
        ligado={autoToggles.autoRevive}
        aoLigar={(v) => setAutoToggle('autoRevive', v)}
      >
        {/* 06/12/2026 (pedido do dono): cada revive tem a propria caixa, igual
            ao Auto-status. Desmarcar o Max Revive guarda ele pra quando o
            jogador quiser; desmarcar o comum faz o bot so levantar com HP
            cheio. A escolha mora em `autoStatusConfig` (ver
            autoSystem#melhorRevive). */}
        <div className="flex flex-col gap-[.25em]">
          {opcoesRevive.map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-[.5em] text-menu-muted">
              <GameCheck
                className="min-w-0"
                checked={autoStatusConfig[o.id] !== false}
                onChange={(v) => setAutoStatusItem(o.id, v)}
              >
                <span className="truncate" title={o.nome}>{o.nome}</span>
              </GameCheck>
              {/* `shrink-0` (PH-260): a contagem e o dado que decide se a
                  automacao vai parar, e sem ele ela cedia largura pro nome do
                  item — numa janela de 19em, com nome longo, o numero era o que
                  sumia. */}
              <span className={cn('shrink-0 tabular-nums', o.alerta && 'font-semibold text-bad')}>x{o.quantidade}</span>
            </div>
          ))}
        </div>
      </BlocoAuto>

      {/* "Avanço manual de sala" (PH-177/178/179/180/292) SAIU DAQUI na PH-493,
          a pedido do dono do projeto — pedido duas vezes na mesma mensagem.

          Ele não foi só escondido: o campo saiu do estado e TODO leitor dele foi
          cortado (`simulation#stepWorld`, `autoridade#observarQuotaDeSala`,
          `SalaChip`). Esconder o botão deixando o campo persistido de pé
          estrandaria justamente quem o tinha LIGADO — a sala ficaria esperando
          pra sempre um clique num botão que não está mais na tela, e isso lê
          como "a sala travou". */}

      {/* "Avançar de estágio ao concluir" (PH-428) MUDOU DE TELA na PH-490:
          ele agora vive no painel do estágio, na trilha do bioma. A decisão que
          ele governa — repito este estágio ou vou pro seguinte? — é tomada
          olhando a trilha, e aqui ela ficava a dois menus de distância do
          pensamento que a origina.

          O toggle continua o mesmo (`autoToggles.avancarDeEstagio`), global e
          com padrão `false`. O que mudou foi onde se clica nele. */}
    </div>
  )
}

type AbaDoBot = 'automacoes' | 'lure'

const ABAS: { value: AbaDoBot; label: string }[] = [
  { value: 'automacoes', label: 'Rotinas' },
  { value: 'lure', label: 'Lure' },
]

/**
 * O painel inteiro: a fileira de abas + a aba escolhida.
 *
 * Cada aba mantem o PROPRIO `useEffect` de sincronizacao com o servidor (o
 * `sincronizarAuto` manda o batch completo dos dois jeitos), entao trocar de
 * aba nao perde config nem dispara sync a toa — o primeiro disparo de cada uma
 * e ignorado de proposito. Ver a nota longa em `AbaDeAutomacoes`.
 *
 * O tamanho fica aqui uma vez; a densidade vem de recolher detalhes, não de
 * diminuir letras ou alvos de toque.
 */
export function AutoPanel() {
  const [aba, setAba] = useState<AbaDoBot>('automacoes')

  // O tutorial do Bot dispara ao ABRIR este painel, e nao no primeiro boot
  // (PH-507).
  //
  // Ele ERA o primeiro contato do jogador com o jogo: 6 passos sobre regra por
  // especie, prioridade de bola e comportamento em hunt BOSS, antes de ele ter
  // visto uma hunt. Nenhum daqueles passos se decide sem o painel na frente.
  // Aqui a informacao chega no momento em que ela serve — o jogador acabou de
  // abrir os interruptores e precisa saber quais estao ligados.
  //
  // Sem `[]` proposital: o painel monta a cada abertura, e e a montagem que e o
  // gesto. `abrirSeInedito` cuida do "uma vez so" e de nao empilhar com outro
  // tutorial ja aberto.
  useEffect(() => {
    // Na demo quem ensina o Bot e o Prof. Carvalho.
    if (!demoAtiva()) useTutorialStore.getState().abrirSeInedito(TUTORIAL_BOT)
  }, [])

  return (
    <div className="journey-auto flex min-w-0 flex-col gap-[.25em] text-[1.05em]">
      <SegmentedTabs value={aba} onChange={setAba} options={ABAS} />
      {aba === 'automacoes' ? <AbaDeAutomacoes /> : <LurePanel />}
    </div>
  )
}
