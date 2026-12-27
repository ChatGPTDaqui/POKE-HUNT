// A bolha do campo de batalha (24/12/2026, pedido do dono): o campo mostra so
// simbolos, e a seta em cima de um deles, ou de um POKE, abre a explicacao. No
// celular o toque faz o mesmo. Quem descobre o que esta debaixo da seta e o
// Renderer (`apontar`); aqui so se le o mundo e escreve.
import { useLayoutEffect, useRef, useState } from 'react'
import { TypeChip } from '@/components/shared/TypeChip'
import { efeitosVisiveis, type EfeitoVisivel } from '@/data/efeitosVisiveis'
import { SPECIES } from '@/data/pokes'
import { baseStatTotal } from '@/data/spawnStrength'
import { descreverFonte, textoDoPrazo } from '@/data/textoDoEfeito'
import { tiposEmBatalha } from '@/engine/systems/efeitosTemporarios'
import type { WorldEntity } from '@/engine/types'
import { cenaDoMundo, contextoDoEfeito } from '@/render/persistentes/estados'
import { useCampoApontadoStore, type Apontado } from '@/stores/campoApontadoStore'
import { useRendererStore } from '@/stores/rendererStore'
import { useWorldStore } from '@/stores/worldStore'

const FOLGA = 8

export function InfoDoCampo() {
  const apontado = useCampoApontadoStore((s) => s.apontado)
  return apontado ? <Bolha key={`${apontado.donoId}:${apontado.efeitoId}`} apontado={apontado} /> : null
}

function Bolha({ apontado }: { apontado: Apontado }) {
  const { donoId, efeitoId, caixa } = apontado
  const dono = useWorldStore((s) => (s.player?.id === donoId ? s.player : s.enemies.find((e) => e.id === donoId)) ?? null)
  const ref = useRef<HTMLDivElement>(null)
  const [lugar, setLugar] = useState<{ left: number; top: number } | null>(null)
  // Ao lado do corpo, no lado com mais espaco; sem espaco, embaixo ou em cima.
  useLayoutEffect(() => {
    const el = ref.current, pai = el?.offsetParent
    if (!el || !pai) return
    const L = pai.clientWidth, A = pai.clientHeight, w = el.offsetWidth, h = el.offsetHeight
    const prende = (v: number, max: number) => Math.max(FOLGA, Math.min(v, max - FOLGA))
    const direita = caixa.x + caixa.w + FOLGA * 3, esquerda = caixa.x - w - FOLGA * 3
    let left: number, top = caixa.y + caixa.h / 2 - h / 2
    if (caixa.x + caixa.w / 2 > L / 2 && direita + w <= L - FOLGA) left = direita
    else if (esquerda >= FOLGA) left = esquerda
    else if (direita + w <= L - FOLGA) left = direita
    else {
      left = caixa.x + caixa.w / 2 - w / 2
      top = caixa.y + caixa.h + FOLGA * 2
      if (top + h > A * 0.8) top = caixa.y - h - FOLGA * 6
    }
    const novo = { left: Math.round(prende(left, L - w)), top: Math.round(prende(top, A - h)) }
    setLugar((v) => (v && v.left === novo.left && v.top === novo.top ? v : novo))
  }, [caixa, efeitoId, donoId, dono])

  const lista = dono ? efeitosVisiveis(dono, contextoDoEfeito(dono, cenaDoMundo(useWorldStore.getState()))) : []
  const efeito = efeitoId ? lista.find((e) => e.id === efeitoId) : undefined
  // O balao de um simbolo guarda o ultimo que viu: se o POKE cair ou o efeito
  // acabar com a seta parada, o texto continua ate ela mexer.
  const memoria = useRef<{ dono: WorldEntity; efeito: EfeitoVisivel } | null>(null)
  if (dono && efeito) memoria.current = { dono, efeito }
  const visto = efeitoId ? memoria.current : null
  const especie = dono && SPECIES[dono.poke.speciesId]
  if (efeitoId ? !visto : !dono || !especie) return null
  return (
    <div
      ref={ref}
      role="tooltip"
      data-testid="info-do-campo"
      className="pointer-events-none absolute z-[26] w-max max-w-[min(18em,calc(100%-16px))] rounded-[.5em] border border-menu-line bg-popover px-[.7em] py-[.55em] text-[.8em] leading-snug text-popover-foreground shadow-lg"
      style={lugar ?? { left: 0, top: 0, visibility: 'hidden' }}
    >
      {visto ? <DoEfeito dono={visto.dono} efeito={visto.efeito} /> : <DoPoke dono={dono!} nome={especie!.name} lista={lista} />}
    </div>
  )
}

function DoPoke({ dono, nome, lista }: { dono: WorldEntity; nome: string; lista: EfeitoVisivel[] }) {
  const especie = SPECIES[dono.poke.speciesId]!
  const tipos = dono.tipoForcado ? [dono.tipoForcado] : tiposEmBatalha(dono, especie).filter((t) => t !== null)
  return (
    <div className="flex flex-col gap-[.35em]">
      <div className="flex items-center gap-[.4em]">
        <b className="font-semibold">{nome}</b>
        <span className="text-menu-muted">Lv {dono.poke.level}</span>
        {tipos.map((t) => <TypeChip key={t} type={t} full />)}
      </div>
      <Linha rotulo="HP" valor={`${Math.max(0, Math.ceil(dono.poke.hp))} / ${dono.poke.stats.hp}`} />
      <Linha rotulo="Total base" valor={String(baseStatTotal(dono.poke.speciesId))} />
      {lista.length > 0 && (
        <ul className="flex flex-col gap-[.1em] border-t border-menu-line pt-[.35em]">
          {lista.map((e) => (
            <li key={e.id} className="flex justify-between gap-[1em]">
              <span className="flex items-center gap-[.4em]"><Marca cor={e.cor} />{e.nome}</span>
              {e.detalhe && <span className="tabular-nums">{e.detalhe}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** A cor do efeito vai no quadrado e nao no texto: amarelo em fundo claro nao se le. */
function Marca({ cor }: { cor: string }) {
  return <i aria-hidden="true" className="size-[.6em] shrink-0 rounded-[2px] border border-foreground/60" style={{ background: cor }} />
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-[1.5em]">
      <span className="text-menu-muted">{rotulo}</span>
      <b className="font-medium tabular-nums">{valor}</b>
    </div>
  )
}

function DoEfeito({ dono, efeito }: { dono: WorldEntity; efeito: EfeitoVisivel }) {
  // Atributo guarda as proprias fontes; o resto, quem lembra e a camada de desenho.
  const visto = useRendererStore.getState().renderer?.origemDoEfeito(dono.id, efeito.id) ?? null
  const origem = efeito.fontes.length > 0
    ? efeito.fontes.map(descreverFonte)
    : visto?.golpe ? [visto.deQuem ? `${visto.golpe} (${visto.deQuem})` : visto.golpe] : []
  return (
    <div className="flex flex-col gap-[.2em]">
      <span className="flex items-center gap-[.4em]"><Marca cor={efeito.cor} /><b className="font-semibold">{efeito.verbete.titulo}</b></span>
      {origem.length > 0 && <span>{`Origem: ${origem.join(' · ')}`}</span>}
      <span>{textoDoPrazo(efeito)}</span>
      {/* So o que ele faz: o verbete inteiro ja abre no selo do HUD. O titulo do atributo ja diz o numero. */}
      {efeito.categoria !== 'atributo' && efeito.verbete.corpo[0] && <span className="text-menu-muted">{efeito.verbete.corpo[0]}</span>}
    </div>
  )
}
