// Montador de equipe (23/10/2026, design aprovado pelo dono): um componente so
// pra escalar POKEs em vagas, escolher os golpes de cada um e COMO ele escolhe
// o golpe na luta — Rotacao (ordem 1→2→3→4), Inteligente (le o oponente e
// usa o de mais dano) ou Tatica (Inteligente que tambem usa golpe de apoio). Usado no Build do PvP e na defesa do ginasio.
//
// REFEITO em 22/12/2026 (pedido do dono): a grade de cartoes virou uma FILA
// numerada, porque a ordem e a ordem de entrada na luta. Reordena arrastando
// pelo numero ou pelas setas (dedo, mouse e teclado), e escolher um POKE ja pula
// pra proxima vaga vazia.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowsClockwise, ArrowUp, Brain, DotsSixVertical, Lock, MagicWand, Strategy, Sword, Trash, Warning, X } from '@phosphor-icons/react'
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type Modifier } from '@dnd-kit/core'
import { SortableContext, arrayMove, verticalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GameButton, SectionLabel } from '@/components/game/controls'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { TypeChip } from '@/components/shared/TypeChip'
import { Explicacao } from '@/components/shared/Explicacao'
import { EXPLICA_TATICA } from '@/components/hud/BotaoTatica'
import { FolhaDeDetalhe } from '@/components/celular/FolhaDeDetalhe'
import { useDeviceMode } from '@/stores/uiStore'
import './montador.css'
import { bestOffensiveMultiplier } from '@/data/typeMatchups'
import { SPECIES, averageIvPercent, type PokeInstance, type Species } from '@/data/pokes'
import { MAX_ACTIVE_ABILITIES, golpesAprendidosAte } from '@/data/activeAbilities'
import { getAbility } from '@/data/abilities'
import { useToastStore } from '@/stores/toastStore'
import { usePokeProfileStore } from '@/stores/pokeProfileStore'
import { Paginacao, usePaginacao } from '@/components/game/Paginacao'
import { palavrasDaBusca, pokeCombina } from '@/data/buscaDeEspecies'

export interface SlotDeEquipe {
  pokemonId: string
  /** Vazio = usa os golpes ativos do POKE. */
  golpes: string[]
  /** true = Rotacao (segue a ordem); false = Inteligente. */
  rotacao: boolean
  /** true = Tatica (buffs, debuffs e status quando compensa); vale so com `rotacao` false. */
  tatica?: boolean
}

/** A fila so anda pra cima e pra baixo. */
const soNaVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 })
const telaDeToque = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches === true

export const EXPLICA_INTELIGENTE = 'Analisa o oponente da vez — tipo, resistências e defesas — e usa o golpe que causa mais dano nele.'
export const EXPLICA_ROTACAO = 'Usa os golpes na ordem 1 → 2 → 3 → 4 e recomeça. Golpe em recarga é pulado até ficar pronto.'

function golpesConhecidos(poke: PokeInstance, species: Species): string[] {
  return [...new Set([...golpesAprendidosAte(species, poke.level), ...(poke.golpesDeMaquina ?? [])])]
}

