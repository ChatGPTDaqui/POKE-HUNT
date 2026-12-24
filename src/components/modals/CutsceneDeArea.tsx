// A cena de viagem: entrada na hunt, troca de sala e volta ao Hospital.
//
// Refeita em 18/12/2026. A versao anterior era um retangulo entre o trilho e a
// doca com tarjas pretas de cinema: sobrava cenario velho em volta e a arte do
// destino aparecia emoldurada de preto. Agora a arte sangra ate as bordas da
// tela e fica ATRAS da HUD (mesma camada de `CamadaDeCena`), entao nenhum menu
// e coberto e nao ha borda nenhuma.
//
// O que vale desde antes e continua valendo:
//  - a cena OCUPA uma espera que ja existe, ela nao acrescenta tempo nenhum;
//  - o nome so aparece junto da arte (ou quando ela falha), nunca antes;
//  - a cena engole o clique no campo, mas o botao do rodape responde;
//  - `prefers-reduced-motion` tira o movimento e deixa so o fade.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useFaixaDoCampo } from '@/hooks/useFaixaDoCampo'
import { DicaDaVez } from '@/components/DicaDaVez'
import { cn } from '@/lib/utils'
import './cenaDeViagem.css'

export interface DadosDaViagem {
  arte: string | null
  corDeFundo: string
  titulo: string
  subtitulo: string | null
  /** Linha pequena acima do nome. */
  chamada?: string
  /** 0 a 1. `null` = espera sem prazo conhecido: a Poké Bola vai e volta. */
  progresso?: number | null
  /** Quanto dura cada passo do progresso, pra Poké Bola rolar sem degrau. */
  passoMs?: number
  /** Embaixo da rota: contagem, aviso de carregando ou botao. */
  rodape?: ReactNode
  destaque?: 'especial' | 'hospital'
}

function Rota({ progresso = null, passoMs = 150 }: Pick<DadosDaViagem, 'progresso' | 'passoMs'>) {
  return (
    <div aria-hidden className="viagem-rota" data-sem-prazo={progresso == null || undefined}
      style={progresso == null ? undefined : {
        '--viagem-pct': `${Math.max(0, Math.min(1, progresso)) * 100}%`, '--viagem-passo': `${passoMs}ms`,
      } as CSSProperties}>
      <i className="viagem-rota-feita" />
      <i className="viagem-bola" />
      <i className="viagem-destino" />
    </div>
  )
}

export function CutsceneDeArea({
  arte, corDeFundo, titulo, subtitulo, chamada = 'Viajando para', progresso, passoMs, rodape, destaque, saindo = false,
}: DadosDaViagem & { saindo?: boolean }) {
  const [arteChegou, setArteChegou] = useState<boolean | null>(arte ? null : false)
  const revelar = arteChegou !== null
  const faixa = useFaixaDoCampo()

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Entrando em ${titulo}`}
      data-destaque={destaque}
      className={cn('viagem absolute inset-0 overflow-hidden', saindo ? 'viagem-saindo pointer-events-none' : 'pointer-events-auto')}
      style={{ '--viagem-cor': corDeFundo } as CSSProperties}
    >
      {arte && (
        <img
          src={arte}
          alt=""
          aria-hidden
          ref={(el) => { if (el?.complete && el.naturalWidth > 0) setArteChegou(true) }}
          onLoad={() => setArteChegou(true)}
          onError={() => setArteChegou(false)}
          className={cn('viagem-arte', arteChegou ? 'opacity-100' : 'opacity-0')}
        />
      )}
      <div className="viagem-faixa" style={faixa}>
        <div className="viagem-placa">
          {revelar && (
            <div className="viagem-letreiro">
              <p className="viagem-chamada">{chamada}</p>
              <h2 className="viagem-titulo">{titulo}</h2>
              {subtitulo && <p className="viagem-subtitulo">{subtitulo}</p>}
            </div>
          )}
          <Rota progresso={progresso} passoMs={passoMs} />
          {rodape}
          <DicaDaVez />
        </div>
      </div>
    </div>
  )
}

const DURACAO_DA_SAIDA_MS = 320

/** Segura a ultima cena pelo tempo do fade, pra o mapa novo surgir por baixo. */
export function CenaDeViagem({ id, cena }: { id: string | number; cena: DadosDaViagem | null }) {
  const ultima = useRef<{ id: string | number; cena: DadosDaViagem } | null>(null)
  if (cena) ultima.current = { id, cena }
  const aberta = cena != null
  const [apagada, setApagada] = useState(true)
  useEffect(() => {
    if (aberta) { setApagada(false); return }
    const t = setTimeout(() => setApagada(true), DURACAO_DA_SAIDA_MS)
    return () => clearTimeout(t)
  }, [aberta])

  const atual = cena ? { id, cena } : apagada ? null : ultima.current
  if (!atual) return null
  return <CutsceneDeArea key={atual.id} {...atual.cena} saindo={!aberta} />
}
