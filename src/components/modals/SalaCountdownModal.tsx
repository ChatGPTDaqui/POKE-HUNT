// Contagem regressiva entre salas de uma hunt (ver
// engine/systems/salaSystem.ts#registrarAbate/aplicarTransicaoDeSala): a
// quota de abates da sala atual fechou, a proxima ja foi sorteada por baixo
// (world.salaPendente — o "carregamento" adiantado), e o jogo fica congelado
// ate zerar.
//
// ELA VIROU A CUTSCENE DE AREA (PH-471), e o motivo e que a informacao que
// faltava aqui era justamente a principal. A versao anterior mostrava
//
//     "Entrando em nova área..."   +   3-2-1
//
// dentro de um `CampoOverlay` — e NAO dizia qual area, defeito que a nota de
// `stores/splashDeSalaVanilla.ts` ja registrava por escrito. O jogador ficava
// tres segundos parado olhando um numero.
//
// E ELA VOLTOU PRA FAIXA DO `CampoOverlay` NA PH-482, sem perder o que ganhou
// aqui: a cutscene inteira passou a viver no retangulo do campo (pedido do dono
// — "sem sobressair sobre outros menus"), entao esta tela agora tem a moldura da
// versao antiga E a informacao da versao nova.
//
// O TEMPO NAO MUDOU. `SALA_TRANSITION_COUNTDOWN` continua em 3s e continua
// congelando movimento e combate — a cutscene OCUPA esses segundos com a arte e
// o nome do lugar que esta entrando, em vez de acrescentar espera.
//
// O SPLASH DE CHEGADA (PH-395) CONTINUA, e nao e repeticao: ele roda DEPOIS,
// sobre o jogo ja rodando, e diz `Sala N/M` e a faixa de nivel — o dado de
// progresso. Este aqui e a apresentacao do lugar, com o jogo parado.
import { backgroundParaSala } from '@/data/maps'
import { quantidadeDeSalas } from '@/data/estagios'
import { ehSalaEspecial, janelaDaSala, nomeDaSala, SALA_TRANSITION_COUNTDOWN } from '@/engine/systems/salaSystem'
import { useWorldStore } from '@/stores/worldStore'
import { CAMADA_DOS_AVISOS } from '@/components/camadaDosAvisos'
import { CenaDeViagem } from './CutsceneDeArea'

export function SalaCountdownModal() {
  const remaining = useWorldStore((s) => s.salaCountdownRemaining)
  const pendente = useWorldStore((s) => s.salaPendente)
  const mapDef = useWorldStore((s) => s.mapDef)
  const esperandoSala = useWorldStore((s) => Boolean(
    s.salaSobAutoridade && s.sala && s.protetorResolvido && !s.salaPendente && s.salaCountdownRemaining == null,
  ))
  const contando = remaining != null && remaining > 0
  const fundo = pendente && mapDef ? backgroundParaSala(mapDef, pendente) : mapDef?.bg
  const especial = ehSalaEspecial(pendente)
  const salas = quantidadeDeSalas(mapDef?.id ?? '')
  const niveis = pendente && mapDef?.levelRange ? janelaDaSala(mapDef.levelRange, pendente.indice, salas) : null

  return (
    <>
      {esperandoSala && !contando && <VitoriaSobreOChefe />}
      <CenaDeViagem
        id={pendente ? `${pendente.chave}-${pendente.indice}` : 'sala'}
        cena={!contando ? null : {
          arte: fundo?.image ?? null,
          corDeFundo: fundo?.primary ?? '#0b0b12',
          chamada: pendente?.indice === 0 ? 'Estágio concluído' : especial ? 'Sala especial!' : 'Nova área',
          titulo: nomeDaSala(pendente ?? null) ?? 'Nova área',
          subtitulo: niveis ? `Lv ${niveis[0]}-${niveis[1]}` : null,
          destaque: especial ? 'especial' : undefined,
          progresso: 1 - remaining / SALA_TRANSITION_COUNTDOWN,
          rodape: <div className="viagem-contagem">{Math.ceil(remaining)}</div>,
        }}
      />
    </>
  )
}

const CSS_VITORIA = `
@keyframes festa-chefe-entra {
  0%   { opacity: 0; transform: translateY(.3em) scale(.85) }
  18%  { opacity: 1; transform: translateY(0) scale(1.06) }
  28%  { transform: scale(1) }
  100% { opacity: 1; transform: scale(1) }
}
@keyframes festa-chefe-estrela {
  0%   { opacity: 0; transform: translate(0, 0) scale(.4) }
  25%  { opacity: 1 }
  100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1) }
}
@media (prefers-reduced-motion: reduce) {
  .festa-chefe-texto, .festa-chefe-estrela { animation: none !important }
}
`

const ESTRELAS = [[-7, -3], [7, -3], [-5, 3], [5, 3], [0, -5], [-9, 0], [9, 0]]

/**
 * CHEFE DERROTADO sem cobrir o campo (12/12/2026, pedido do dono). Antes era a
 * cutscene de tela cheia enquanto o servidor abria a proxima sala; agora e so
 * um letreiro grande, que o clique atravessa, e o POKE comemora pulando em
 * campo (ver `celebrandoVitoria` no Renderer).
 */
function VitoriaSobreOChefe() {
  return (
    <div className={`pointer-events-none fixed inset-0 ${CAMADA_DOS_AVISOS} flex items-center justify-center`} role="status" aria-live="polite">
      <style>{CSS_VITORIA}</style>
      <div className="relative flex flex-col items-center gap-[.3em]">
        {ESTRELAS.map(([dx, dy], i) => (
          <span
            key={i}
            aria-hidden
            className="festa-chefe-estrela absolute left-1/2 top-1/2 text-[1.4em] text-amber-300"
            style={{ ['--dx' as string]: `${dx}em`, ['--dy' as string]: `${dy}em`, animation: `festa-chefe-estrela 1.4s ${i * 0.08}s ease-out both` }}
          >
            ★
          </span>
        ))}
        <h2
          className="festa-chefe-texto text-[3em] font-black uppercase leading-none tracking-[.05em] text-amber-300"
          style={{ WebkitTextStroke: '.07em #000', paintOrder: 'stroke fill', textShadow: '0 .1em 0 #000, 0 0 .6em rgba(251,191,36,.5)', animation: 'festa-chefe-entra 700ms ease-out both' }}
        >
          Chefe derrotado!
        </h2>
        <p className="rounded-full bg-black/70 px-[1em] py-[.2em] text-[.9em] font-bold text-white">Abrindo a próxima área…</p>
      </div>
    </div>
  )
}
