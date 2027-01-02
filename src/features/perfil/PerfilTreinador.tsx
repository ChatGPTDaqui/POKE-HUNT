// Perfil do Treinador — abre clicando na foto, no card do topo direito.
//
// Regra que vale a pena registrar: TUDO aqui e dado real. Rank, total de
// jogadores, tempo de jogo, "joga desde" e a data do Hall da Fama vem do
// servidor (`/perfil`); o resto sai do save. Barra que nunca anda e botao que
// nao faz nada lem como bug, nao como recurso futuro.
//
// Desenho de 12/2026: um cartao do treinador no topo (retrato com o anel do XP,
// titulo, nome, rank e o sprite de corpo inteiro), quatro numeros grandes, a
// carteira numa linha e a colecao em blocos que levam a tela de cada coisa
// (Pokedex, Conquistas, Maestria; Insignias abre o estojo ali mesmo). Tudo que
// muda a aparencia (foto, titulo, visual no campo) mora numa aba so, e o
// retrato e o titulo levam ate ela.
import { useItensNovos, useNovidades } from '@/features/novidades/novidades'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BookOpen, CalendarBlank, CaretDown, CaretRight, Clock, Coins, Crown, Diamond, GearSix, Medal, PencilSimple, ShieldStar,
  SignOut, Sparkle, Sword, Trophy,
} from '@phosphor-icons/react'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useUiStore, type ScreenName } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'
import { useConfirmDialogStore } from '@/stores/confirmDialogStore'
import { perfil } from '@/data/remote/rankingRpc'
import { trainerExpProgress } from '@/engine/systems/progressionSystem'
import { SPECIES } from '@/data/pokes'
import { faceIconUrl } from '@/data/sprites'
import { molduraDaRaridade, rarityOf, textoDaCor } from '@/data/rarity'
import { avatarCorpoUrl } from '@/data/avatares'
import { progressoGlobal } from '@/data/especialidades'
import { colorForType } from '@/data/typeColors'
import { CATALOGO_DE_CONQUISTAS } from '@/data/generated/conquistas.generated'
import { carregarCapturasRecentes } from '@/data/remote/mochilaRemota'
import { Painel } from '@/components/game/Painel'
import { Carregando, SectionLabel, SegmentedTabs } from '@/components/game/controls'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import { useAvatarStore } from '@/stores/avatarStore'
import { useConquistasStore } from '@/stores/conquistasStore'
import { origemDoTitulo, tituloPorId } from '@/data/titulos'
import { Explicacao } from '@/components/shared/Explicacao'
import { Origem } from '@/features/titulos/Origem'
import { TituloComGema } from '@/features/titulos/TituloComGema'
import { SeletorDeTitulo } from '@/features/titulos/SeletorDeTitulo'
import { EstojoDeInsignias, useInsignias } from '@/features/ginasios/EstojoDeInsignias'
import { COR_DO_NIVEL_DE_CONQUISTA } from '@/features/conquistas/nivelDeConquista'
import { resumoDaPlatina } from '@/features/conquistas/resumoDeConquistas'
import { useCorDaMoldura } from '@/features/conquistas/ConquistasDoTreinador'
import { elementoPrincipal, patenteDe, totalDoElemento, NOME_DO_ELEMENTO } from '@/features/especialidades/maestria'
import { SeloDoElemento } from '@/features/especialidades/SeloDoElemento'
import { SeletorDeAvatar } from './SeletorDeAvatar'
import { SeletorDeSkin } from './SeletorDeSkin'
import { duracaoCurta, haQuanto } from './tempoDoPerfil'
import './perfil.css'

const TOTAL_ESPECIES = Object.keys(SPECIES).length
const TOTAL_INSIGNIAS = 90
const CAPTURAS_NO_LOG = 12
const fmt = new Intl.NumberFormat('pt-BR')
const fmtCompacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

type Aba = 'resumo' | 'capturas' | 'aparencia'

const ABAS: { value: Aba; label: string }[] = [
  { value: 'resumo', label: 'Resumo' },
  { value: 'capturas', label: 'Capturas' },
  { value: 'aparencia', label: 'Aparência' },
]

