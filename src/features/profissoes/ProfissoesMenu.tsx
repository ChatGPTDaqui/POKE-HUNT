// Profissoes: a arvore de talentos. Uma arvore por vez, de cima para baixo: cada
// etapa abre em leque e fecha num marco. A linha acende conforme os talentos
// enchem, entao o caminho mostra sozinho o que falta. Tocar num talento abre o
// detalhe; segurar o botao aprende.
import { SKIN_PADRAO } from '@/data/skinsDoTreinador'
import { skinDe, useSkinDoTreinadorStore } from '@/stores/skinDoTreinadorStore'
import { useAuthStore } from '@/stores/authStore'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowUUpLeft, Backpack, BookOpen, Compass, Crosshair, Crown, Diamond, Dna, Eye, Fish, GraduationCap, HandHeart, Heart, House, Lock,
  MagnifyingGlass, Medal, Moon, Notebook, PawPrint, Plant, Star, Student, Target, ThermometerHot, UsersThree, type Icon,
} from '@phosphor-icons/react'
import {
  ARVORES, ARVORE_POR_ID, ATRIBUTOS_DE_IV, META_DO_DIA, PONTOS_POR_ARVORE, PORCENTO_DO_MARCO, camadaAberta, idDoTituloDeProfissao,
  impedimentoDoTalento, marcoDaCamada, nivelDoTalento, pontosNaArvore, precoDoProximoPonto, reembolsoDoReset, talentosDaCamada,
  vagasDeAprendiz, type Arvore, type ArvoreId, type AtributoDeIv, type Camada, type EstadoDasProfissoes, type Impedimento, type Talento,
} from '@/data/profissoes'
import {
  aprenderTalento, configurarProfissao, lerProgressoDasProvas, resetarProfissao, type ProgressoDasProvas,
} from '@/data/remote/profissoesRpc'
import { servidorAtivo } from '@/data/remote/servidor'
import { NATURES } from '@/data/natures'
import { SPECIES } from '@/data/pokes'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { STAT_LABEL } from '@/data/statLabels'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useConquistasStore } from '@/stores/conquistasStore'
import { useToastStore } from '@/stores/toastStore'
import { useDeviceMode } from '@/stores/uiStore'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { GameButton, GameSelect, Meter } from '@/components/game/controls'
import { TituloComGema } from '@/features/titulos/TituloComGema'
import './profissoes.css'

const fmt = new Intl.NumberFormat('pt-BR')

const ICONE_DA_ARVORE: Record<ArvoreId, Icon> = { mentor: GraduationCap, criador: HandHeart, pesquisador: MagnifyingGlass }
const ICONES: Record<string, Icon> = {
  m_licao: BookOpen, m_caderno: Notebook, m_exemplo: Star, m_pratica: PawPrint, m_licao2: BookOpen, m_tutoria: Student,
  m_olhar: Eye, m_licao3: BookOpen, m_exemplo2: Star, m_estudo: House, m_turma: UsersThree,
  c_ninho: ThermometerHot, c_linhagem: Dna, c_oculta: Moon, c_temperamento: Heart, c_nobreza: Crown, c_sorte: Star,
  c_heranca: Dna, c_ninho2: ThermometerHot, c_nobreza2: Crown, c_sorte2: Star, c_pura: Diamond,
  p_arremesso: Target, p_bola: ArrowUUpLeft, p_coleta: Plant, p_segunda: Crosshair, p_faro: Compass, p_arremesso2: Target,
  p_isca: Fish, p_faro2: Compass, p_coleta2: Backpack, p_bola2: ArrowUUpLeft, p_amuleto: Diamond,
}

const ROTULO_DO_IMPEDIMENTO: Record<Exclude<Impedimento, 'completo'>, string> = {
  camada: 'Conquiste o marco anterior', pontos: 'Complete os talentos desta etapa', prova: 'Conclua a prova', ouro: 'Ouro insuficiente',
}

const CHAVE = ['profissoes'] as const
const TEMPO_DE_SEGURAR_MS = 550
const CAMADAS = [1, 2, 3] as const

