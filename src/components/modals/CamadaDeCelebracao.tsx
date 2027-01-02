// Banner de conquista do momento: nivel do POKE e do treinador, evolucao, shiny,
// conquista, capitulo e titulo ou skin liberados.
//
// Um formato so, em faixa logo abaixo do topo, e por 10 segundos (pedido do
// dono, 01/01/2027). Antes o nivel comum era uma pilula de texto e os marcos um
// cartao no meio da luta; com 10s no centro o cartao taparia o combate inteiro.
// Um toque no banner fecha antes da hora.
//
// As regras de QUANDO (destaque e duracao) moram em `data/marcoDaCelebracao.ts`.
// Camada: a dos avisos da batalha, atras dos menus (components/camadaDosAvisos.ts).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, FlagBanner, Medal, UserCircle } from '@phosphor-icons/react'
import { CAMADA_DOS_AVISOS } from '@/components/camadaDosAvisos'
import { STAT_LABEL, STAT_ORDER } from '@/data/statLabels'
import type { StatBlock } from '@/data/pokes'
import { spriteUrl } from '@/data/sprites'
import { useCelebracaoStore, type Celebracao } from '@/stores/celebracaoStore'
import { esperaAJanelaFechar } from '@/stores/celebracaoStoreVanilla'
import { useJanelaSobreOCampo } from '@/stores/janelaSobreOCampo'
import { useUiStore } from '@/stores/uiStore'
import { DURACAO_DO_BANNER_MS, intensidadeDe } from '@/data/marcoDaCelebracao'
import { MARCOS_DE_TREINADOR } from '@/data/recompensasDeNivel'
import { telasQueOCapituloAbre } from '@/data/desbloqueios'
import { CAPITULOS } from '@/data/primeirosPassos'
import { SKINS_DO_TREINADOR } from '@/data/skinsDoTreinador'
import { origemDoTitulo, tituloPorId, VISUAL_DA_GEMA } from '@/data/titulos'
import { MenusQueAbre } from '@/features/primeirosPassos/CapitulosDaJornada'
import { CATALOGO_DE_CONQUISTAS } from '@/data/generated/conquistas.generated'
import { COR_DO_NIVEL_DE_CONQUISTA, NOME_DO_NIVEL_DE_CONQUISTA, ordenarPorNivel } from '@/features/conquistas/nivelDeConquista'
import { PreviaDaSkin, origemDaSkin } from '@/features/perfil/SeletorDeSkin'
import { Origem } from '@/features/titulos/Origem'
import { TituloComGema } from '@/features/titulos/TituloComGema'
import './celebracao.css'

/** Quantos marcos de treinador ficam no intervalo (de, ate]. */
export function marcosNoIntervalo(de: number, ate: number): number {
  return MARCOS_DE_TREINADOR.filter(m => m.nivel > de && m.nivel <= ate).length
}

export function CamadaDeCelebracao() {
  const atual = useCelebracaoStore((s) => s.fila[0] ?? null)
  const encerrar = useCelebracaoStore((s) => s.encerrarAtual)
  const adiar = useCelebracaoStore((s) => s.adiarAtual)
  // Com menu, painel, perfil ou tutorial aberto o banner nao desenha (PH-398), e
  // o de nivel PERDE a vez: o relogio segue, senao fechar a Mochila depois de um
  // minuto de farm soltaria uma fila de niveis ja passados. Conquista, capitulo
  // e titulo ou skin sao raros, entao esperam a janela fechar.
  const janelaAberta = useJanelaSobreOCampo()
  const espera = janelaAberta && atual != null && esperaAJanelaFechar(atual.celebracao)
  const inicio = useRef<{ id: number; em: number } | null>(null)

  useEffect(() => {
    if (!atual) return
    if (espera) {
      inicio.current = null
      const id = setInterval(adiar, 1000)
      return () => clearInterval(id)
    }
    if (inicio.current?.id !== atual.id) inicio.current = { id: atual.id, em: performance.now() }
    const t = setTimeout(encerrar, Math.max(0, DURACAO_DO_BANNER_MS - (performance.now() - inicio.current!.em)))
    return () => clearTimeout(t)
  }, [atual, encerrar, adiar, espera])

  if (!atual || janelaAberta) return null
  // A `key` no id: sem ela o React reusa o no e a animacao nao reinicia.
  const desde = inicio.current?.id === atual.id ? inicio.current.em : null
  return <Banner key={atual.id} c={atual.celebracao} desde={desde} fechar={encerrar} />
}