export function MontadorDeEquipe({
  slots, onMudar, candidatos, vagas = 6, desabilitado = false, carregandoCandidatos = false,
  filtro, motivoDeBloqueio, infoDoPoke, textoDoFiltro, maxPorEspecie, rivais, forca, sugerir,
}: {
  slots: SlotDeEquipe[]
  onMudar: (slots: SlotDeEquipe[]) => void
  candidatos: Map<string, PokeInstance>
  vagas?: number
  desabilitado?: boolean
  carregandoCandidatos?: boolean
  /** Quem pode entrar (ex.: so do tipo do ginasio). */
  filtro?: (p: PokeInstance) => boolean
  /** POKE que aparece na caixa mas nao pode ser escolhido (ex.: preso noutro lugar). */
  motivoDeBloqueio?: (p: PokeInstance) => string | null
  /** Linha extra no cartao do POKE (ex.: pronto pro ranqueado). */
  infoDoPoke?: (p: PokeInstance) => ReactNode
  /** Explica o filtro na caixa (ex.: "Só POKEs FIRE"). */
  textoDoFiltro?: string
  /** Quantos da mesma especie cabem na equipe. */
  maxPorEspecie?: number
  /** Especies do adversario conhecido: mostra contra quantas cada POKE tem vantagem. */
  rivais?: readonly string[]
  /** Ordena a caixa do mais forte pro mais fraco; ausente = por nivel. */
  forca?: (p: PokeInstance) => number
  /** Monta a equipe sozinho (botao "Montar para mim"). */
  sugerir?: () => SlotDeEquipe[]
}) {
  const showProfile = usePokeProfileStore((s) => s.showProfile)
  const [escolhendo, setEscolhendo] = useState<number | null>(null)
  const [editando, setEditando] = useState<number | null>(null)
  const [busca, setBusca] = useState('')
  const buscaRef = useRef<HTMLInputElement>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const ultimo = useRef<number | null>(null)

  const [aviso, setAviso] = useState('')
  // Em pé a escolha sobe numa folha própria (35: pode nascer dentro da folha do ginásio).
  const emPe = useDeviceMode().mode === 'compacto'
  const fecharPainel = useCallback(() => { setEscolhendo(null); setEditando(null) }, [])

  useEffect(() => {
    if (escolhendo != null) {
      ultimo.current = escolhendo
      // No celular o foco abriria o teclado por cima da lista.
      if (!telaDeToque()) buscaRef.current?.focus()
    } else if (ultimo.current != null) {
      raiz.current?.querySelector<HTMLButtonElement>(`[data-slot="${ultimo.current}"]`)?.focus()
      ultimo.current = null
    }
  }, [escolhendo])

  const disponiveis = useMemo(() => {
    const palavras = palavrasDaBusca(busca)
    const valor = new Map<string, number>()
    const lista = [...candidatos.values()].filter((p) => {
      return SPECIES[p.speciesId] != null && !slots.some((x) => x.pokemonId === p.uid) && (!filtro || filtro(p))
        && pokeCombina(p, palavras)
    })
    for (const p of lista) valor.set(p.uid, forca ? forca(p) : p.level)
    return lista.sort((a, b) => valor.get(b.uid)! - valor.get(a.uid)!)
  }, [candidatos, slots, busca, filtro, forca])
  const paginado = usePaginacao(disponiveis)

  /** Ja ha o maximo desta especie nas OUTRAS vagas? */
  const especieCheia = (p: PokeInstance) => maxPorEspecie != null
    && slots.filter((s, i) => i !== escolhendo && candidatos.get(s.pokemonId)?.speciesId === p.speciesId).length >= maxPorEspecie

  function escolher(p: PokeInstance) {
    if (escolhendo == null) return
    const eraVazia = escolhendo >= slots.length
    const novos = [...slots]
    novos[escolhendo] = { pokemonId: p.uid, golpes: [], rotacao: false }
    onMudar(novos)
    setBusca('')
    // Montando do zero: segue pra proxima vaga em vez de fechar a cada POKE.
    setEscolhendo(eraVazia && novos.length < vagas ? novos.length : null)
  }

  const nomeDe = (id: string) => SPECIES[candidatos.get(id)?.speciesId ?? '']?.name ?? 'POKE'
  function mover(de: number, para: number) {
    if (para < 0 || para >= slots.length || de === para) return
    setEditando(null)
    setEscolhendo(null)
    onMudar(arrayMove(slots, de, para))
    setAviso(`${nomeDe(slots[de].pokemonId)} agora é o ${para + 1}º.`)
  }

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  function aoSoltar(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const de = slots.findIndex((s) => s.pokemonId === active.id)
    const para = slots.findIndex((s) => s.pokemonId === over.id)
    if (de < 0 || para < 0) return
    mover(de, para)
  }

  const slotEditado = editando != null ? slots[editando] : undefined
  const pokeEditado = slotEditado ? candidatos.get(slotEditado.pokemonId) : undefined

  const painelAberto = !emPe && (escolhendo != null || (editando != null && pokeEditado != null))
  const folhaAberta = escolhendo != null || (editando != null && pokeEditado != null)

  return (
    <div ref={raiz} className="montador">
      <span className="sr-only" role="status">{aviso}</span>
      <div className="montador-corpo" data-painel={painelAberto ? '' : undefined}>
        <div className="montador-equipe">
          <div className="montador-topo">
            <div>
              <strong className="block text-[.9em]">Ordem de entrada</strong>
              <span className="text-[.75em] text-menu-muted">O 1º começa. Quando um desmaia, entra o próximo.</span>
            </div>
            <div className="flex flex-wrap gap-[.3em]">
              {sugerir && (
                <GameButton disabled={desabilitado || carregandoCandidatos} onClick={() => { setEditando(null); setEscolhendo(null); onMudar(sugerir()) }}>
                  <MagicWand aria-hidden /> Montar para mim
                </GameButton>
              )}
              {slots.length > 0 && (
                <GameButton variant="ghost" disabled={desabilitado} onClick={() => { setEditando(null); onMudar([]) }}><Trash aria-hidden /> Limpar</GameButton>
              )}
            </div>
          </div>
          <DndContext sensors={sensores} collisionDetection={closestCenter} modifiers={[soNaVertical]} onDragEnd={aoSoltar}>
            <SortableContext items={slots.map((s) => s.pokemonId)} strategy={verticalListSortingStrategy}>
              <ol className="montador-lista">
                {Array.from({ length: vagas }, (_, indice) => {
                  const slot = slots[indice]
                  const poke = slot ? candidatos.get(slot.pokemonId) : undefined
                  const species = poke && SPECIES[poke.speciesId]
                  const abrir = () => { setBusca(''); setEditando(null); setEscolhendo(indice) }
                  const remover = () => { setEditando(null); setEscolhendo(null); onMudar(slots.filter((_, i) => i !== indice)) }
                  if (!slot) return (
                    <li key={`vazio-${indice}`}>
                      <button type="button" data-slot={indice} disabled={desabilitado || carregandoCandidatos || indice > slots.length}
                        onClick={abrir} aria-label={`Adicionar POKE à vaga ${indice + 1}`} className="montador-vazia"
                        data-selecionada={escolhendo === indice ? '' : undefined}>
                        <span className="montador-numero">{indice + 1}º</span>
                        <span>{indice > slots.length ? 'Vaga livre' : '+ Escolher POKE'}</span>
                      </button>
                    </li>
                  )
                  return (
                    <Vaga key={slot.pokemonId} id={slot.pokemonId} indice={indice} total={slots.length} nome={species?.name ?? 'POKE'}
                      selecionada={escolhendo === indice || editando === indice} desabilitado={desabilitado} onMover={mover}>
                      {poke && species ? <>
                        <span className="montador-rosto"><PokeSwatch species={species} isShiny={poke.isShiny} poke={poke} size={3} /></span>
                        <div className="montador-info">
                          <strong className="block truncate text-[.92em]">{species.name}</strong>
                          <p className="text-[.76em] text-menu-muted">Lv {poke.level} · IV {averageIvPercent(poke.ivs).toFixed(0)}%</p>
                          <div className="mt-[.15em] flex flex-wrap gap-[.25em]">{[species.type, species.type2].map((type) => type && <TypeChip key={type} type={type} />)}</div>
                        </div>
                        <div className="montador-acoes">
                          <GameButton aria-expanded={editando === indice} disabled={desabilitado}
                            onClick={() => { setEscolhendo(null); setEditando(editando === indice ? null : indice) }}>
                            {slot.rotacao ? <ArrowsClockwise aria-hidden /> : slot.tatica ? <Strategy aria-hidden /> : <Brain aria-hidden />}Golpes
                          </GameButton>
                          <GameButton data-slot={indice} disabled={desabilitado || carregandoCandidatos} onClick={abrir}>Trocar</GameButton>
                          <GameButton variant="ghost" aria-label={`Remover ${species.name}`} disabled={desabilitado} onClick={remover}><X /></GameButton>
                          <Vantagem species={species} rivais={rivais} />
                          {infoDoPoke?.(poke)}
                        </div>
                      </> : <>
                        <p className="montador-info flex items-center gap-[.3em] text-[.8em] text-bad"><Warning /> POKE não está mais com você</p>
                        <div className="montador-acoes">
                          <GameButton variant="ghost" aria-label={`Remover vaga ${indice + 1}`} disabled={desabilitado} onClick={remover}><X /></GameButton>
                        </div>
                      </>}
                    </Vaga>
                  )
                })}
              </ol>
            </SortableContext>
          </DndContext>
        </div>

        <FolhaDeDetalhe winKey="montador" zIndex={35} aberta={folhaAberta} onFechar={fecharPainel}
          titulo={escolhendo != null ? `Vaga ${escolhendo + 1}` : pokeEditado ? `Golpes do POKE: ${nomeDe(pokeEditado.uid)}` : ''}>
        {escolhendo != null && (
          <section className="montador-painel" aria-label={`Escolher POKE para a vaga ${escolhendo + 1}`}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEscolhendo(null) } }}>
            <div className="mb-[.5em] flex items-center justify-between gap-[.5em]">
              <strong className="text-[.9em]">Quem entra na {escolhendo + 1}ª vaga?</strong>
              <GameButton aria-label="Fechar seleção" onClick={() => setEscolhendo(null)}>Pronto</GameButton>
            </div>
            <div className="montador-minis">
              {Array.from({ length: vagas }, (_, i) => {
                const p = slots[i] && candidatos.get(slots[i].pokemonId)
                return (
                  <button key={i} type="button" className="montador-mini" aria-label={`Vaga ${i + 1}`} aria-current={i === escolhendo || undefined}
                    disabled={i > slots.length} onClick={() => setEscolhendo(i)}>
                    {p ? <PokeSwatch species={SPECIES[p.speciesId]} isShiny={p.isShiny} size={2.2} /> : `${i + 1}º`}
                  </button>
                )
              })}
            </div>
            <input ref={buscaRef} aria-label="Buscar POKE" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, tipo, habilidade, golpe..."
              className="jogo-campo w-full border border-menu-line bg-menu-card p-[.5em] text-[.85em] text-menu-ink" />
            {(textoDoFiltro || forca) && (
              <p className="mt-[.4em] text-[.75em] text-menu-muted">{textoDoFiltro} {forca && <span>Os melhores para este duelo vêm primeiro.</span>}</p>
            )}
            <div className="montador-opcoes">
              {paginado.pagina.map((p) => {
                const s = SPECIES[p.speciesId]
                const bloqueio = motivoDeBloqueio?.(p) ?? (especieCheia(p) ? 'Limite da espécie' : null)
                return (
                  <button type="button" className="montador-item" key={p.uid} disabled={bloqueio != null} onClick={() => escolher(p)}>
                    <PokeSwatch species={s} isShiny={p.isShiny} size={2.5} />
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-[.85em]">{s.name}</strong>
                      <span className="block text-[.75em] text-menu-muted">Lv {p.level} · IV {averageIvPercent(p.ivs).toFixed(0)}%</span>
                      <span className="mt-[.1em] flex flex-wrap items-center gap-[.25em]">
                        {[s.type, s.type2].map((type) => type && <TypeChip key={type} type={type} />)}
                        <Vantagem species={s} rivais={rivais} />
                      </span>
                    </span>
                    {bloqueio && <span className="flex items-center gap-[.2em] text-[.72em] text-menu-muted"><Lock aria-hidden />{bloqueio}</span>}
                  </button>
                )
              })}
            </div>
            {disponiveis.length === 0 && <p className="p-[.6em] text-[.85em] text-menu-muted">Nenhum POKE disponível para esta busca.</p>}
            <Paginacao estado={paginado} rotulo="candidatos" />
          </section>
        )}

      {editando != null && slotEditado && pokeEditado && (
        <EditorDeGolpes
          indice={editando}
          poke={pokeEditado}
          species={SPECIES[pokeEditado.speciesId]}
          slot={slotEditado}
          onFechar={() => setEditando(null)}
          onFicha={() => showProfile(pokeEditado, SPECIES[pokeEditado.speciesId], 'golpes',
            slots.flatMap((s) => candidatos.get(s.pokemonId) ?? []))}
          onMudar={(patch) => onMudar(slots.map((s, i) => (i === editando ? { ...s, ...patch } : s)))}
        />
      )}
      </FolhaDeDetalhe>
      </div>
    </div>
  )
}