function avisar(texto: string, tipo: 'success' | 'error' = 'success') {
  useToastStore.getState().pushToast(texto, tipo, 'trade')
}
const mensagemDe = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** O proximo passo natural: o primeiro talento da etapa aberta que ainda sobe. */
export function proximoTalento(e: EstadoDasProfissoes, a: Arvore): Talento {
  for (const c of CAMADAS) {
    const aberto = [...talentosDaCamada(a, c), marcoDaCamada(a, c)].find((t) => nivelDoTalento(e, t.id) < t.max)
    if (aberto) return aberto
  }
  return marcoDaCamada(a, 3)
}

export function ProfissoesMenu() {
  const estado = useGameStateStore((s) => s.profissoes)
  const { compacto } = useDeviceMode()
  const [arvoreId, setArvoreId] = useState<ArvoreId>(() =>
    ARVORES.reduce((m, a) => (pontosNaArvore(estado, a.id) > pontosNaArvore(estado, m) ? a.id : m), 'mentor' as ArvoreId))
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const arvore = ARVORE_POR_ID[arvoreId]
  const { data: progresso } = useQuery({ queryKey: CHAVE, queryFn: lerProgressoDasProvas, enabled: servidorAtivo(), staleTime: 15_000, retry: false })
  const talento = arvore.talentos.find((t) => t.id === escolhido) ?? proximoTalento(estado, arvore)

  return (
    <div className="prof" data-arvore={arvoreId} data-compacto={compacto || undefined}>
      <div className="prof-abas" role="tablist" aria-label="Profissões">
        {ARVORES.map((a) => {
          const Icone = ICONE_DA_ARVORE[a.id]
          const pontos = pontosNaArvore(estado, a.id)
          return (
            <button key={a.id} type="button" role="tab" aria-selected={a.id === arvoreId} data-arvore={a.id} className="prof-aba"
              onClick={() => { setArvoreId(a.id); setEscolhido(null) }}>
              <Anel fracao={pontos / PONTOS_POR_ARVORE}><Icone weight="duotone" /></Anel>
              <span className="prof-aba-texto">
                <b>{a.nome}</b>
                <small>{`${pontos}/${PONTOS_POR_ARVORE}`}</small>
              </span>
              {estado.concluidas.includes(a.id) && <Medal weight="fill" className="prof-selo" aria-label="Profissão concluída" />}
            </button>
          )
        })}
      </div>

      <div className="prof-corpo">
        <ArvoreDeTalentos key={arvoreId} arvore={arvore} estado={estado} escolhido={talento.id} aoEscolher={setEscolhido} />
        <aside className="prof-detalhe" aria-live="polite">
          <Detalhe key={talento.id} arvore={arvore} talento={talento} estado={estado} progresso={progresso ?? null} />
          <Refazer arvore={arvore} estado={estado} />
        </aside>
      </div>
    </div>
  )
}

function Anel({ fracao, children }: { fracao: number; children: React.ReactNode }) {
  return (
    <span className="prof-anel" style={{ '--fracao': Math.min(1, fracao) } as CSSProperties}>
      <span>{children}</span>
    </span>
  )
}

// ------------------------------------------------------------------ a arvore

/** Altura (em) de cada etapa e do marco dentro dela. */
const ALTURA_DA_ETAPA = 12.4
const Y_DO_TALENTO = 2.6
const Y_DO_MARCO = 8.8
const COLUNAS: Record<number, number[]> = { 2: [27, 73], 3: [17, 50, 83] }

