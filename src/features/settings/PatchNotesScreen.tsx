import { sortedPatchNotes } from '@/data/patchNotes'
import { GameCard } from '@/components/game/controls'

export function PatchNotesScreen() {
  const notes = sortedPatchNotes()
  return (
    <div className="flex flex-col gap-[.45em]">
      {notes.map((note) => (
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
