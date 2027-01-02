// Escolha da skin do treinador em campo (08/10), na secao "Outfit" do Perfil.
//
// Cada opcao mostra o boneco parado de frente (quadro 0 da linha "baixo" do
// Idle). A troca vale na hora no campo (cache local); a gravacao no servidor
// (09/10, pro rival ver no duelo) vai por tras — se falhar, avisa.
//
// SKIN TRANCADA (17/10/2026): so as gratis da franquia sao livres; as outras
// pedem uma conquista ou um marco de profissao. A trancada aparece em silhueta, com o requisito escrito
// embaixo, e nao troca. Quem decide de verdade e o servidor
// (`definir_skin_treinador` recusa); a tela so evita o pedido inutil.
import { useEffect, useRef, useState } from 'react'
import { SKINS_DO_TREINADOR, folhaDaSkin, quadroDaSkin, skinDesbloqueada, type SkinDoTreinador } from '@/data/skinsDoTreinador'
import { origemDaConquista } from '@/data/titulos'
import { Explicacao } from '@/components/shared/Explicacao'
import { Origem } from '@/features/titulos/Origem'
import { skinDe, useSkinDoTreinadorStore } from '@/stores/skinDoTreinadorStore'
import { useConquistasStore } from '@/stores/conquistasStore'
import { useToastStore } from '@/stores/toastStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useItensNovos } from '@/features/novidades/novidades'
import { SeloDeNovo } from '@/features/novidades/SeloDeNovo'
import { cn } from '@/lib/utils'

interface Props {
  userId: string
}

/** Como a skin LIBERADA foi ganha. A trancada segue com a `dica`, que nao entrega conquista secreta. */
export function origemDaSkin({ desbloqueio: d }: SkinDoTreinador): string[] {
  if (d.t === 'gratis') return ['Liberada desde o início']
  return d.t === 'conquista' ? origemDaConquista(d.id) : ['Profissão', d.dica]
}

export function SeletorDeSkin({ userId }: Props) {
  const atual = useSkinDoTreinadorStore((s) => skinDe(s.porUsuario, userId))
  const definirMeu = useSkinDoTreinadorStore((s) => s.definirMeu)
  const conquistas = useConquistasStore((s) => s.desbloqueadas)
  const talentos = useGameStateStore((s) => s.profissoes?.talentos)
  const carregado = useConquistasStore((s) => s.carregado)
  const carregar = useConquistasStore((s) => s.carregar)
  const { novos, aoVer } = useItensNovos('skin')
  const skins = [...SKINS_DO_TREINADOR.filter((s) => novos.has(s.id)), ...SKINS_DO_TREINADOR.filter((s) => !novos.has(s.id))]

  // Sem as conquistas carregadas toda skin de merito pareceria trancada. A
  // leitura e a mesma da tela de Conquistas (e celebra o que fechar nela).
  useEffect(() => {
    if (!carregado) void carregar()
  }, [carregado, carregar])

  function escolher(id: string) {
    if (id === atual) return
    definirMeu(userId, id).catch(() => {
      useToastStore.getState().pushToast('Skin trocada só neste aparelho: não deu pra salvar no servidor.', 'error', 'world')
    })
  }

  const quando = (s: SkinDoTreinador) => (s.desbloqueio.t === 'conquista' ? conquistas[s.desbloqueio.id] : null)
  const escolhida = SKINS_DO_TREINADOR.find((s) => s.id === atual)

  return (
    <div className="flex flex-col gap-[.35em]">
    {/* No toque nao ha bolha: escolher mostra a origem aqui em cima. */}
    {escolhida && <p className="text-[.8em] leading-tight text-menu-muted"><Origem partes={origemDaSkin(escolhida)} quando={quando(escolhida)} /></p>}
    <div className="grid grid-cols-[repeat(auto-fit,minmax(72px,1fr))] gap-[.35em]" data-testid="seletor-de-skin">
      {skins.map((s) => {
        const livre = skinDesbloqueada(s, conquistas, talentos)
        const dica = s.desbloqueio.t === 'gratis' ? null : s.desbloqueio.dica
        return (
          <Explicacao key={s.id} envolve="bloco" apenasHover
            conteudo={livre ? <Origem partes={origemDaSkin(s)} quando={quando(s)} /> : dica}>
          <button
            type="button"
            aria-label={livre ? s.nome : `${s.nome} (trancada: ${dica})`}
            aria-pressed={atual === s.id}
            aria-disabled={!livre}
            onClick={() => livre && escolher(s.id)}
            className={cn(
              'relative flex flex-col items-center gap-[.15em] rounded-[.5em] border bg-menu-wash px-[.2em] pb-[.25em] pt-[.35em]',
              atual === s.id ? 'border-gold' : novos.has(s.id) ? 'border-bad' : 'border-menu-line hover:border-menu-line',
              !livre && 'cursor-not-allowed',
            )}
          >
            {novos.has(s.id) && <SeloDeNovo aoVer={() => aoVer(s.id)} className="absolute right-[.25em] top-[.25em]" />}
            <PreviaDaSkin id={s.id} trancada={!livre} />
            <span className="max-w-full text-center text-[.7em] leading-tight text-menu-ink">
              {livre ? s.nome : `🔒 ${s.nome}`}
            </span>
            {!livre && dica && (
              <span className="text-center text-[.6em] leading-tight text-menu-muted">{dica}</span>
            )}
          </button>
          </Explicacao>
        )
      })}
    </div>
    </div>
  )
}

/** Vira true quando o elemento chega perto da tela: sao ~100 KB por folha, e a lista e longa. */
function usePertoDaTela() {
  const ref = useRef<SVGSVGElement>(null)
  const [perto, setPerto] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (perto || !el) return
    const olho = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) setPerto(true)
    }, { rootMargin: '200px' })
    olho.observe(el)
    return () => olho.disconnect()
  }, [perto])
  return { ref, perto }
}

/** O viewport recorta um único quadro; a imagem não é esticada nem mostra o vizinho. */
export function PreviaDaSkin({ id, trancada = false }: { id: string; trancada?: boolean }) {
  const { frameWidth, frameHeight } = quadroDaSkin(id)
  const { ref, perto } = usePertoDaTela()
  return <svg ref={ref} aria-hidden="true" focusable="false" className="block h-[4em] w-full overflow-hidden"
    viewBox={`0 0 ${frameWidth} ${frameHeight}`}
    // Silhueta: o mesmo quadro, so que preto e meio apagado — mostra QUEM e,
    // sem entregar a roupa.
    style={trancada ? { filter: 'brightness(0) opacity(.45)' } : undefined}>
    {/* SVG interno = recorte de verdade. So o viewBox do externo nao corta:
        com a caixa mais larga que o quadro, o "meet" sobra espaco dos lados e
        o quadro vizinho da folha aparecia ali (skins "cortadas", 23/10). */}
    <svg width={frameWidth} height={frameHeight} viewBox={`0 0 ${frameWidth} ${frameHeight}`} overflow="hidden">
      {perto && <image href={folhaDaSkin(id, 'Idle')} width={frameWidth * 2} height={frameHeight * 8} />}
    </svg>
  </svg>
}