function ArvoreDeTalentos({ arvore, estado, escolhido, aoEscolher }: {
  arvore: Arvore; estado: EstadoDasProfissoes; escolhido: string; aoEscolher: (id: string) => void
}) {
  return (
    <div className="prof-arvore" style={{ height: `${ALTURA_DA_ETAPA * 3}em` }}>
      <svg className="prof-linhas" viewBox={`0 0 100 ${ALTURA_DA_ETAPA * 3}`} preserveAspectRatio="none" aria-hidden="true">
        {CAMADAS.map((c) => {
          const topo = (c - 1) * ALTURA_DA_ETAPA
          const talentos = talentosDaCamada(arvore, c)
          const aberta = camadaAberta(estado, arvore, c)
          return talentos.map((t, i) => {
            const x = COLUNAS[talentos.length][i]
            const y = topo + Y_DO_TALENTO
            const meio = topo + (Y_DO_TALENTO + Y_DO_MARCO) / 2 + .6
            const desce = `M${x} ${y} C${x} ${meio} 50 ${meio - .6} 50 ${topo + Y_DO_MARCO}`
            const cheio = nivelDoTalento(estado, t.id) / t.max
            const anterior = topo - ALTURA_DA_ETAPA + Y_DO_MARCO
            const chega = `M50 ${anterior} C50 ${topo - .2} ${x} ${topo - .2} ${x} ${y}`
            return (
              <g key={t.id}>
                {c > 1 && <><path d={chega} /><path d={chega} className="acesa" style={{ opacity: aberta ? 1 : 0 }} /></>}
                <path d={desce} />
                <path d={desce} className="acesa" style={{ opacity: cheio }} />
              </g>
            )
          })
        })}
      </svg>
      {CAMADAS.map((c) => {
        const talentos = talentosDaCamada(arvore, c)
        const topo = (c - 1) * ALTURA_DA_ETAPA
        return (
          <div key={c} role="group" aria-label={`Etapa ${c}`}>
            {talentos.map((t, i) => (
              <No key={t.id} talento={t} estado={estado} aberta={camadaAberta(estado, arvore, c)} escolhido={escolhido === t.id}
                x={COLUNAS[talentos.length][i]} y={topo + Y_DO_TALENTO} aoEscolher={aoEscolher} />
            ))}
            <No talento={marcoDaCamada(arvore, c)} estado={estado} aberta={camadaAberta(estado, arvore, c)}
              escolhido={escolhido === marcoDaCamada(arvore, c).id} x={50} y={topo + Y_DO_MARCO} aoEscolher={aoEscolher} />
          </div>
        )
      })}
    </div>
  )
}

function No({ talento, estado, aberta, escolhido, x, y, aoEscolher }: {
  talento: Talento; estado: EstadoDasProfissoes; aberta: boolean; escolhido: boolean; x: number; y: number; aoEscolher: (id: string) => void
}) {
  const nivel = nivelDoTalento(estado, talento.id)
  const Icone = ICONES[talento.id] ?? Star
  const situacao = !aberta ? 'fechado' : nivel >= talento.max ? 'completo' : nivel > 0 ? 'andando' : 'aberto'
  // Onda ao subir de nivel, e nao ao abrir a tela.
  const antes = useRef(nivel)
  const [subiu, setSubiu] = useState(0)
  useEffect(() => {
    if (nivel > antes.current) setSubiu((n) => n + 1)
    antes.current = nivel
  }, [nivel])
  return (
    <button type="button" className="prof-no" data-situacao={situacao} data-marco={talento.marco} aria-pressed={escolhido}
      aria-label={`${talento.nome}: ${nivel}/${talento.max}`} style={{ left: `${x}%`, top: `${y}em` }} onClick={() => aoEscolher(talento.id)}>
      <span className="prof-no-corpo" style={{ '--fracao': nivel / talento.max } as CSSProperties}>
        <span className="prof-no-miolo">{situacao === 'fechado' && talento.marco ? <Lock weight="fill" /> : <Icone weight={nivel > 0 ? 'fill' : 'duotone'} />}</span>
        {subiu > 0 && <span key={subiu} className="prof-onda" />}
      </span>
      <span className="prof-no-nome">{talento.nome}</span>
      <span className="prof-no-nivel">{talento.marco ? `${PORCENTO_DO_MARCO[talento.camada]}%` : `${nivel}/${talento.max}`}</span>
    </button>
  )
}

// ----------------------------------------------------------------- o detalhe

