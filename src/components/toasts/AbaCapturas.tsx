// Aba "Capturas" do chat (08/12/2026): as capturas do jogador, da mais nova à
// mais antiga. Carrega 200 de cada vez e só busca o próximo lote quando a
// barra chega perto do fim. Passar o mouse num POKE mostra os status dele.
import { useCallback, useEffect, useRef, useState } from 'react'
import { carregarCapturasRecentes } from '@/data/remote/mochilaRemota'
import type { PokeInstance, StatBlock } from '@/data/pokes'
import { SPECIES } from '@/data/pokes'
import { RARITIES, textoDaCor } from '@/data/rarity'
import { NATURES } from '@/data/natures'
import { Explicacao } from '@/components/shared/Explicacao'

export const CAPTURAS_POR_LOTE = 200
const FOLGA_PARA_CARREGAR_PX = 80

const ROTULOS: [keyof StatBlock, string][] = [
  ['hp', 'HP'], ['atkFis', 'Ataque'], ['def', 'Defesa'],
  ['atkEsp', 'At. Esp.'], ['defEsp', 'Def. Esp.'], ['speed', 'Velocidade'],
]

function quando(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}/${mm} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function StatusDoPoke({ poke }: { poke: PokeInstance }) {
  const rar = RARITIES[poke.rarity] ?? RARITIES.comum
  const natureza = poke.nature ? NATURES[poke.nature]?.nome : null
  return (
    <div className="flex min-w-[11em] flex-col gap-[.15em]">
      <b>{poke.isShiny ? '✨ ' : ''}{SPECIES[poke.speciesId]?.name ?? poke.speciesId} · Nv {poke.level}</b>
      <span style={textoDaCor(rar.color)}>{rar.label}{natureza ? ` · ${natureza}` : ''}</span>
      <table className="mt-[.2em] tabular-nums">
        <thead><tr className="text-n400"><th className="text-left font-normal">Status</th><th className="px-[.4em] text-right font-normal">Valor</th><th className="text-right font-normal">IV</th></tr></thead>
        <tbody>
          {ROTULOS.map(([k, rotulo]) => (
            <tr key={k}><td>{rotulo}</td><td className="px-[.4em] text-right">{poke.stats?.[k] ?? '—'}</td><td className="text-right">{poke.ivs?.[k] ?? '—'}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function AbaCapturas({ carregar = carregarCapturasRecentes }: { carregar?: typeof carregarCapturasRecentes }) {
  const [capturas, setCapturas] = useState<PokeInstance[]>([])
  const [carregando, setCarregando] = useState(false)
  const [acabou, setAcabou] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const pedindo = useRef(false)

  const proximoLote = useCallback(async (inicio: number) => {
    if (pedindo.current) return
    pedindo.current = true
    setCarregando(true)
    try {
      const lote = await carregar(CAPTURAS_POR_LOTE, inicio)
      setCapturas((atual) => (inicio === 0 ? lote : [...atual, ...lote]))
      if (lote.length < CAPTURAS_POR_LOTE) setAcabou(true)
      setErro(null)
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      pedindo.current = false
      setCarregando(false)
    }
  }, [carregar])

  useEffect(() => { void proximoLote(0) }, [proximoLote])

  const aoRolar = (el: HTMLDivElement) => {
    if (acabou || carregando || erro) return
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - FOLGA_PARA_CARREGAR_PX) void proximoLote(capturas.length)
  }

  return (
    <div data-aba-capturas onScroll={(e) => aoRolar(e.currentTarget)}
      className="flex min-h-0 flex-1 flex-col gap-[.2em] overflow-auto overscroll-contain px-[.55em] pt-[.3em] pb-[.6em] text-[.76em]">
      {capturas.length === 0 && !carregando && !erro && <div className="text-n500">Nenhuma captura ainda.</div>}
      {capturas.map((poke) => {
        const cor = (RARITIES[poke.rarity] ?? RARITIES.comum).color
        return (
          <div key={poke.uid} className="flex items-baseline gap-[.4em]">
            <span className="shrink-0 text-n500 tabular-nums">{quando(poke.capturedAt)}</span>
            <Explicacao envolve="bloco" conteudo={<StatusDoPoke poke={poke} />} side="right">
              <span tabIndex={0} className="nome-com-cor cursor-help font-bold">
                <span style={textoDaCor(cor)}>{poke.isShiny ? '✨' : ''}{SPECIES[poke.speciesId]?.name ?? poke.speciesId}</span> <span className="font-normal text-n300">Nv {poke.level}</span>
              </span>
            </Explicacao>
          </div>
        )
      })}
      {carregando && <div className="text-n500">Carregando…</div>}
      {erro && <button type="button" className="text-left text-bad underline" onClick={() => void proximoLote(capturas.length)}>Não carregou. Tentar de novo</button>}
    </div>
  )
}
