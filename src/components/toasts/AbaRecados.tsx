// Aba "Recados" do chat: avisos curtos dos devs. O campo de escrever só aparece
// para quem é admin do jogo.
import { useEffect, useState } from 'react'
import { LIMITE_DO_RECADO, useRecadosStore } from '@/stores/recadosStore'
import { GameButton } from '@/components/game/controls'

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

export function AbaRecados() {
  const { recados, souAdmin, erro, carregar, marcarVistos, publicar, apagar } = useRecadosStore()
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [apagando, setApagando] = useState<string | null>(null)

  useEffect(() => { void carregar() }, [carregar])
  useEffect(() => { marcarVistos() }, [recados, marcarVistos])

  async function enviar() {
    if (!texto.trim() || enviando) return
    setEnviando(true)
    if (await publicar(texto)) setTexto('')
    setEnviando(false)
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-[.45em] overflow-auto px-[.55em] py-[.35em] text-[.76em]">
        {recados.length === 0 && <div className="text-n500">Nenhum recado por enquanto.</div>}
        {recados.map((r) => (
          <div key={r.id} className="rounded-[.5em] border-l-2 border-gold bg-n900/60 px-[.55em] py-[.3em]">
            <div className="flex items-center gap-[.4em] text-[.85em] text-gold">
              <b>Equipe do jogo</b><span className="text-n500">{data(r.criado_em)}</span>
              <span className="flex-1" />
              {souAdmin && (
                <button type="button" className="text-n500 hover:text-bad"
                  onClick={() => (apagando === r.id ? void apagar(r.id) : setApagando(r.id))}>
                  {apagando === r.id ? 'Confirmar' : 'Apagar'}
                </button>
              )}
            </div>
            <p translate="no" className="break-words whitespace-pre-wrap text-n200">{r.texto}</p>
          </div>
        ))}
      </div>
      {erro && <div className="px-[.55em] pb-[.2em] text-[.7em] text-bad">{erro}</div>}
      {souAdmin && (
        <form className="flex shrink-0 items-end gap-[.3em] border-t border-n800 px-[.5em] py-[.4em]"
          onSubmit={(e) => { e.preventDefault(); void enviar() }}>
          <textarea
            name="recado"
            rows={2}
            value={texto}
            maxLength={LIMITE_DO_RECADO}
            placeholder="Escrever um recado para todos"
            onChange={(e) => setTexto(e.target.value)}
            className="jogo-campo min-w-0 flex-1 resize-none rounded-[.4em] border border-n700 bg-n900 px-[.5em] py-[.3em] font-[inherit] text-[.76em] text-foreground"
          />
          <GameButton type="submit" variant="primary" disabled={enviando || !texto.trim()}>Publicar</GameButton>
        </form>
      )}
    </>
  )
}
