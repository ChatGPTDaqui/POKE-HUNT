// Mochila: abas Pokemons/Itens.
//
// O vanilla filtrava os cards ja renderizados via `display:none` em vez de
// re-renderizar, so pra nao perder o foco do input de busca a cada tecla (o
// `refresh()` dele reconstruia o painel inteiro). Em React o input e um node
// estavel entre renders, entao da pra filtrar o array de verdade — esse
// workaround nao precisa ser portado.
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Backpack, Disc, Egg, LockSimple, LockSimpleOpen, Package } from '@phosphor-icons/react'
import { MenuScene, SelectionHint } from '@/components/game/MenuScene'
import { TypeChip } from '@/components/shared/TypeChip'
import { DescricaoDaEspecie } from '@/components/shared/DescricaoDaEspecie'
import { pedirAcao } from '@/data/remote/autoridade'
import { SPECIES, averageIvPercent, type PokeInstance } from '@/data/pokes'
import { ITEMS, SHOP_STOCK } from '@/data/items'
import { TM_ITEMS } from '@/data/maquinas'
import { getAbility, type Ability } from '@/data/abilities'
import type { ElementType } from '@/data/generated/types'
import { rarityRank } from '@/data/rarity'
import { controller } from '@/engine/controller'
import { useGameStateStore, MAX_TEAM_SIZE } from '@/stores/gameStateStore'
import { ListaDeOvos } from '@/features/ovos/CartaoDoOvo'
import { useWorldStore } from '@/stores/worldStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { useDeviceMode } from '@/stores/uiStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { HabilidadeDoPoke } from '@/components/shared/HabilidadeDoPoke'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { PokeNameTag } from '@/components/shared/PokeNameTag'
import { linkarItem, linkarPoke, tratouComoLink } from '@/components/shared/linkarNoChat'
import { GameButton, GameCard, GameCheck, GameIconButton, GameInput, GameSelect, SegmentedTabs, StickyHeader, EstadoVazio } from '@/components/game/controls'
import { FolhaDeDetalhe } from '@/components/celular/FolhaDeDetalhe'
import { Sheet } from '@/components/game/Sheet'
import { GradeDeInventario } from '@/components/game/GradeDeInventario'
import { IconeDeItemNaGrade } from '@/components/shared/IconeDeItemNaGrade'
import { RevelacaoIncremental, useRevelacaoIncremental } from '@/components/game/Paginacao'
import { cn } from '@/lib/utils'
import { AutoVendaPanel, ChipAutoVenda } from './AutoVendaPanel'
import { useMochila } from './useMochila'
import { EstadoDaMochila } from './EstadoDaMochila'
import { LinhaDePrecoNoMercado } from '@/features/mercado/components/ReferenciaDePreco'
import { chaveDeItem, chaveDePoke, faixaDeIv, ivPercentDoPoke } from '@/features/mercado/faixaDeIv'
import { useMercadoStore } from '@/features/mercado/mercadoStore'
import { useUiStore } from '@/stores/uiStore'
import { EnsinarTm } from './EnsinarTm'
import { corDoIv } from './corDoIv'
import { LegendaDoPoke } from './LegendaDoPoke'
import { SorteiosDeIvsEsperando, UsarEstrela } from './SorteioDeIvs'
import { DarItemAoPoke, SeguraveisTab } from './SeguraveisTab'
import { FichaDoItem } from './FichaDoItem'
import { QuemAproveita } from './ListaDeQuemAproveita'
import { GAVETAS, gavetaDe, ordemDaGaveta, type Gaveta } from './categoriasDaMochila'
import { ESTRELA_DE_NATAL } from '@/data/eventoDeNatal'
import { MENTA_DA_NATUREZA } from '@/data/mentaDaNatureza'
import { valorDaMochila } from '@/features/shop/vitrine'
import { fmtCurto } from '@/features/shop/utils'
import { itemCombina, palavrasDaBusca, pokeCombina } from '@/data/buscaDeEspecies'
import './mochila.css'

type SortKey = 'rarity' | 'iv' | 'level'
const SORT_LABELS: Record<SortKey, string> = { rarity: 'Raridade', iv: 'IV', level: 'Nível' }

function sortValue(poke: PokeInstance, key: SortKey): number {
  if (key === 'rarity') return rarityRank(poke.rarity)
  if (key === 'iv') return averageIvPercent(poke.ivs)
  return poke.level
}

function LockButton({ locked, onToggle, carregando }: { locked: boolean; onToggle: () => void; carregando?: boolean }) {
  return (
    <GameIconButton
      variant="ghost"
      carregando={carregando}
      title={locked ? 'Destrancar' : 'Trancar (nunca será vendido)'}
      aria-label={locked ? 'Destrancar' : 'Trancar'}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className={locked ? 'trava-do-slot text-gold' : 'trava-do-slot'}
    >
      {locked ? <LockSimple weight="fill" /> : <LockSimpleOpen />}
    </GameIconButton>
  )
}