function Detalhe({ arvore, talento, estado, progresso }: {
  arvore: Arvore; talento: Talento; estado: EstadoDasProfissoes; progresso: ProgressoDasProvas | null
}) {
  const ouro = useGameStateStore((s) => s.wallet.gold)
  const queryClient = useQueryClient()
  const nivel = nivelDoTalento(estado, talento.id)
  const provas = progresso?.provas[arvore.id] ?? null
  const impedimento = impedimentoDoTalento(estado, talento.id, ouro, provas)
  const preco = precoDoProximoPonto(estado)
  const Icone = ICONES[talento.id] ?? Star

  async function aprender(): Promise<boolean> {
    try {
      await aprenderTalento(talento.id)
      void queryClient.invalidateQueries({ queryKey: CHAVE })
      if (talento.marco) avisar(`Marco alcançado: ${talento.nome}`)
      return true
    } catch (e) {
      avisar(mensagemDe(e), 'error')
      return false
    }
  }

  return (
    <div className="prof-ficha">
      <header>
        <span className="prof-ficha-icone" data-marco={talento.marco}><Icone weight="duotone" /></span>
        <div className="min-w-0">
          <h3>{talento.nome}</h3>
          <small>{talento.marco ? `Marco de ${PORCENTO_DO_MARCO[talento.camada]}%` : `Nível ${nivel} de ${talento.max}`}</small>
        </div>
      </header>

      {nivel > 0 && <p className="prof-efeito">{talento.efeito(nivel)}</p>}
      {nivel < talento.max && (
        <p className="prof-efeito" data-proximo={nivel > 0 || undefined}>
          {nivel > 0 && <small>Próximo nível</small>}
          <span>{talento.efeito(nivel + 1)}</span>
        </p>
      )}

      {talento.marco && nivel === 0 && <ProvaDoMarco arvore={arvore} camada={talento.camada} provas={provas} hoje={progresso?.hoje[arvore.id] ?? 0} />}
      {talento.marco && (
        <p className="prof-premio"><small>Título</small><TituloComGema id={idDoTituloDeProfissao(arvore.id, talento.camada)} /></p>
      )}
      {nivel > 0 && <Escolhas talento={talento} estado={estado} />}

      {impedimento === 'completo' ? (
        <p className="prof-completo"><Medal weight="fill" /> <span>{talento.marco ? 'Conquistado' : 'Nível máximo'}</span></p>
      ) : (
        <>
          <p className="prof-preco" data-falta={impedimento === 'ouro' || undefined}>
            <small>Custo</small><b>{fmt.format(preco)}</b><span>de ouro</span>
          </p>
          <BotaoDeSegurar habilitado={impedimento === null && (!talento.marco || provas !== null)} aoCompletar={aprender} repetir={!talento.marco}
            rotulo={impedimento ? ROTULO_DO_IMPEDIMENTO[impedimento] : 'Segure para aprender'} />
        </>
      )}
    </div>
  )
}

function ProvaDoMarco({ arvore, camada, provas, hoje }: { arvore: Arvore; camada: Camada; provas: number[] | null; hoje: number }) {
  const prova = arvore.provas[camada - 1]
  const feito = Math.min(prova.alvo, provas?.[camada - 1] ?? 0)
  const meta = META_DO_DIA[arvore.id]
  return (
    <div className="prof-prova">
      <small>Prova</small>
      <span>{prova.texto}</span>
      <Meter pct={(feito / prova.alvo) * 100} color="var(--prof)" height=".4em" />
      <small className="prof-prova-conta">
        <span>{`${fmt.format(feito)}/${fmt.format(prova.alvo)}`}</span>
        {camada === 3 && feito < prova.alvo && <span>{`Hoje: ${fmt.format(Math.min(meta, hoje))}/${meta}`}</span>}
      </small>
    </div>
  )
}

