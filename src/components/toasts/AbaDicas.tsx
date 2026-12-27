import { useEffect, useRef } from 'react'
import { ROTULO_DA_DICA } from '@/data/dicas'
import { SPECIES } from '@/data/pokes'
import { useChatStore } from '@/stores/chatStore'
import { useDicasStore } from '@/stores/dicasStore'
import { useUiStore } from '@/stores/uiStore'

/** Preenche o "👋 Nome" no Mundo; quem envia é o jogador. */
function darBoasVindas(nome: string) {
  useChatStore.getState().setRascunho(`👋 ${nome} `)
  useUiStore.getState().setChatTab('mundo')
}

export function AbaDicas() {
  const itens = useDicasStore((s) => s.itens)
  const marcarVistas = useDicasStore((s) => s.marcarVistas)
  const fimRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    marcarVistas()
    fimRef.current?.scrollIntoView({ block: 'end' })
  }, [itens, marcarVistas])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[.45em] overflow-auto overscroll-contain px-[.55em] pt-[.3em] pb-[.6em] text-[.76em]">
      {itens.length === 0 && <div className="text-n500">Nada por aqui ainda.</div>}
      {itens.map((item) => item.tipo === 'dica' ? (
        <p key={item.id} className="break-words">
          <b className="mr-[.35em] text-gold">{ROTULO_DA_DICA[item.dica.tipo]}</b>
          <span className="text-n300">{item.dica.texto}</span>
        </p>
      ) : item.tipo === 'shiny' ? (
        <p key={item.id} className="break-words">
          <b translate="no" className="text-n200">{item.nome}</b> <span className="text-n300">capturou um shiny:</span>{' '}
          <b translate="no" className="text-gold">✦ {SPECIES[item.especie]?.name ?? item.especie}</b>
        </p>
      ) : (
        <div key={item.id} className="flex flex-wrap items-center gap-[.4em]">
          <span><b translate="no" className="text-n200">{item.nome}</b> <span className="text-n300">acabou de chegar</span></span>
          <button type="button" onClick={() => darBoasVindas(item.nome)}
            className="jogo-botão cursor-pointer rounded-[.4em] border border-n700 px-[.5em] text-n300 hover:border-primary">
            Dar boas-vindas
          </button>
        </div>
      ))}
      <div ref={fimRef} />
    </div>
  )
}