function Medidor({ rotulo, valor, max, texto, cor }: { rotulo: string; valor: number; max: number; texto: string; cor: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (valor / max) * 100)) : 0
  return (
    <div className="moc-medidor" style={{ '--medidor': cor } as CSSProperties}>
      <span className="moc-medidor-rotulo">{rotulo}</span>
      <span className="moc-medidor-trilho" role="meter" aria-label={rotulo} aria-valuenow={Math.round(valor)} aria-valuemin={0} aria-valuemax={max}>
        <i style={{ width: `${pct}%` }} />
      </span>
      <span className="moc-medidor-texto">{texto}</span>
    </div>
  )
}

/** Uma linha com o que a mochila guarda: total, shiny, trancados e o melhor IV. */
function ResumoDosPokes({ pokes }: { pokes: PokeInstance[] }) {
  const validos = pokes.filter((p) => p.ivs)
  const shiny = validos.filter((p) => p.isShiny).length
  const trancados = validos.filter((p) => p.locked).length
  const melhorIv = validos.reduce((m, p) => Math.max(m, averageIvPercent(p.ivs)), 0)
  return (
    <div className="moc-resumo">
      <span><b>{validos.length}</b> POKEs</span>
      {shiny > 0 && <span><span aria-hidden>✨</span> <b>{shiny}</b> shiny</span>}
      {trancados > 0 && <span><LockSimple weight="fill" className="text-gold" aria-hidden /> <b>{trancados}</b> {trancados === 1 ? 'trancado' : 'trancados'}</span>}
      {validos.length > 0 && <span>melhor IV <b style={{ color: corDoIv(melhorIv) }}>{melhorIv.toFixed(0)}%</b></span>}
    </div>
  )
}