/** Segurar evita gasto por toque errado. Talento comum segue subindo enquanto o dedo fica. */
export function BotaoDeSegurar({ habilitado, rotulo, repetir, aoCompletar }: {
  habilitado: boolean; rotulo: string; repetir: boolean; aoCompletar: () => Promise<boolean>
}) {
  const [segurando, setSegurando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const pressionado = useRef(false)
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null)
  const atual = useRef({ habilitado, aoCompletar })
  useEffect(() => { atual.current = { habilitado, aoCompletar } })
  const soltar = () => {
    pressionado.current = false
    if (espera.current) clearTimeout(espera.current)
    espera.current = null
    setSegurando(false)
  }
  useEffect(() => () => { pressionado.current = false; if (espera.current) clearTimeout(espera.current) }, [])

  const completar = async () => {
    espera.current = null
    setSegurando(false)
    setOcupado(true)
    const ok = await atual.current.aoCompletar()
    setOcupado(false)
    // Um quadro para o preco e o ouro novos chegarem antes de decidir repetir.
    if (ok && repetir) requestAnimationFrame(() => { if (pressionado.current && atual.current.habilitado) comecar() })
  }
  const comecar = () => {
    if (!atual.current.habilitado || espera.current) return
    pressionado.current = true
    setSegurando(true)
    espera.current = setTimeout(() => void completar(), TEMPO_DE_SEGURAR_MS)
  }

  return (
    <button type="button" className="prof-segurar" data-segurando={segurando || undefined} aria-busy={ocupado}
      aria-disabled={!habilitado || ocupado} style={{ '--tempo': `${TEMPO_DE_SEGURAR_MS}ms` } as CSSProperties}
      onPointerDown={(e) => { if (e.button === 0 && !ocupado) comecar() }}
      onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        if (!e.repeat && !ocupado) comecar()
      }}
      onKeyUp={soltar} onBlur={soltar}
      // Leitor de tela manda clique sem ponteiro (detail 0): ali um toque basta.
      onClick={(e) => { if (e.detail === 0 && habilitado && !ocupado && !espera.current) void completar() }}>
      <span className="prof-segurar-cheio" aria-hidden="true" />
      <span className="prof-segurar-texto">{ocupado ? 'Aprendendo…' : rotulo}</span>
    </button>
  )
}

// ----------------------------------------------------------------- escolhas

const COLUNA_DE_IV: Record<AtributoDeIv, keyof typeof STAT_LABEL> = {
  hp: 'hp', atk_fis: 'atkFis', atk_esp: 'atkEsp', def: 'def', def_esp: 'defEsp', speed: 'speed',
}

function Escolhas({ talento, estado }: { talento: Talento; estado: EstadoDasProfissoes }) {
  const { isPending, run } = useAcaoPendente()
  const salvar = (...args: Parameters<typeof configurarProfissao>) =>
    void run('salvar', () => configurarProfissao(...args).catch((e) => avisar(mensagemDe(e), 'error')))
  const ocupado = isPending('salvar')

  if (talento.id === 'm_licao' || talento.id === 'm_turma') return <Aprendizes estado={estado} ocupado={ocupado} salvar={(u) => salvar('aprendizes', u)} />
  if (talento.id === 'c_temperamento') {
    return (
      <Escolha rotulo="Natureza ao chocar" ocupado={ocupado} valor={estado.natureza} vazio="Sortear" aoMudar={(v) => salvar('natureza', v)}
        opcoes={Object.values(NATURES).map((n) => ({
          id: n.key, nome: n.sobe && n.desce && n.sobe !== n.desce ? `${n.nome} (+${STAT_LABEL[n.sobe]}, −${STAT_LABEL[n.desce]})` : n.nome,
        }))} />
    )
  }
  if (talento.id === 'c_heranca') {
    return (
      <Escolha rotulo="IV no máximo" ocupado={ocupado} valor={estado.iv} vazio="Escolha um atributo" aoMudar={(v) => salvar('iv', v)}
        opcoes={ATRIBUTOS_DE_IV.map((id) => ({ id, nome: STAT_LABEL[COLUNA_DE_IV[id]] }))} />
    )
  }
  if (talento.id === 'p_isca') return <Isca valor={estado.isca} ocupado={ocupado} aoMudar={(v) => salvar('isca', v)} />
  return null
}

