import { useEffect, useState } from 'react'
import { sortedPatchNotes, type PatchNoteEntry } from '@/data/patchNotes'
import { GameCard, SegmentedTabs } from '@/components/game/controls'
import { EM_CONSTRUCAO } from '@/data/emConstrucao'
import { useUiStore } from '@/stores/uiStore'
import { traduzirNotasAntigas } from '@/features/traducao/traducaoNaTela'

export function PatchNotesScreen() {
  const [notes, setNotes] = useState<PatchNoteEntry[]>(() => sortedPatchNotes())

  // As antigas (e a traducao delas) so baixam com esta tela aberta.
  useEffect(() => {
    let vivo = true
    void Promise.all([import('@/data/patchNotesAntigas'), traduzirNotasAntigas()])
      .then(([m]) => { if (vivo) setNotes(sortedPatchNotes(m.PATCH_NOTES)) })
      .catch(() => {})
    return () => { vivo = false }
  }, [])

  const aba = useUiStore((s) => s.abaDePatchNotes)
  const setAba = useUiStore((s) => s.setAbaDePatchNotes)

  return (
    <div className="flex flex-col gap-[.45em]">
      <SegmentedTabs value={aba} onChange={setAba}
        options={[{ value: 'notas', label: 'Novidades' }, { value: 'futuro', label: 'Em construção' }]} />
      {aba === 'futuro' ? <EmConstrucao /> : notes.map((note) => (
        <GameCard key={note.version} className="p-[.6em]">
          <div className="flex items-baseline justify-between gap-[.5em]">
            <b className="font-medium">{note.title}</b>
            <span className="shrink-0 text-[.75em] text-menu-muted">v{note.version} · {note.date}</span>
          </div>
          <ul className="mt-[.4em] list-disc pl-[1.2em] text-[.8em] text-menu-muted">
            {note.highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </GameCard>
      ))}
    </div>
  )
}

function EmConstrucao() {
  return (
    <>
      <p className="text-[.8em] text-menu-muted">
        Spoilers do que estamos pensando. São ideias em construção: sem data, e podem mudar. Conte o que achou pelo botão de sugestões.
      </p>
      {EM_CONSTRUCAO.map((i) => (
        <GameCard key={i.titulo} className="p-[.6em]">
          <div className="flex items-baseline justify-between gap-[.5em]">
            <b className="font-medium">{i.titulo}</b>
            <span className="shrink-0 rounded-full border border-menu-line px-[.55em] text-[.7em] text-menu-muted">{i.etapa}</span>
          </div>
          <p className="mt-[.3em] text-[.8em] text-menu-muted">{i.texto}</p>
        </GameCard>
      ))}
    </>
  )
}