// Exportada pra teste de rolagem incremental (PH-558), mesmo motivo de
// `ItensTab`/`TmsTab`.
export function PokemonsTab({ autoVenda, autoVendaAberta = false, aoEscolher }: {
  /** Em pé o botão da auto-venda mora aqui, na barra de filtros. */
  autoVenda?: ReactNode
  autoVendaAberta?: boolean
  aoEscolher?: () => void
} = {}) {
  // A mochila nao vem mais no carregamento da pagina — chega quando uma tela
  // que a usa abre. Ver `useMochila`/`mochilaStore`.
  const { carregada } = useMochila()
  const bagPokes = useGameStateStore((s) => s.bagPokes)
  const teamLength = useGameStateStore((s) => s.team.length)
  const ovosNaEquipe = useGameStateStore((s) => s.ovos.filter((o) => o.naEquipe).length)
  const moveBagToTeam = useGameStateStore((s) => s.moveBagToTeam)
  const updatePokeInstance = useGameStateStore((s) => s.updatePokeInstance)
  const showProfile = usePokeProfileStore((s) => s.showProfile)
  const acao = useAcaoPendente()
  const { compacto, mode } = useDeviceMode()
  const emPe = mode === 'compacto'

  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('rarity')
  const [sortDesc, setSortDesc] = useState(true)
  const [shinyOnly, setShinyOnly] = useState(false)
  // Qual POKE a ficha embaixo da grade mostra. A grade e um quadrado com sprite:
  // nome, HP, IV e as acoes que ficavam na linha nao cabem dentro do slot, e o
  // que os recebe e a ficha.
  const [foco, setFoco] = useState<string | null>(null)

  const visible = useMemo(() => {
    const palavras = palavrasDaBusca(search)
    return [...bagPokes]
      .filter((poke) => {
        const species = SPECIES[poke.speciesId]
        // Guard herdado do vanilla: POKE com dado quebrado (save legado sem
        // ivs) nao pode derrubar a lista inteira.
        if (!species || !poke.ivs) {
          console.warn('BagMenu: pulando POKE com dados invalidos', poke)
          return false
        }
        if (shinyOnly && !poke.isShiny) return false
        return pokeCombina(poke, palavras)
      })
      // Ordena uma COPIA: `bagPokes` e a ordem real de captura, e reordenar o
      // array da store mudaria o save por causa de um filtro de tela.
      .sort((a, b) => {
        const diff = sortValue(a, sortKey) - sortValue(b, sortKey)
        return sortDesc ? -diff : diff
      })
  }, [bagPokes, search, sortKey, sortDesc, shinyOnly])

  // Revela DEPOIS de filtrar/ordenar: a busca continua varrendo a mochila
  // inteira, so a renderizacao e limitada — ver a nota em Paginacao.tsx.
  const revelacao = useRevelacaoIncremental(visible, `${search}|${sortKey}|${sortDesc}|${shinyOnly}`)

  // Sem POKEs a barra de filtros não existe, mas a auto-venda precisa continuar ao
  // alcance: ligada, é ela que deixa a mochila vazia.
  const soAutoVenda = emPe && autoVenda ? <div className="inventory-toolbar">{autoVenda}</div> : null
  if (!carregada) return <>{soAutoVenda}<EstadoDaMochila /></>
  if (bagPokes.length === 0) return <>{soAutoVenda}<EstadoVazio icone={<Backpack weight="duotone" />} titulo="Nenhum POKE na mochila">Capturas que não cabem na equipe vêm para cá.</EstadoVazio></>

  // Ovo na equipe ocupa vaga (20/10/2026).
  const canMove = teamLength + ovosNaEquipe < MAX_TEAM_SIZE
  // Da lista FILTRADA e nao da pagina: trocar de pagina ou de filtro nao pode
  // apagar a ficha do POKE escolhido, mas mover um POKE pra equipe (que o tira
  // de `bagPokes`) tem que apagar.
  const pokeEmFoco = foco != null ? visible.find((p) => p.uid === foco) ?? null : null

  return (
    <div className="encaixe-coluna flex flex-col gap-[.3em]">
      {/* Uma linha so. Com o checkbox de shiny em linha propria (ele ocupa a
          largura inteira por ser um `<label>` com 44px de alvo), o cabeçalho de
          filtros comia 180px dos ~470px uteis do celular. Como CHIP ele cabe ao
          lado dos outros tres controles e o estado continua obvio. */}
      {/* Auditoria dos menus (26/11/2026): em 375px o Shiny caia sozinho numa
          segunda fileira. No celular a busca ocupa a primeira linha inteira e
          ordem + Shiny dividem a segunda; no PC tudo cabe numa so. */}
      <div className="inventory-toolbar">
        <GameInput
          placeholder="Nome, tipo, habilidade, golpe..."
          aria-label="Buscar POKE na mochila"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-[5em] flex-[1_1_6em]"
        />
        <GameSelect aria-label="Ordenar por" className="shrink-0" value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
          {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
            <option key={key} value={key}>{SORT_LABELS[key]}</option>
          ))}
        </GameSelect>
        <GameButton
          className="min-w-[44px] justify-center"
          onClick={() => setSortDesc((d) => !d)}
          aria-label={sortDesc ? 'Maior primeiro' : 'Menor primeiro'}
          title={sortDesc ? 'Maior primeiro' : 'Menor primeiro'}
        >
          {sortDesc ? <ArrowDown /> : <ArrowUp />}
        </GameButton>
        {/* Caixa, e nao botao (PH-112). Aqui havia um `GameButton` justamente
            porque "a caixinha some no meio de uma fileira de filtros e o alvo de
            toque fica pequeno demais no celular" — decisao revertida por pedido
            explicito, pra o filtro de Shiny ter UMA forma so no jogo inteiro em
            vez de quatro. Se o alvo pequeno incomodar em 390px, o caminho e dar
            padding ao `GameCheck` da fileira, e nao voltar o botao so aqui: isso
            traria de volta a inconsistencia que o pedido veio resolver. */}
        <GameCheck checked={shinyOnly} onChange={setShinyOnly} className="shrink-0">Shiny</GameCheck>
        {emPe && autoVenda}
      </div>

      {!emPe && <ResumoDosPokes pokes={bagPokes} />}

      {visible.length === 0 ? (
        <p className="text-menu-muted">Nenhum POKE encontrado.</p>
      ) : (
        <div className="inventory-workspace">
          {/* Grade, e nao uma linha por POKE (PH-118). Trancado e shiny
              aparecem no proprio slot: numa grade o texto sai, e sem a marca o
              jogador so descobriria a trava ao tentar usar o POKE. */}
          <GradeDeInventario
            rotuloDoGrupo="POKEs da mochila"
            alturaMaxEm={20}
            selecionado={foco}
            ref={revelacao.containerRef}
            onScroll={revelacao.aoRolar}
            onSelecionar={(uid, evento) => {
              const poke = visible.find((p) => p.uid === uid)
              // Shift+clique continua linkando no chat, como fazia na linha.
              if (poke && tratouComoLink(evento, () => linkarPoke(poke, SPECIES[poke.speciesId]))) return
              setFoco(uid)
              aoEscolher?.()
            }}
            slots={revelacao.mostrados.map((poke) => {
              const species = SPECIES[poke.speciesId]
              return {
                id: poke.uid,
                rotulo: [
                  `${species.name} Lv${poke.level}`,
                  `IV ${averageIvPercent(poke.ivs).toFixed(0)}%`,
                  poke.isShiny ? 'shiny' : null,
                  poke.locked ? 'trancado' : null,
                ].filter(Boolean).join(' · '),
                aro: poke.locked ? 'border-gold/50' : undefined,
                marca: poke.locked
                  ? <LockSimple weight="fill" className="text-gold" />
                  : poke.isShiny ? <span aria-hidden>✨</span> : undefined,
                legenda: emPe ? <LegendaDoPoke poke={poke} /> : undefined,
                conteudo: <PokeSwatch species={species} isShiny={poke.isShiny} poke={poke} size={2.4} semDica={emPe} />,
              }
            })}
          />

          <FolhaDeDetalhe winKey="mochila:poke" aberta={pokeEmFoco != null && !(emPe && autoVendaAberta)} onFechar={() => setFoco(null)}
            titulo={pokeEmFoco ? SPECIES[pokeEmFoco.speciesId].name : ''}
            vazio={<SelectionHint>Selecione um Pokémon para ver seus atributos e colocar na equipe.</SelectionHint>}>
          {pokeEmFoco && (
            <GameCard
              title="Clique para ver o perfil · Shift+clique para linkar no chat"
              onClick={(e) => {
                const species = SPECIES[pokeEmFoco.speciesId]
                if (tratouComoLink(e, () => linkarPoke(pokeEmFoco, species))) return
                showProfile(pokeEmFoco, species, undefined, visible)
              }}
              className="inventory-detail"
            >
              <PokeSwatch
                species={SPECIES[pokeEmFoco.speciesId]}
                isShiny={pokeEmFoco.isShiny}
                poke={pokeEmFoco}
                size={3.8}
              />
              <div className="detail-identity">
                <div className="flex flex-wrap items-center gap-[.4em]">
                  <PokeNameTag poke={pokeEmFoco} species={SPECIES[pokeEmFoco.speciesId]} />
                  <span className="text-menu-muted">Lv{pokeEmFoco.level}</span>
                </div>
                <Medidor rotulo="HP" valor={pokeEmFoco.hp} max={pokeEmFoco.stats.hp}
                  texto={`${Math.floor(pokeEmFoco.hp)}/${pokeEmFoco.stats.hp}`} cor="var(--color-hp)" />
                <Medidor rotulo="IV" valor={averageIvPercent(pokeEmFoco.ivs)} max={100}
                  texto={`${averageIvPercent(pokeEmFoco.ivs).toFixed(0)}%`} cor={corDoIv(averageIvPercent(pokeEmFoco.ivs))} />
                <div className="mt-[.4em] flex flex-wrap gap-[.25em]">
                  {[SPECIES[pokeEmFoco.speciesId].type, SPECIES[pokeEmFoco.speciesId].type2].map((type) => type && <TypeChip key={type} type={type} />)}
                </div>
                <HabilidadeDoPoke poke={pokeEmFoco} className="mt-[.4em] text-[.85em]" />
                <DescricaoDaEspecie speciesId={pokeEmFoco.speciesId} className="mt-[.4em]" />
                {/* Preco medio do grupo (espécie + shiny + faixa de IV) — 27/10/2026. */}
                <LinhaDePrecoNoMercado chave={chaveDePoke(pokeEmFoco.speciesId, !!pokeEmFoco.isShiny, ivPercentDoPoke(pokeEmFoco.ivs))} />
              </div>
              <div className="detail-actions">
              <GameButton onClick={(e) => { e.stopPropagation(); showProfile(pokeEmFoco, SPECIES[pokeEmFoco.speciesId], undefined, visible) }}>Ver perfil</GameButton>
              {/* "Ver no mercado" (28/10/2026): abre o Mercado na pagina do grupo
                  deste POKE (espécie + shiny + faixa de IV). Vale tambem pro
                  travado — ver o preco nao e anunciar. */}
              <GameButton
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation()
                  useMercadoStore.getState().verNoMercado({
                    speciesId: pokeEmFoco.speciesId,
                    isShiny: !!pokeEmFoco.isShiny,
                    ivFaixa: faixaDeIv(ivPercentDoPoke(pokeEmFoco.ivs)),
                    currency: 'gold',
                  })
                  useUiStore.getState().openScreen('mercado')
                }}
              >
                Ver no mercado
              </GameButton>
              <LockButton
                locked={Boolean(pokeEmFoco.locked)}
                carregando={acao.isPending(`lock:${pokeEmFoco.uid}`)}
                onToggle={() => {
                  void acao.run(`lock:${pokeEmFoco.uid}`, () =>
                    pedirAcao({ tipo: 'alternarTravaPoke', pokeUid: pokeEmFoco.uid }, () =>
                      updatePokeInstance(pokeEmFoco.uid, (p) => ({ ...p, locked: !p.locked }))),
                  )
                }}
              />
              {canMove ? (
                <GameButton
                  variant="primary"
                  carregando={acao.isPending(`team:${pokeEmFoco.uid}`)}
                  disabled={acao.pendingKey != null}
                  title="Mover para a equipe"
                  aria-label="Mover para a equipe"
                  onClick={(e) => {
                    e.stopPropagation()
                    void acao.run(`team:${pokeEmFoco.uid}`, () =>
                      pedirAcao({ tipo: 'porNaEquipe', pokeUid: pokeEmFoco.uid }, () => { moveBagToTeam(pokeEmFoco.uid) }),
                    )
                  }}
                >
                  {compacto ? 'Equipar' : 'Mover p/ equipe'}
                </GameButton>
              ) : (
                <span className="text-[.78em] text-menu-muted">Equipe cheia</span>
              )}
              </div>
            </GameCard>
          )}
          </FolhaDeDetalhe>
        </div>
      )}

      {emPe ? <ResumoDosPokes pokes={bagPokes} /> : <RevelacaoIncremental estado={revelacao} rotulo="POKEs" />}
    </div>
  )
}

