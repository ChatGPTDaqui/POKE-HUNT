// "Como voce ganhou isto": a origem de um titulo ou de uma skin, em pedacos.
// O jogador liberava sem perceber e depois nao sabia de onde tinha vindo.
export function Origem({ partes, quando, className }: { partes: readonly string[]; quando?: string | null; className?: string }) {
  const [primeira, ...resto] = partes
  if (!primeira) return null
  return (
    <span className={className}>
      <b>{primeira}</b>
      {resto.map((p, i) => <span key={p}>{i === resto.length - 1 && resto.length > 1 ? ': ' : ' · '}<span>{p}</span></span>)}
      {quando && <span className="opacity-70">{' ('}<span>{new Date(quando).toLocaleDateString('pt-BR')}</span>)</span>}
    </span>
  )
}