export function PerfilTreinador() {
  const novidadesDoPerfil = useNovidades().perfil.length
  const aberto = useUiStore((s) => s.perfilOpen)
  const setAberto = useUiStore((s) => s.setPerfilOpen)
  const openScreen = useUiStore((s) => s.openScreen)
  const signOut = useAuthStore((s) => s.signOut)
  const askConfirm = useConfirmDialogStore((s) => s.confirm)
  const [aba, setAba] = useState<Aba>('resumo')
  // PH-548: a foto e social (vem de treinadores_publico), nao do GameState.
  const meuId = useAuthStore((s) => s.user?.id ?? null)
  const meuAvatar = useAvatarStore((s) => (meuId ? s.porUsuario[meuId] ?? null : null))
  const meuTitulo = useConquistasStore((s) => s.titulo)
  const corDaMoldura = useCorDaMoldura(meuId)

  const trainer = useGameStateStore((s) => s.trainer)
  // So consulta o servidor com o modal aberto: rank e tempo de jogo nao
  // interessam a ninguem enquanto ele esta fechado.
  const { data: remoto } = useQuery({
    queryKey: ['perfil'],
    queryFn: () => perfil(),
    enabled: aberto,
    staleTime: 60000,
  })

  if (!aberto) return null

  const progresso = trainerExpProgress(trainer)
  const expPct = Math.max(0, Math.min(100, (progresso.into / progresso.needed) * 100))
  const corpo = avatarCorpoUrl(meuAvatar)

  /** Fecha o perfil e abre a tela pedida (so uma janela grande por vez). */
  const irPara = (tela: ScreenName) => { setAberto(false); openScreen(tela) }

  return (
    <Painel
      winKey="perfil"
      widthEm={34}
      zIndex={46}
      backdropZIndex={45}
      onClose={() => setAberto(false)}
      title="Perfil do Treinador"
      header={
        <div className="pf-cartao" style={{ '--pf-acento': corDaMoldura ?? 'var(--color-gold)' } as CSSProperties}>
          <button
            type="button"
            className="pf-retrato"
            aria-label="Trocar foto de perfil"
            onClick={() => setAba('aparencia')}
            style={{ '--pf-xp': `${expPct}%` } as CSSProperties}
          >
            <AvatarDoTreinador userId={meuId} tamanho={4.1} className="pf-rosto" />
            <span className="pf-nivel" aria-label={`Nível ${trainer.level}`}>{trainer.level}</span>
            <span className="pf-editar" aria-hidden><PencilSimple weight="bold" /></span>
          </button>

          <div className="pf-identidade">
            <button type="button" className="pf-titulo" onClick={() => setAba('aparencia')}>
              {tituloPorId(meuTitulo)
                ? <Explicacao apenasHover conteudo={<Origem partes={origemDoTitulo(tituloPorId(meuTitulo)!)} />}><TituloComGema id={meuTitulo} className="min-w-0" /></Explicacao>
                : <span className="pf-titulo-vazio"><PencilSimple aria-hidden /> Escolher título</span>}
            </button>
            <div className="pf-nome">{trainer.name}</div>
            <div className="pf-selos">
              {remoto && (
                <button type="button" className="pf-selo" onClick={() => irPara('ranking')}>
                  <Trophy weight="fill" aria-hidden /> #{fmt.format(remoto.rank)}
                  <span className="pf-selo-de">de {fmt.format(remoto.totalJogadores)}</span>
                </button>
              )}
              {remoto?.noHallDaFama && (
                <span className="pf-selo" data-ouro title={`No Hall da Fama desde ${new Date(remoto.noHallDaFama).toLocaleDateString('pt-BR')}`}>
                  <Crown weight="fill" aria-hidden /> Hall da Fama
                </span>
              )}
            </div>
            <div className="pf-xp">
              <span className="pf-xp-barra"><i style={{ width: `${expPct}%` }} /></span>
              <span className="pf-xp-texto">
                {fmt.format(Math.max(0, Math.floor(progresso.into)))} / {fmt.format(Math.floor(progresso.needed))} XP
                {' '}para o Nv {trainer.level + 1}
              </span>
            </div>
          </div>

          <button type="button" className="pf-ajustes" aria-label="Ajustes" title="Ajustes" onClick={() => irPara('config')}>
            <GearSix weight="fill" aria-hidden />
          </button>
          {corpo && <img src={corpo} alt="" aria-hidden className="pf-corpo" draggable={false} />}
        </div>
      }
      subheader={(
        <div className="px-[.65em] py-[.5em]">
          <SegmentedTabs value={aba} onChange={setAba} options={ABAS.map((o) => (
            o.value === 'aparencia' && novidadesDoPerfil > 0
              ? { ...o, icone: <span className="inline-block h-[.5em] w-[.5em] rounded-full bg-bad" role="status" aria-label="Novidade" /> }
              : o))} />
        </div>
      )}
    >
      {aba === 'resumo' && <Resumo remoto={remoto} irPara={irPara} meuId={meuId} />}
      {aba === 'capturas' && <Capturas />}
      {aba === 'aparencia' && (
        <Aparencia meuId={meuId} meuAvatar={meuAvatar} aoFechar={() => setAba('resumo')} />
      )}
      {/* Sair fica no fim da rolagem, e não num rodapé fixo: no celular o
          rodapé comia uma faixa da pouca altura que sobra embaixo do cartão. */}
      <div className="pf-rodape">
        <button
          type="button"
          className="pf-sair"
          onClick={() =>
            askConfirm({
              title: 'Sair da conta?',
              message: 'Seu progresso já está salvo. Você precisará entrar de novo com email e senha.',
              confirmLabel: 'Sair da conta',
              onConfirm: () => void signOut(),
            })
          }
        >
          <SignOut aria-hidden /> Sair da conta
        </button>
      </div>
    </Painel>
  )
}