// Exportada pra `mochilaEmGrade.test.tsx` monta-la sem passar pela aba de POKEs,
// que carrega a mochila do servidor na montagem. `BagMenu` continua sendo o
// unico ponto de entrada de verdade.
export function ItensTab() {
  const naHunt = useGameStateStore((s) => s.currentMapId != null)
  const emPe = useDeviceMode().mode === 'compacto'
  const items = useGameStateStore((s) => s.items)
  const lockedItems = useGameStateStore((s) => s.lockedItems)
  const toggleItemLock = useGameStateStore((s) => s.toggleItemLock)
  const hasStarter = useGameStateStore((s) => s.team.length > 0)
  const fainted = useWorldStore((s) => Boolean(s.player?.fainted))
  // HP do POKE em campo vem do `worldStore` durante a hunt (ver a nota de
  // arquitetura em engine/controller.ts); fora dela o mundo do Hospital carrega
  // o mesmo POKE, entao esta leitura vale nos dois casos.
  const vidaCheia = useWorldStore((s) => {
    const p = s.player?.poke
    return p != null && p.hp >= p.stats.hp
  })
  const acao = useAcaoPendente()
  // Ver a nota da aba Pokemons: o slot e um quadrado com sprite, entao nome,
  // descricao e acoes moram na ficha, e nao dentro dele.
  const [foco, setFoco] = useState<string | null>(null)

  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState<Gaveta | 'todos'>('todos')

  // Memo pra `usePaginacao` nao recortar um array novo a cada render (o objeto
  // `items` muda de identidade em todo flush do servidor).
  //
  // Item TRANCADO vai pro fim da lista (pedido explicito). O criterio de
  // desempate continua sendo o nome, e nao a ordem de chegada do objeto: sem
  // ele, destrancar um item o mandaria pra uma posicao aleatoria em vez de
  // devolve-lo ao lugar de onde saiu.
  const ids = useMemo(
    () => Object.keys(items)
      .filter((id) => items[id] > 0 && ITEMS[id])
      .sort((a, b) => {
        const travaA = lockedItems[a] ? 1 : 0
        const travaB = lockedItems[b] ? 1 : 0
        if (travaA !== travaB) return travaA - travaB
        // Mesma ordem das gavetas (Captura, Cura, ... TMs): a grade se lê por
        // blocos de cor em vez de alfabeto.
        const gav = ordemDaGaveta(ITEMS[a]) - ordemDaGaveta(ITEMS[b])
        if (gav !== 0) return gav
        return ITEMS[a].name.localeCompare(ITEMS[b].name)
      }),
    [items, lockedItems],
  )
  // A lista de itens tambem pagina: com as 17 Stones + bolas/pocoes/revives ela
  // ja passa de 30 linhas, cada uma com icone proprio.
  const filtrados = useMemo(() => ids.filter((id) =>
    itemCombina(id, palavrasDaBusca(busca))
    && (categoria === 'todos' || gavetaDe(ITEMS[id]) === categoria),
  ), [ids, busca, categoria])
  // Só as gavetas que têm alguma coisa: chip "Varas (0)" é ruído.
  const gavetas = useMemo(() => GAVETAS
    .map((g) => ({ ...g, n: ids.filter((id) => gavetaDe(ITEMS[id]) === g.id).length }))
    .filter((g) => g.n > 0), [ids])
  const valorTotal = useMemo(
    () => valorDaMochila(items, lockedItems, (id) => ITEMS[id]?.sellPrice ?? 0),
    [items, lockedItems],
  )
  const revelacao = useRevelacaoIncremental(filtrados, `${busca}|${categoria}`)

  if (ids.length === 0) return <><SorteiosDeIvsEsperando /><EstadoVazio icone={<Package weight="duotone" />} titulo="Nenhum item">Itens caem das hunts e podem ser comprados na Loja.</EstadoVazio></>

  // Da lista inteira e nao da pagina, pelo mesmo motivo da aba Pokemons. Item
  // que zerou (usado, vendido) sai de `ids` e a ficha fecha junto.
  const itemEmFoco = foco != null && filtrados.includes(foco) ? ITEMS[foco] : null
  const podeUsar = itemEmFoco != null && hasStarter && (itemEmFoco.kind === 'revive'
    ? fainted
    : itemEmFoco.kind === 'potion' ? !fainted && !vidaCheia : false)

  // O que dá para fazer com o item. Na tela larga embaixo da grade; em pé, na folha.
  const usarAgora = <>
      {itemEmFoco?.kind === 'held' && <DarItemAoPoke key={itemEmFoco.id} itemId={itemEmFoco.id} />}
      {itemEmFoco?.id === ESTRELA_DE_NATAL && <UsarEstrela />}
      {itemEmFoco?.id === MENTA_DA_NATUREZA && (naHunt
        ? <p className="text-[.78em] text-menu-muted">A Melissa fica no Hospital. Volte da caçada para usar a Menta.</p>
        : <GameButton block variant="primary" onClick={() => useUiStore.getState().openScreen('herbalista')}>Falar com a Melissa</GameButton>)}
      {itemEmFoco?.kind === 'tm' && <EnsinarTm key={itemEmFoco.id} itemId={itemEmFoco.id} />}
  </>

  return (
    <div className="encaixe-coluna flex flex-col gap-[.3em]">
      <SorteiosDeIvsEsperando />
      {/* Busca na MESMA linha dos filtros (10/12/2026): em linha propria ela e o
          cabecalho comiam quase um terco da tela do celular. Gavetas em chips, e
          nao num <select>: o jogador ve de cara o que tem (e quanto). */}
      <div className="moc-gavetas" role="radiogroup" aria-label="Categoria dos itens">
        <GameInput aria-label="Buscar item" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar…" className="min-w-[5em] flex-[1_1_6em]" />
        <button type="button" role="radio" aria-checked={categoria === 'todos'} className="moc-gaveta"
          onClick={() => setCategoria('todos')}>
          Todos <span className="moc-gaveta-n">{ids.length}</span>
        </button>
        {gavetas.map((g) => (
          <button key={g.id} type="button" role="radio" aria-checked={categoria === g.id} className="moc-gaveta"
            style={{ '--gaveta': g.cor } as CSSProperties}
            onClick={() => setCategoria(categoria === g.id ? 'todos' : g.id)}>
            {g.nome} <span className="moc-gaveta-n">{g.n}</span>
          </button>
        ))}
      </div>
      <span className="text-[.75em] text-menu-muted">
        {filtrados.length} {filtrados.length === 1 ? 'tipo' : 'tipos'}
        {valorTotal > 0 && <> · vender tudo rende <b className="text-gold">{fmtCurto(valorTotal)}</b> de ouro</>}
      </span>
      <div className="inventory-workspace">
      {/* Grade, e nao uma linha por item (PH-118). O contador do slot e o
          "x30" que estava no texto da linha, e ele fica visivel em TODOS os
          itens de uma vez em vez de so no selecionado. */}
      <GradeDeInventario
        rotuloDoGrupo="Itens da mochila"
        dica={(id) => <QuemAproveita itemId={id} comNome />}
        alturaMaxEm={20}
        selecionado={foco}
        ref={revelacao.containerRef}
        onScroll={revelacao.aoRolar}
        onSelecionar={(id, evento) => {
          // Shift+clique continua linkando no chat, como fazia na linha.
          if (tratouComoLink(evento, () => linkarItem(ITEMS[id], items[id]))) return
          setFoco(id)
        }}
        slots={revelacao.mostrados.map((itemId) => {
          const travado = Boolean(lockedItems[itemId])
          return {
            id: itemId,
            rotulo: `${ITEMS[itemId].name} (x${items[itemId]})${travado ? ' — trancado' : ''}`,
            contador: items[itemId],
            legenda: emPe ? ITEMS[itemId].name : undefined,
            aro: travado ? 'border-gold/50' : undefined,
            marca: travado ? <LockSimple weight="fill" className="text-gold" /> : undefined,
            conteudo: <IconeDeItemNaGrade itemId={itemId} nome={ITEMS[itemId].name} />,
          }
        })}
      />

      <FolhaDeDetalhe winKey="mochila:item" titulo={itemEmFoco?.name ?? ''} aberta={itemEmFoco != null} onFechar={() => setFoco(null)}
        vazio={<SelectionHint>Selecione um item para ver seu efeito e as ações disponíveis.</SelectionHint>}>
      {itemEmFoco && (
        <GameCard
          title="Shift+clique para linkar no chat"
          onClick={(e) => { tratouComoLink(e, () => linkarItem(itemEmFoco, items[itemEmFoco.id])) }}
          className={cn('inventory-detail', lockedItems[itemEmFoco.id] && 'border-gold/40')}
        >
          <FichaDoItem
            item={itemEmFoco}
            quantidade={items[itemEmFoco.id]}
            travado={Boolean(lockedItems[itemEmFoco.id])}
            acoes={<>
              <LockButton
                locked={Boolean(lockedItems[itemEmFoco.id])}
                carregando={acao.isPending(`lock:${itemEmFoco.id}`)}
                onToggle={() => {
                  void acao.run(`lock:${itemEmFoco.id}`, () =>
                    pedirAcao({ tipo: 'alternarTravaItem', itemId: itemEmFoco.id }, () => toggleItemLock(itemEmFoco.id)),
                  )
                }}
              />
              {/* "Usar" so aparece quando de fato faz alguma coisa AGORA: pocao
                  com o POKE ferido, revive com ele desmaiado. Um botao que sempre
                  existe e sempre recusa e pior que a ausencia dele.

                  `vidaCheia` entrou junto com a recusa no servidor: antes a pocao
                  era consumida por nada nesse caso, e so tirar o desperdicio
                  deixaria a UI oferecendo um botao que sempre da erro. */}
              {podeUsar && (
                <GameButton variant="primary" onClick={(e) => { e.stopPropagation(); controller.useItem(itemEmFoco.id) }}>Usar</GameButton>
              )}
              {/* Vendido na Loja: um toque leva para repor. */}
              {SHOP_STOCK.some((s) => s.itemId === itemEmFoco.id) && (
                <GameButton variant="ghost" onClick={(e) => { e.stopPropagation(); useUiStore.getState().openScreen('loja') }}>
                  Comprar mais
                </GameButton>
              )}
            </>}
          />
          <LinhaDePrecoNoMercado chave={chaveDeItem(itemEmFoco.id)} />
        </GameCard>
      )}
      {emPe && usarAgora}
      </FolhaDeDetalhe>
      </div>

      {filtrados.length === 0
        ? <p className="text-[.85em] text-menu-muted">Nenhum item encontrado.</p>
        : <RevelacaoIncremental estado={revelacao} rotulo="itens" />}
      {!emPe && usarAgora}
    </div>
  )
}

