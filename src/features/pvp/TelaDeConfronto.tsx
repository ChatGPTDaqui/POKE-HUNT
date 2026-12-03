// Tela de confronto: os dois treinadores frente a frente por ~2 s enquanto o
// servidor resolve o duelo, antes da arena abrir. Portal fixo sobre o jogo.
import { createPortal } from 'react-dom'
import type { CartaoPvp } from '@/data/remote/pvpRpc'
import { EmblemaDaDivisao } from './EmblemaDaDivisao'
import { nomeDaDivisao } from './divisoes'
import { RetratoNaMoldura } from './RetratoNaMoldura'
import './pvp.css'

export interface Confronto {
  eu: CartaoPvp | null
  rival: CartaoPvp | null
}

function Lado({ c, lado, rotulo }: { c: CartaoPvp | null; lado: 'eu' | 'rival'; rotulo: string }) {
  return (
    <div className="pvp-confronto-lado" data-lado={lado}>
      {c ? (
        <>
          <RetratoNaMoldura avatar={c.avatar} moldura={c.moldura} divisao={c.divisao} tamanho={5} />
          <strong className="max-w-full break-words font-heading text-[1.2em] leading-tight">{c.nome}</strong>
          {c.titulo && <span className="text-[.8em] opacity-80">{c.titulo}</span>}
          {c.divisao ? (
            <span className="flex items-center gap-[.3em] text-[.9em]">
              <EmblemaDaDivisao divisao={c.divisao} tamanho={1.6} decorativo />
              {nomeDaDivisao(c.divisao)}
            </span>
          ) : (
            <span className="text-[.85em] opacity-80">{c.bot ? 'Treinador da arena' : 'Sem divisão'}</span>
          )}
        </>
      ) : (
        <span className="pvp-confronto-vazio" aria-label={`${rotulo} carregando`} />
      )}
    </div>
  )
}

export function TelaDeConfronto({ confronto }: { confronto: Confronto | null }) {
  if (!confronto) return null
  return createPortal(
    <div className="pvp-confronto" role="status" aria-live="polite"
      aria-label={`Duelo: ${confronto.eu?.nome ?? 'você'} contra ${confronto.rival?.nome ?? 'rival'}`}>
      <Lado c={confronto.eu} lado="eu" rotulo="Você" />
      <span className="pvp-confronto-vs" aria-hidden>VS</span>
      <Lado c={confronto.rival} lado="rival" rotulo="Rival" />
      <span className="pvp-confronto-dica">Preparando a arena…</span>
    </div>,
    document.body,
  )
}