/** A bolinha chega ate a secao do item novo, que abre sozinha e rola pra vista. */
function Aparencia({ meuId, meuAvatar, aoFechar }: { meuId: string | null; meuAvatar: string | null; aoFechar: () => void }) {
  const titulos = useItensNovos('titulo'), skins = useItensNovos('skin')
  return (
    <div className="flex flex-col gap-[.8em]">
      <Secao titulo="Foto">
        {meuId && <SeletorDeAvatar userId={meuId} atual={meuAvatar} aoFechar={aoFechar} />}
      </Secao>
      <Secao titulo="Título" recolhivel novos={titulos.porVer} focar={titulos.novos.size > 0}>
        <SeletorDeTitulo />
      </Secao>
      <Secao titulo="Visual no campo" dica="O treinador que anda atrás do seu POKE na caçada. Vale na hora."
        novos={skins.porVer} focar={skins.novos.size > 0 && titulos.novos.size === 0}>
        {meuId && <SeletorDeSkin userId={meuId} />}
      </Secao>
    </div>
  )
}

function Secao({ titulo, dica, recolhivel, novos = 0, focar = false, children }: {
  titulo: string; dica?: string; recolhivel?: boolean
  /** Itens novos ainda nao vistos: acende a bolinha da secao. */
  novos?: number
  /** Abre e rola ate aqui (tem item novo nesta visita). */
  focar?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  // Recolhivel: a lista de titulos e longa e empurrava o "Visual no campo"
  // para o fim da rolagem. Comeca fechada; a seta abre e fecha.
  const [aberta, setAberta] = useState(!recolhivel)
  useEffect(() => {
    if (!focar) return
    setAberta(true)
    ref.current?.scrollIntoView?.({ block: 'start' })
  }, [focar])
  const rotulo = (
    <span className="flex items-center gap-[.4em]">
      <SectionLabel>{titulo.toUpperCase()}</SectionLabel>
      {novos > 0 && <span className="inline-block h-[.5em] w-[.5em] rounded-full bg-bad" role="status" aria-label="Novidade" />}
    </span>
  )
  return (
    <section ref={ref} className="flex flex-col gap-[.35em]">
      {recolhivel ? (
        <button
          type="button"
          aria-expanded={aberta}
          onClick={() => setAberta((v) => !v)}
          className="flex cursor-pointer items-center justify-between gap-[.5em] border-0 bg-transparent p-0 text-left text-inherit"
        >
          {rotulo}
          <CaretDown aria-hidden className="shrink-0 transition-transform" style={{ transform: aberta ? 'rotate(180deg)' : undefined }} />
        </button>
      ) : rotulo}
      {dica && <p className="m-0 text-[.75em] text-menu-muted">{dica}</p>}
      {aberta && children}
    </section>
  )
}

function Resumo({ remoto, irPara, meuId }: {
  remoto: Awaited<ReturnType<typeof perfil>> | undefined
  irPara: (tela: ScreenName) => void
  meuId: string | null
}) {
  const wallet = useGameStateStore((s) => s.wallet)
  const pokedexKills = useGameStateStore((s) => s.pokedexKills)
  const especialidades = useGameStateStore((s) => s.especialidades)
  const desbloqueadas = useConquistasStore((s) => s.desbloqueadas)
  const vitrine = useConquistasStore((s) => s.vitrine)
  const { data: insignias } = useInsignias(meuId)
  const [estojo, setEstojo] = useState(false)

  // "Batalhas vencidas" sai da Pokedex, e nao de `perfStats`: perfStats zera a
  // cada entrada em hunt (e a amostra do piso do farm offline), entao ele
  // nunca foi um total de carreira. A contagem por especie e cumulativa.
  let batalhas = 0
  let batalhasShiny = 0
  for (const contagem of Object.values(pokedexKills)) {
    batalhas += (contagem.normal ?? 0) + (contagem.shiny ?? 0)
    batalhasShiny += contagem.shiny ?? 0
  }
  const especiesVistas = Object.keys(pokedexKills).length
  const pokedexPct = (especiesVistas / TOTAL_ESPECIES) * 100

  const platina = resumoDaPlatina(CATALOGO_DE_CONQUISTAS, desbloqueadas)
  const destaque = vitrine.map((id) => CATALOGO_DE_CONQUISTAS.find((c) => c.id === id)).filter((c) => c != null)

  const maestria = progressoGlobal(especialidades)
  const principal = elementoPrincipal(especialidades)
  const nivelPrincipal = principal ? totalDoElemento(especialidades, principal) : 0

  return (
    <div className="flex flex-col gap-[.8em]">
      <div className="pf-numeros">
        <Numero icone={<Sword weight="fill" />} cor="var(--color-ember, #e25822)" valor={fmtCompacto.format(batalhas)} rotulo="Batalhas vencidas" completo={fmt.format(batalhas)} />
        <Numero icone={<Sparkle weight="fill" />} cor="var(--color-shiny)" valor={fmt.format(batalhasShiny)} rotulo="Shinys derrotados" />
        <Numero icone={<Clock weight="fill" />} cor="var(--color-exp)" valor={remoto ? duracaoCurta(remoto.segundosJogados) : '—'} rotulo="Tempo de jogo" />
        <Numero
          icone={<CalendarBlank weight="fill" />}
          cor="var(--color-menu-brand)"
          valor={remoto?.contaCriadaEm ? haQuanto(remoto.contaCriadaEm) : '—'}
          rotulo="Treinador há"
          completo={remoto?.contaCriadaEm ? `Desde ${new Date(remoto.contaCriadaEm).toLocaleDateString('pt-BR')}` : undefined}
        />
      </div>

      <div className="pf-carteira">
        <span><Coins weight="fill" className="text-gold" aria-hidden /> <b className="text-gold">{fmt.format(wallet.gold)}</b> ouro</span>
        <span><Diamond weight="fill" className="text-diamond" aria-hidden /> <b className="text-diamond">{fmt.format(wallet.diamonds)}</b> diamantes</span>
      </div>

      <Secao titulo="Coleção">
        <div className="pf-colecao">
          <Bloco
            cor="var(--color-exp)"
            icone={<BookOpen weight="fill" />}
            titulo="Pokédex"
            valor={`${especiesVistas} de ${TOTAL_ESPECIES}`}
            pct={pokedexPct}
            onClick={() => irPara('pokedex')}
          />
          <Bloco
            cor="var(--color-gold)"
            icone={<Medal weight="fill" />}
            titulo="Conquistas"
            valor={`${fmt.format(platina.pontos)} pts`}
            pct={platina.total ? (platina.feitas / platina.total) * 100 : 0}
            detalhe={destaque.length > 0
              ? (
                <span className="pf-vitrine">
                  {destaque.map((c) => (
                    <Medal key={c.id} weight="fill" aria-label={c.nome} style={{ color: COR_DO_NIVEL_DE_CONQUISTA[c.nivel] }} />
                  ))}
                </span>
              )
              : `Platina ${platina.feitas}/${platina.total}`}
            onClick={() => irPara('conquistas')}
          />
          <Bloco
            cor="#b98cf2"
            icone={<ShieldStar weight="fill" />}
            titulo="Insígnias"
            valor={insignias ? `${insignias.size} de ${TOTAL_INSIGNIAS}` : '—'}
            pct={insignias ? (insignias.size / TOTAL_INSIGNIAS) * 100 : 0}
            detalhe={estojo ? 'Esconder estojo' : 'Ver estojo'}
            aberto={estojo}
            onClick={() => setEstojo((v) => !v)}
          />
          <Bloco
            cor={principal ? colorForType(principal) : 'var(--color-menu-brand)'}
            icone={principal
              ? <SeloDoElemento tipo={principal} dano={especialidades[principal].dano} defesa={especialidades[principal].defesa} tamanho={1.6} />
              : <Trophy weight="fill" />}
            titulo="Maestria"
            valor={`${maestria.atual} de ${maestria.max} níveis`}
            pct={maestria.max ? (maestria.atual / maestria.max) * 100 : 0}
            detalhe={principal ? `${patenteDe(nivelPrincipal).nome} em ${NOME_DO_ELEMENTO[principal]}` : 'Nenhum elemento ainda'}
            onClick={() => irPara('especialidades')}
          />
        </div>
        {estojo && <EstojoDeInsignias userId={meuId} />}
      </Secao>
    </div>
  )
}

function Numero({ icone, cor, valor, rotulo, completo }: {
  icone: ReactNode; cor: string; valor: string; rotulo: string; completo?: string
}) {
  return (
    <div className="pf-numero" style={{ '--pf-cor': cor } as CSSProperties} title={completo}>
      <span className="pf-numero-icone" aria-hidden>{icone}</span>
      <span className="pf-numero-valor">{valor}</span>
      <span className="pf-numero-rotulo">{rotulo}</span>
    </div>
  )
}

function Bloco({ cor, icone, titulo, valor, pct, detalhe, aberto, onClick }: {
  cor: string; icone: ReactNode; titulo: string; valor: string; pct: number
  detalhe?: ReactNode; aberto?: boolean; onClick: () => void
}) {
  return (
    <button
      type="button"
      className="pf-bloco"
      style={{ '--pf-cor': cor } as CSSProperties}
      onClick={onClick}
      aria-expanded={aberto}
    >
      <span className="pf-bloco-icone" aria-hidden>{icone}</span>
      <span className="pf-bloco-texto">
        <span className="pf-bloco-titulo">{titulo}</span>
        <span className="pf-bloco-valor">{valor}</span>
        {detalhe && <span className="pf-bloco-detalhe">{detalhe}</span>}
      </span>
      <CaretRight className="pf-bloco-seta" aria-hidden data-aberto={aberto || undefined} />
      <span className="pf-bloco-barra" aria-hidden><i style={{ width: `${Math.min(100, pct)}%` }} /></span>
    </button>
  )
}

function Capturas() {
  // O log vem do banco, e nao de `team` + `bagPokes`: a mochila deixou de ser
  // carregada no boot (ver mochilaStore). So consulta com a ABA aberta.
  const { data: capturas = [], isLoading } = useQuery({
    queryKey: ['capturas-recentes'],
    queryFn: () => carregarCapturasRecentes(CAPTURAS_NO_LOG),
    staleTime: 30000,
  })
  // O carregamento vem ANTES do estado vazio de proposito: "nenhuma captura"
  // durante a consulta era informacao falsa para quem tem mochila cheia.
  if (isLoading) return <Carregando texto="Carregando suas capturas..." />
  if (capturas.length === 0) {
    return (
      <div className="p-[1.2em] text-center text-[.85em] text-menu-muted">
        Nenhuma captura registrada ainda. Ligue o Auto-Catch no painel do Bot.
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-[.45em]">
      <SectionLabel>ÚLTIMAS {CAPTURAS_NO_LOG} CAPTURAS</SectionLabel>
      <ul className="pf-capturas">
        {capturas.map((poke) => {
          const species = SPECIES[poke.speciesId]
          const url = faceIconUrl(poke.speciesId, poke.isShiny)
          const raridade = rarityOf(poke)
          return (
            <li key={poke.uid} className="pf-captura" style={{ '--pf-cor': raridade.color } as CSSProperties}>
              <span className="pf-captura-rosto">
                {/* O aro e o mesmo da Equipe e da Mochila (src/raridade.css). */}
                <span {...molduraDaRaridade(poke, 'var(--color-menu-wash)')} className="moldura-raridade pf-captura-moldura">
                  {url && <img src={url} alt="" />}
                </span>
                {poke.isShiny && <Sparkle weight="fill" className="pf-captura-shiny" aria-label="Shiny" />}
              </span>
              <span className="pf-captura-nome">{species?.name ?? poke.speciesId}</span>
              <span className="pf-captura-info">
                <span style={textoDaCor(raridade.color)}>{raridade.label}</span> · Nv {poke.level}
              </span>
              {poke.capturedAt && <span className="pf-captura-quando">{haQuanto(poke.capturedAt)}</span>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