function Escolha({ rotulo, valor, vazio, opcoes, ocupado, aoMudar }: {
  rotulo: string; valor: string | null; vazio: string; opcoes: { id: string; nome: string }[]; ocupado: boolean; aoMudar: (v: string | null) => void
}) {
  return (
    <label className="prof-escolha">
      <small>{rotulo}</small>
      <GameSelect value={valor ?? ''} disabled={ocupado} onChange={(e) => aoMudar(e.target.value || null)}>
        <option value="">{vazio}</option>
        {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
      </GameSelect>
    </label>
  )
}

/** So especies ja vencidas: quem ainda nao viu o POKE nao descobre o nome aqui. */
function Isca({ valor, ocupado, aoMudar }: { valor: string | null; ocupado: boolean; aoMudar: (v: string | null) => void }) {
  const dex = useGameStateStore((s) => s.pokedexKills)
  const opcoes = Object.keys(dex).filter((id) => SPECIES[id])
    .map((id) => ({ id, nome: SPECIES[id].name })).sort((a, b) => a.nome.localeCompare(b.nome))
  return <Escolha rotulo="Espécie da isca" ocupado={ocupado} valor={valor} vazio="Nenhuma" aoMudar={aoMudar} opcoes={opcoes} />
}

function Aprendizes({ estado, ocupado, salvar }: { estado: EstadoDasProfissoes; ocupado: boolean; salvar: (uids: string[]) => void }) {
  const equipe = useGameStateStore((s) => s.team)
  const ativo = useGameStateStore((s) => s.activeIndex)
  const vagas = vagasDeAprendiz(estado)
  const escolhidos = estado.aprendizes.filter((uid) => equipe.some((p) => p.uid === uid)).slice(0, vagas)
  const alternar = (uid: string) => salvar(
    escolhidos.includes(uid) ? escolhidos.filter((x) => x !== uid)
      // Sem vaga, o novo entra no lugar do mais antigo.
      : [...escolhidos, uid].slice(-vagas))
  return (
    <div className="prof-escolha">
      <small>{vagas === 1 ? 'Quem vai aprender' : `Quem vai aprender (${escolhidos.length}/${vagas})`}</small>
      <div className="prof-equipe">
        {equipe.map((p, i) => (
          <button key={p.uid} type="button" disabled={ocupado} aria-pressed={escolhidos.includes(p.uid)} onClick={() => alternar(p.uid)}
            aria-label={`${SPECIES[p.speciesId].name} Lv ${p.level}`}>
            <img src={gen5SpriteUrl(p.speciesId, p.isShiny)} alt="" />
            <span>{i === ativo ? 'Em campo' : `Lv ${p.level}`}</span>
          </button>
        ))}
      </div>
      {escolhidos.includes(equipe[ativo]?.uid ?? '') && <small>Em campo ele luta, não assiste. Escolha outro para aprender.</small>}
      {equipe.length < 2 && <small>Leve mais um POKE na equipe para ele aprender.</small>}
    </div>
  )
}

function Refazer({ arvore, estado }: { arvore: Arvore; estado: EstadoDasProfissoes }) {
  const [confirmando, setConfirmando] = useState(false)
  const { isPending, run } = useAcaoPendente()
  const volta = reembolsoDoReset(estado, arvore.id)
  if (volta <= 0) return null
  if (!confirmando) return <button type="button" className="prof-refazer" onClick={() => setConfirmando(true)}>Refazer árvore</button>
  return (
    <div className="prof-confirma">
      <p>{`Zerar ${arvore.nome} devolve ${fmt.format(volta)} de ouro (70% do que você pagou). As provas concluídas ficam.`}</p>
      <div>
        <GameButton onClick={() => setConfirmando(false)}>Cancelar</GameButton>
        <GameButton variant="danger" carregando={isPending('reset')} onClick={() => void run('reset', async () => {
          try {
            const ouro = await resetarProfissao(arvore.id)
            avisar(`Árvore zerada: ${fmt.format(ouro)} de ouro de volta.`)
            setConfirmando(false)
            const titulo = useConquistasStore.getState().titulo
            if (titulo?.startsWith(`prof:${arvore.id}:`)) useConquistasStore.setState({ titulo: null })
            // A skin da arvore sai junto com o titulo (o servidor ja tirou).
            const uid = useAuthStore.getState().user?.id
            if (uid && skinDe(useSkinDoTreinadorStore.getState().porUsuario, uid).startsWith(`${arvore.id}-`)) {
              void useSkinDoTreinadorStore.getState().definirMeu(uid, SKIN_PADRAO).catch(() => {})
            }
          } catch (e) { avisar(mensagemDe(e), 'error') }
        })}>Zerar</GameButton>
      </div>
    </div>
  )
}