/** "Forte contra 4 de 6": quantos do adversario este POKE acerta com vantagem. */
function Vantagem({ species, rivais }: { species: Species; rivais?: readonly string[] }) {
  const contra = rivais?.filter((id) => SPECIES[id]) ?? []
  const n = contra.filter((id) => bestOffensiveMultiplier(species, SPECIES[id]) >= 2).length
  if (!n) return null
  return <span className="flex items-center gap-[.2em] text-[.75em] font-bold text-ok"><Sword aria-hidden />Forte contra {n} de {contra.length}</span>
}

function Vaga({ id, indice, total, nome, selecionada, desabilitado, onMover, children }: {
  id: string; indice: number; total: number; nome: string; selecionada: boolean; desabilitado: boolean
  onMover: (de: number, para: number) => void; children: ReactNode
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: desabilitado })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className="montador-vaga"
      data-primeiro={indice === 0 ? '' : undefined} data-selecionada={selecionada ? '' : undefined} data-arrastando={isDragging ? '' : undefined}>
      <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} aria-label="Arrastar para reordenar" disabled={desabilitado} className="montador-pega">
        <span className="montador-numero">{indice + 1}º</span>
        <DotsSixVertical aria-hidden />
      </button>
      {children}
      <div className="montador-setas">
        <button type="button" className="montador-seta" aria-label={`Subir ${nome}`} disabled={desabilitado || indice === 0} onClick={() => onMover(indice, indice - 1)}><ArrowUp aria-hidden /></button>
        <button type="button" className="montador-seta" aria-label={`Descer ${nome}`} disabled={desabilitado || indice >= total - 1} onClick={() => onMover(indice, indice + 1)}><ArrowDown aria-hidden /></button>
      </div>
    </li>
  )
}