// Catalogo derivado uma vez (como `TMS_DROPAVEIS` em maquinas.ts): o golpe de
// cada TM nao muda em runtime, entao resolver `getAbility` por TM a cada
// render da aba seria trabalho refeito atoa.
const ABILITY_POR_TM: Record<string, Ability | null> = Object.fromEntries(
  Object.values(TM_ITEMS).map((tm) => [tm.id, getAbility(tm.golpe)]),
)

const TODOS_OS_TIPOS = 'todos' as const

// Aba dedicada as TMs (PH-556): a lista generica de Itens ja misturava TM com
// pocao e bola, sem jeito de ver dano/categoria/AoE sem abrir uma por uma. Ela
// SO lista o que esta na mochila (igual as outras duas abas) — nao e um
// catalogo do jogo inteiro, que exigiria uma fonte de dado nova e destacar
// posse. Reaproveita `EnsinarTm` pro detalhe+ensino: a logica de compatibilidade
// por especie e o fluxo de consumo da TM ja vivem la, e duplicar aqui divergiria
// cedo ou tarde.
// Exportada pra tmsTab.test.tsx, mesmo motivo de `ItensTab`.
export function TmsTab() {
  const items = useGameStateStore((s) => s.items)
  const lockedItems = useGameStateStore((s) => s.lockedItems)
  const toggleItemLock = useGameStateStore((s) => s.toggleItemLock)
  const acao = useAcaoPendente()
  const emPe = useDeviceMode().mode === 'compacto'
  const [foco, setFoco] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState<ElementType | typeof TODOS_OS_TIPOS>(TODOS_OS_TIPOS)
  const [sortDesc, setSortDesc] = useState(true)

  const idsTm = useMemo(
    () => Object.keys(items).filter((id) => items[id] > 0 && ITEMS[id]?.kind === 'tm'),
    [items],
  )

  const tiposComTm = useMemo(() => {
    const presentes = new Set<ElementType>()
    for (const id of idsTm) {
      const tipo = ABILITY_POR_TM[id]?.type
      if (tipo) presentes.add(tipo)
    }
    return [...presentes].sort()
  }, [idsTm])

  const filtrados = useMemo(() => {
    const palavras = palavrasDaBusca(busca)
    return idsTm
      .filter((id) => {
        const ability = ABILITY_POR_TM[id]
        if (tipoFiltro !== TODOS_OS_TIPOS && ability?.type !== tipoFiltro) return false
        return itemCombina(id, palavras)
      })
      .sort((a, b) => {
        const diff = (ABILITY_POR_TM[a]?.power ?? 0) - (ABILITY_POR_TM[b]?.power ?? 0)
        return sortDesc ? -diff : diff
      })
  }, [idsTm, busca, tipoFiltro, sortDesc])
  const revelacao = useRevelacaoIncremental(filtrados, `${busca}|${tipoFiltro}|${sortDesc}`)
  const mostradas = revelacao.mostrados

  if (idsTm.length === 0) return <EstadoVazio icone={<Disc weight="duotone" />} titulo="Nenhuma TM na mochila" />

  const itemEmFoco = foco != null && idsTm.includes(foco) ? TM_ITEMS[foco] : null
  const abilityEmFoco = itemEmFoco ? ABILITY_POR_TM[itemEmFoco.id] : null

  return (
    <div className="encaixe-coluna flex flex-col gap-[.3em]">
      <div className="inventory-toolbar">
        <GameInput
          placeholder="Buscar TM ou golpe..."
          aria-label="Buscar TM"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="min-w-[6em] flex-1"
        />
        <GameSelect
          aria-label="Filtrar por tipo de golpe"
          value={tipoFiltro}
          onChange={(e) => setTipoFiltro(e.target.value as ElementType | typeof TODOS_OS_TIPOS)}
        >
          <option value={TODOS_OS_TIPOS}>Todos os tipos</option>
          {tiposComTm.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}
        </GameSelect>
        <GameButton
          onClick={() => setSortDesc((d) => !d)}
          aria-label={sortDesc ? 'Maior poder primeiro' : 'Menor poder primeiro'}
          title={sortDesc ? 'Maior poder primeiro' : 'Menor poder primeiro'}
        >
          {sortDesc ? <ArrowDown /> : <ArrowUp />}
        </GameButton>
      </div>

      <div className="inventory-workspace">
        <GradeDeInventario
          rotuloDoGrupo="TMs da mochila"
          dica={(id) => <QuemAproveita itemId={id} comNome />}
          alturaMaxEm={20}
          selecionado={foco}
          ref={revelacao.containerRef}
          onScroll={revelacao.aoRolar}
          onSelecionar={(id, evento) => {
            if (tratouComoLink(evento, () => linkarItem(ITEMS[id], items[id]))) return
            setFoco(id)
          }}
          slots={mostradas.map((id) => {
            const travado = Boolean(lockedItems[id])
            const ability = ABILITY_POR_TM[id]
            return {
              id,
              rotulo: [
                `${TM_ITEMS[id].name} (x${items[id]})`,
                ability ? `${ability.type} · Poder ${ability.power > 0 ? ability.power : '—'}` : null,
                travado ? 'trancado' : null,
              ].filter(Boolean).join(' · '),
              contador: items[id],
              legenda: emPe ? ability?.name ?? TM_ITEMS[id].name : undefined,
              aro: travado ? 'border-gold/50' : undefined,
              marca: travado ? <LockSimple weight="fill" className="text-gold" /> : undefined,
              conteudo: <IconeDeItemNaGrade itemId={id} nome={TM_ITEMS[id].name} />,
            }
          })}
        />

        <FolhaDeDetalhe winKey="mochila:tm" titulo={itemEmFoco?.name ?? ''} aberta={itemEmFoco != null} onFechar={() => setFoco(null)}
          vazio={<SelectionHint>Selecione uma TM para ver o golpe e ensiná-lo.</SelectionHint>}>
        {itemEmFoco && (
          // PH-562: a ficha e o EnsinarTm (detalhe completo + ensinar) vivem
          // JUNTOS na coluna da direita — antes o EnsinarTm renderizava full
          // width ABAIXO do workspace inteiro, deixando esta coluna curta (so
          // icone+nome+cadeado) com uma sobra vazia embaixo dela ate o
          // EnsinarTm comecar la embaixo. Achado com screenshot real pelo dono
          // do projeto.
          <div className="flex flex-col gap-[.5em]">
            <GameCard
              title="Shift+clique para linkar no chat"
              onClick={(e) => { tratouComoLink(e, () => linkarItem(itemEmFoco, items[itemEmFoco.id])) }}
              className={cn('inventory-detail', lockedItems[itemEmFoco.id] && 'border-gold/40')}
            >
              <span className="journey-item-stage"><IconeDeItemNaGrade itemId={itemEmFoco.id} nome={itemEmFoco.name} tamanho="4.5em" /></span>
              <div className="detail-identity">
                <div className="font-medium">
                  {itemEmFoco.name} <span className="text-menu-muted">x{items[itemEmFoco.id]}</span>
                </div>
                {abilityEmFoco && (
                  <div className="mt-[.2em] flex flex-wrap items-center gap-[.3em]">
                    <TypeChip type={abilityEmFoco.type} full />
                  </div>
                )}
              </div>
              <div className="detail-actions">
                <LockButton
                  locked={Boolean(lockedItems[itemEmFoco.id])}
                  carregando={acao.isPending(`lock:${itemEmFoco.id}`)}
                  onToggle={() => {
                    void acao.run(`lock:${itemEmFoco.id}`, () =>
                      pedirAcao({ tipo: 'alternarTravaItem', itemId: itemEmFoco.id }, () => toggleItemLock(itemEmFoco.id)),
                    )
                  }}
                />
              </div>
            </GameCard>
            <EnsinarTm key={itemEmFoco.id} itemId={itemEmFoco.id} />
          </div>
        )}
        </FolhaDeDetalhe>
      </div>

      {filtrados.length === 0
        ? <p className="text-[.85em] text-menu-muted">Nenhuma TM encontrada.</p>
        : <RevelacaoIncremental estado={revelacao} rotulo="TMs" />}
    </div>
  )
}