function Banner({ c, desde, fechar }: { c: Celebracao; desde: number | null; fechar: () => void }) {
  const trilho = useUiStore((s) => s.trilhoHeight)
  // Menu aberto e fechado no meio do banner: a animacao retoma de onde estava.
  const [passado] = useState(() => (desde == null ? 0 : performance.now() - desde))
  const destaque = intensidadeDe(c)
  return (
    <div className={`celeb-lugar pointer-events-none ${CAMADA_DOS_AVISOS}`} style={{ '--trilho': `${trilho}px` } as CSSProperties}>
      <div
        className="celeb-banner pointer-events-auto"
        role="status"
        data-destaque={destaque}
        onClick={fechar}
        style={{ '--cor': corDe(c), '--dura': `${DURACAO_DO_BANNER_MS}ms`, '--passado': `-${Math.round(passado)}ms` } as CSSProperties}
      >
        <span className="celeb-medalhao"><Medalhao c={c} /></span>
        <div className="celeb-texto">
          <span className="celeb-rotulo">{rotuloDe(c)}</span>
          <Corpo c={c} />
        </div>
        <i className="celeb-tempo" aria-hidden />
      </div>
    </div>
  )
}

/** As conquistas do banner, da mais valiosa pra menos (o catalogo resolve id -> nome/nivel). */
function conquistasDo(c: Extract<Celebracao, { tipo: 'conquista' }>) {
  return ordenarPorNivel(CATALOGO_DE_CONQUISTAS.filter((k) => c.ids.includes(k.id)))
}

/** O que as conquistas do banner liberaram: vai no proprio banner, e nao em outro logo atras. */
function premiosDe(ids: readonly string[]) {
  return {
    titulos: ids.map((id) => tituloPorId(id)).filter((t) => t?.origem === 'conquista'),
    skins: SKINS_DO_TREINADOR.filter((s) => s.desbloqueio.t === 'conquista' && ids.includes(s.desbloqueio.id)),
  }
}

function corDe(c: Celebracao): string {
  if (c.tipo === 'conquista') {
    const melhor = conquistasDo(c)[0]
    return melhor ? COR_DO_NIVEL_DE_CONQUISTA[melhor.nivel] : 'var(--color-gold)'
  }
  if (c.tipo === 'liberado') {
    const t = tituloPorId(c.titulos[0])
    return t ? VISUAL_DA_GEMA[t.gema].cor : 'var(--color-gold)'
  }
  if (c.tipo === 'shiny') return 'var(--color-shiny)'
  return c.tipo === 'nivel' ? 'var(--color-exp)' : 'var(--color-gold)'
}

function rotuloDe(c: Celebracao): string {
  switch (c.tipo) {
    case 'capitulo': return c.seguinte ? `Capítulo ${c.capitulo} completo!` : 'Jornada completa!'
    case 'conquista': return c.ids.length > 1 ? `${c.ids.length} conquistas!` : 'Conquista!'
    case 'liberado':
      if (c.titulos.length && c.skins.length) return 'Título e skin liberados!'
      if (c.titulos.length) return c.titulos.length > 1 ? 'Títulos liberados!' : 'Título liberado!'
      return c.skins.length > 1 ? 'Skins liberadas!' : 'Skin liberada!'
    case 'evolucao': return 'Evoluiu!'
    case 'shiny': return 'Shiny!'
    case 'treinador': return 'Treinador subiu de nível'
    case 'nivel': return 'Subiu de nível'
  }
}

function Medalhao({ c }: { c: Celebracao }): ReactNode {
  switch (c.tipo) {
    case 'nivel': return <Retrato id={c.especieId} shiny={c.isShiny} />
    case 'shiny': return <Retrato id={c.especieId} shiny />
    case 'evolucao': return <Retrato id={c.paraId} shiny={c.isShiny} />
    case 'treinador': return <UserCircle weight="fill" aria-hidden />
    case 'capitulo': return <FlagBanner weight="fill" aria-hidden />
    case 'conquista': {
      const skin = premiosDe(c.ids).skins[0]
      return skin ? <PreviaDaSkin id={skin.id} /> : <Medal weight="fill" aria-hidden />
    }
    case 'liberado': return c.skins[0] ? <PreviaDaSkin id={c.skins[0]} /> : <Medal weight="fill" aria-hidden />
  }
}