function EditorDeGolpes({ indice, poke, species, slot, onFechar, onFicha, onMudar }: {
  indice: number
  poke: PokeInstance
  species: Species
  slot: SlotDeEquipe
  onFechar: () => void
  onFicha: () => void
  onMudar: (patch: Partial<SlotDeEquipe>) => void
}) {
  const escolhidos = slot.golpes
  const modo = slot.rotacao ? 'Rotação' : slot.tatica ? 'Tática' : 'Inteligente'
  const conhecidos = golpesConhecidos(poke, species)
  const porTm = new Set(poke.golpesDeMaquina ?? [])
  const usaDoPoke = escolhidos.length === 0
  function alternar(id: string) {
    if (escolhidos.includes(id)) {
      onMudar({ golpes: escolhidos.filter((g) => g !== id) })
      return
    }
    if (escolhidos.length >= MAX_ACTIVE_ABILITIES) {
      useToastStore.getState().pushToast(`Máximo de ${MAX_ACTIVE_ABILITIES} golpes — desmarque um primeiro.`, 'info', 'world')
      return
    }
    onMudar({ golpes: [...escolhidos, id] })
  }
  return (
    <section className="montador-painel" aria-label={`Golpes da vaga ${indice + 1}`}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onFechar() } }}>
      <div className="mb-[.5em] flex flex-wrap items-center justify-between gap-[.5em]">
        <SectionLabel>GOLPES · {species.name} · {escolhidos.length}/{MAX_ACTIVE_ABILITIES}</SectionLabel>
        <div className="flex gap-[.3em]">
          <GameButton className="text-[.75em]" disabled={usaDoPoke} onClick={() => onMudar({ golpes: [] })}>Usar golpes do POKE</GameButton>
          <GameButton variant="ghost" onClick={onFicha}>Ficha</GameButton>
          <GameButton aria-label="Fechar golpes" onClick={onFechar}>Pronto</GameButton>
        </div>
      </div>

      <div className="mb-[.5em]">
        <div className="mb-[.25em] text-[.75em] text-menu-muted">Como escolher o golpe na luta</div>
        <div className="grid grid-cols-3 gap-[.35em]" role="radiogroup" aria-label="Como escolher o golpe">
          {([
            { rotacao: false, tatica: false, nome: 'Inteligente', Icone: Brain, resumo: 'Golpe de mais dano no oponente', explica: EXPLICA_INTELIGENTE },
            { rotacao: false, tatica: true, nome: 'Tática', Icone: Strategy, resumo: 'Buffs e debuffs na hora certa', explica: EXPLICA_TATICA },
            { rotacao: true, tatica: false, nome: 'Rotação', Icone: ArrowsClockwise, resumo: 'Na ordem 1, 2, 3, 4', explica: EXPLICA_ROTACAO },
          ] as const).map((m) => (
            <Explicacao key={m.nome} conteudo={m.explica} envolve="bloco" classeDoConteudo="max-w-[18em]">
              <button type="button" role="radio" aria-checked={modo === m.nome} onClick={() => onMudar({ rotacao: m.rotacao, tatica: m.tatica })}
                className={`flex h-full w-full flex-col items-start rounded-[.55em] border p-[.45em] text-left ${modo === m.nome ? 'border-menu-brand bg-menu-card' : 'border-menu-line'}`}>
                <span className="flex items-center gap-[.3em] text-[.85em] font-bold"><m.Icone aria-hidden />{m.nome}</span>
                <span className="text-[.72em] text-menu-muted">{m.resumo}</span>
              </button>
            </Explicacao>
          ))}
        </div>
      </div>

      <p className="mb-[.4em] text-[.75em] text-menu-muted">
        {usaDoPoke ? 'Usa os golpes ativos do POKE. Marque golpes para dar um kit só desta equipe.'
          : slot.rotacao ? 'A ordem marcada é a ordem da rotação.' : slot.tatica ? 'Na Tática a ordem não importa: deixe pelo menos um golpe de apoio.' : 'No Inteligente a ordem não importa.'}
      </p>
      <div className="montador-opcoes">
        {conhecidos.map((id) => {
          const ability = getAbility(id)
          if (!ability) return null
          const ordem = escolhidos.indexOf(id)
          return (
            <button type="button" key={id} className="montador-item"
              aria-pressed={ordem >= 0} onClick={() => alternar(id)}>
              <span className={`w-[1.6em] text-center font-mono text-[.8em] ${ordem >= 0 ? 'text-menu-ink' : 'text-menu-muted'}`}>{ordem >= 0 ? ordem + 1 : '·'}</span>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-[.85em]">{ability.name}{porTm.has(id) && <span className="ml-[.4em] text-[.8em] text-sky-400">TM</span>}</strong>
                <span className="text-[.75em] text-menu-muted">Dano {ability.power > 0 ? ability.power : '—'}</span>
              </span>
              <TypeChip type={ability.type} />
            </button>
          )
        })}
      </div>
    </section>
  )
}
