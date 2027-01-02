// Seletor de titulo (21/10/2026): cada opcao ja mostra o efeito da gema, entao o
// jogador escolhe vendo como vai ficar. Perfil do treinador e aba Conquistas.
import { useConquistasStore } from '@/stores/conquistasStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { origemDoTitulo, titulosDisponiveis, VISUAL_DA_GEMA } from '@/data/titulos'
import { cn } from '@/lib/utils'
import { useItensNovos } from '@/features/novidades/novidades'
import { SeloDeNovo } from '@/features/novidades/SeloDeNovo'
import { Explicacao } from '@/components/shared/Explicacao'
import { Origem } from './Origem'
import { TituloComGema } from './TituloComGema'

export function SeletorDeTitulo({ className }: { className?: string }) {
  const desbloqueadas = useConquistasStore((s) => s.desbloqueadas)
  const atual = useConquistasStore((s) => s.titulo)
  const escolher = useConquistasStore((s) => s.escolherTitulo)
  const carregado = useConquistasStore((s) => s.carregado)
  const especialidades = useGameStateStore((s) => s.especialidades)
  const { novos, aoVer } = useItensNovos('titulo')
  const profissoes = useGameStateStore((s) => s.profissoes)
  const todos = titulosDisponiveis(desbloqueadas, especialidades, profissoes)
  // Os novos primeiro: a lista rola, e o que acabou de sair ficava escondido no meio.
  const opcoes = [...todos.filter((t) => novos.has(t.id)), ...todos.filter((t) => !novos.has(t.id))]

  if (!carregado) return <p className={cn('text-[.8em] text-menu-muted', className)}>Carregando títulos…</p>
  if (opcoes.length === 0) {
    return (
      <p className={cn('text-[.8em] text-menu-muted', className)}>
        Ganhe títulos com conquistas Ouro, Lenda Viva e Platina, fechando uma categoria inteira de conquistas (selo), com Especialidade nos níveis 3, 7 e 10 e com os marcos das Profissões.
      </p>
    )
  }
  const escolhido = todos.find((t) => t.id === atual)
  return (
    <div className={cn('flex flex-col gap-[.35em]', className)}>
    {/* No toque nao ha bolha: escolher mostra a origem aqui em cima. */}
    {escolhido && <p className="text-[.8em] leading-tight text-menu-muted"><Origem partes={origemDoTitulo(escolhido)} quando={desbloqueadas[escolhido.id]} /></p>}
    <div role="radiogroup" aria-label="Título exibido" className="flex max-h-[14em] flex-col gap-[.25em] overflow-y-auto">
      <OpcaoDeTitulo ativo={atual == null} onClick={() => void escolher(null)}>
        <span className="text-menu-muted">Sem título</span>
      </OpcaoDeTitulo>
      {opcoes.map((t) => (
        <Explicacao key={t.id} envolve="bloco" apenasHover conteudo={<Origem partes={origemDoTitulo(t)} quando={desbloqueadas[t.id]} />}>
        <OpcaoDeTitulo ativo={atual === t.id} onClick={() => void escolher(t.id)}>
          <TituloComGema titulo={t} className="min-w-0" />
          {novos.has(t.id) && <SeloDeNovo aoVer={() => aoVer(t.id)} />}
          <span className="ml-auto shrink-0 text-[.75em] text-menu-muted">{VISUAL_DA_GEMA[t.gema].nome}</span>
        </OpcaoDeTitulo>
        </Explicacao>
      ))}
    </div>
    </div>
  )
}

function OpcaoDeTitulo({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={ativo} onClick={onClick}
      className={cn(
        'flex min-h-[2.2em] w-full items-center gap-[.5em] rounded-[.45em] border px-[.6em] py-[.25em] text-left text-[.85em]',
        ativo ? 'border-menu-brand bg-menu-wash' : 'border-menu-line hover:bg-menu-wash',
      )}>
      {children}
    </button>
  )
}