function Corpo({ c }: { c: Celebracao }) {
  switch (c.tipo) {
    case 'conquista': {
      const lista = conquistasDo(c)
      const { titulos, skins } = premiosDe(c.ids)
      const [primeira] = lista
      return <>
        {lista.slice(0, 2).map((k) => (
          <span key={k.id} className="celeb-linha">
            <b className="celeb-nome">{k.nome}</b>
            <small style={{ color: COR_DO_NIVEL_DE_CONQUISTA[k.nivel] }}>{NOME_DO_NIVEL_DE_CONQUISTA[k.nivel]}</small>
          </span>
        ))}
        {lista.length === 1 && <span className="celeb-detalhe">{primeira.descricao}</span>}
        {lista.length > 2 && <span className="celeb-detalhe">+{lista.length - 2} na tela de Conquistas</span>}
        {titulos.slice(0, 2).map((t) => <span key={t!.id} className="celeb-detalhe"><span>Título novo:</span> <TituloComGema titulo={t} /></span>)}
        {skins.slice(0, 2).map((s) => <span key={s.id} className="celeb-detalhe"><span>Skin nova:</span> <b>{s.nome}</b></span>)}
      </>
    }
    case 'liberado':
      return <>
        {c.titulos.slice(0, 2).map((id) => {
          const t = tituloPorId(id)
          return t && <span key={id}><TituloComGema titulo={t} className="celeb-nome" /><Origem partes={origemDoTitulo(t)} className="celeb-detalhe" /></span>
        })}
        {c.skins.slice(0, 2).map((id) => {
          const s = SKINS_DO_TREINADOR.find((x) => x.id === id)
          return s && <span key={id}><b className="celeb-nome">{s.nome}</b><Origem partes={origemDaSkin(s)} className="celeb-detalhe" /></span>
        })}
        <span className="celeb-detalhe">Use no seu perfil, em Aparência.</span>
      </>
    case 'capitulo': return <CorpoDoCapitulo seguinte={c.seguinte} />
    case 'shiny':
      return <><b className="celeb-nome">{c.nome}</b><span className="celeb-detalhe">Um encontro raro.</span></>
    case 'evolucao':
      return <span className="celeb-linha"><span>{c.deNome}</span><ArrowRight weight="bold" aria-hidden /><b className="celeb-nome">{c.paraNome}</b></span>
    case 'treinador': {
      const marcos = marcosNoIntervalo(c.nivelInicial, c.nivel)
      return <>
        <span className="celeb-linha"><b className="celeb-nome">{c.nome}</b><Nivel de={c.nivelInicial} ate={c.nivel} /></span>
        {marcos > 0 && (
          <span className="celeb-detalhe text-ok">
            <span>{marcos === 1 ? 'Prêmio de treinador liberado!' : `${marcos} prêmios de treinador liberados!`}</span> <span>Colete no topo da tela.</span>
          </span>
        )}
      </>
    }
    case 'nivel': {
      const subiram = STAT_ORDER.filter((k) => (c.ganhos?.[k] ?? 0) > 0)
      return <>
        <span className="celeb-linha"><b className="celeb-nome">{c.nome}</b><Nivel de={c.nivelInicial} ate={c.nivel} /></span>
        {/* `ganhos` pode vir zerado: a formula arredonda pra baixo, e em curva
            lenta um nivel legitimo nao move atributo nenhum. `null` = nao sabemos (Bau). */}
        {subiram.length === 0
          ? c.ganhos != null && <span className="celeb-detalhe">Nenhum atributo mudou neste nível.</span>
          : <span className="celeb-ganhos">{subiram.map((k) => <span key={k}><b>{`+${(c.ganhos as StatBlock)[k]}`}</b> <span>{STAT_LABEL[k]}</span></span>)}</span>}
        {c.golpesNovos.length > 0 && <span className="celeb-detalhe text-ok"><span>Golpe novo:</span> {c.golpesNovos.map((g, i) => <span key={g}>{i > 0 && ', '}<b>{g}</b></span>)}</span>}
      </>
    }
  }
}

/** O capitulo que comeca agora e o que ele abre; no ultimo, a despedida do professor. */
function CorpoDoCapitulo({ seguinte }: { seguinte?: number }) {
  const proximo = CAPITULOS.find((x) => x.numero === seguinte)
  if (!proximo) {
    return <span className="celeb-detalhe">Você completou a Jornada do Novato. O mundo inteiro é seu agora!</span>
  }
  return <>
    <span className="celeb-detalhe">{`A seguir: Capítulo ${proximo.numero}`}</span>
    <b className="celeb-nome">{proximo.titulo}</b>
    <span className="celeb-detalhe">{proximo.fala}</span>
    <MenusQueAbre telas={telasQueOCapituloAbre(proximo.numero)} className="text-[.72em] text-menu-muted" />
  </>
}

/** "Lv 35" quando subiu um; "Lv 33 → 35" quando o banner cobre um intervalo. */
function Nivel({ de, ate }: { de: number; ate: number }) {
  return <span className="celeb-nivel">{ate - de > 1 ? `Lv ${de} → ${ate}` : `Lv ${ate}`}</span>
}

function Retrato({ id, shiny }: { id: string; shiny: boolean }) {
  const url = spriteUrl(id, shiny)
  return url ? <img src={url} alt="" /> : null
}