// Ovos do mural de contratos (20/10/2026): ficam aqui ate o jogador levar pra
// equipe, onde chocam com os abates.
function OvosTab() {
  const n = useGameStateStore((s) => s.ovos.length)
  if (n === 0) return <EstadoVazio icone={<Egg weight="duotone" />} titulo="Nenhum ovo">Cumpra contratos em Contratos para ganhar ovos.</EstadoVazio>
  return <ListaDeOvos onde="todos" />
}

export function BagMenu() {
  const [tab, setTab] = useState<'pokemons' | 'itens' | 'tms' | 'seguraveis' | 'ovos'>('pokemons')
  const nOvos = useGameStateStore((s) => s.ovos.length)
  const [autoVendaAberta, setAutoVendaAberta] = useState(false)
  const emPe = useDeviceMode().mode === 'compacto'
  const chip = <ChipAutoVenda aberto={autoVendaAberta} onToggle={() => setAutoVendaAberta((v) => !v)} />
  return (
    <MenuScene encaixe={tab === 'pokemons' || tab === 'itens' || tab === 'tms'}>
      <StickyHeader>
        {/* Abas e gatilho da auto-venda na MESMA fileira. As duas abas usavam
            190px dos 374 uteis e o resto era vidro vazio, enquanto a auto-venda
            gastava uma linha inteira logo abaixo. */}
        <div className="flex flex-wrap items-center gap-[.4em]">
          <SegmentedTabs
            className={emPe ? 'abas-cheias' : 'max-w-full'}
            value={tab}
            onChange={(nova) => { setTab(nova); if (emPe) setAutoVendaAberta(false) }}
            options={[
              { value: 'pokemons', label: 'Pokémon' },
              { value: 'itens', label: 'Itens' },
              { value: 'tms', label: 'TMs' },
              { value: 'seguraveis', label: 'Seguráveis' },
              { value: 'ovos', label: nOvos > 0 ? `Ovos (${nOvos})` : 'Ovos' },
            ]}
          />
          {tab === 'pokemons' && !emPe && <div className="ml-auto min-w-0">{chip}</div>}
        </div>
        {tab === 'pokemons' && autoVendaAberta && !emPe && <AutoVendaPanel />}
      </StickyHeader>
      {tab === 'pokemons' ? <PokemonsTab autoVenda={chip} autoVendaAberta={autoVendaAberta} aoEscolher={() => { if (emPe) setAutoVendaAberta(false) }} /> : tab === 'itens' ? <ItensTab /> : tab === 'tms' ? <TmsTab /> : tab === 'seguraveis' ? <SeguraveisTab /> : <OvosTab />}
      {tab === 'pokemons' && autoVendaAberta && emPe && (
        <Sheet winKey="mochila:auto-venda" snap="conteudo" zIndex={34} backdrop={false} title="Auto-venda" bodyClassName="folha-detalhe"
          onClose={() => setAutoVendaAberta(false)}>
          <AutoVendaPanel />
        </Sheet>
      )}
    </MenuScene>
  )
}
