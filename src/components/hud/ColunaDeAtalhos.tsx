// Atalhos permanentes abaixo do treinador: Missões (Diário, Objetivos,
// Conquistas e Bestiário numa janela só), Calculadora, PvP, Contratos e
// Especialidades — as duas últimas com tela própria desde 18/12/2026. Ícones com nomes acessíveis em todos os regimes e bolha no PC.
// O topo medido e a rolagem local evitam colisões com a HUD em telas baixas.
import { Calculator, CheckSquare, Flag, Sparkle, Sword, TreeStructure, type Icon } from '@phosphor-icons/react'
import { usePendenciasDosAtalhos } from '@/features/missoes/pendenciasDeMissoes'
import { useAbrirMissoes } from '@/features/missoes/useAbrirMissoes'
import { NotificationBadge } from '@/components/game/NotificationBadge'
import { SeloNovo, useSeloNovoDeProfissoes } from '@/components/game/SeloNovo'
import { Explicacao } from '@/components/shared/Explicacao'
import type { ReactNode } from 'react'
import { useUiStore, useDeviceMode, type ScreenName } from '@/stores/uiStore'
import { cn } from '@/lib/utils'
import { MarcaDeCadeado } from '@/features/primeirosPassos/MarcaDeCadeado'
import { useTrancas } from '@/features/primeirosPassos/useDesbloqueio'
import { useDestaqueDoPasso } from '@/features/primeirosPassos/useDestaqueDoPasso'

/**
 * Os tres destinos da coluna. Exportado porque `ActionDock` precisa filtrar
 * exatamente estes da grade do "Mais": o mesmo destino nos dois lugares somaria
 * badge duas vezes, e o jogador leria "2 pendencias" onde ha uma — a mesma regra
 * que `TELAS_NA_BARRA` ja aplica pros slots da doca.
 */
export const TELAS_NA_COLUNA: { screen: ScreenName; label: string; Icon: Icon }[] = [
  { screen: 'calc', label: 'Calculadora', Icon: Calculator },
  { screen: 'pvp', label: 'PvP', Icon: Sword },
  // 08/12/2026: atalhos diretos para duas abas de Missões, logo abaixo do PvP.
  { screen: 'tasks', label: 'Contratos', Icon: CheckSquare },
  { screen: 'especialidades', label: 'Especialidades', Icon: Sparkle },
  { screen: 'profissoes', label: 'Profissões', Icon: TreeStructure },
]

export function ColunaDeAtalhos() {
  const currentScreen = useUiStore((s) => s.currentScreen)
  const toggleScreen = useUiStore((s) => s.toggleScreen)
  const tranca = useTrancas()
  const profissoes = useSeloNovoDeProfissoes()
  // O passo atual que aponta pra uma aba de Missoes acende o atalho unico.
  const destaqueTasks = useDestaqueDoPasso('tasks')
  const destaqueEspecialidades = useDestaqueDoPasso('especialidades')
  const destaques: Record<string, ReturnType<typeof useDestaqueDoPasso> | undefined> = {
    tasks: destaqueTasks, especialidades: destaqueEspecialidades,
  }
  const estaAberta = (screen: ScreenName) => currentScreen === screen
  const trilhoHeight = useUiStore((s) => s.trilhoHeight)
  const pendenciasDosAtalhos = usePendenciasDosAtalhos()
  const { abertas: missoesAbertas, total: totalMissoes, abrir: abrirMissoes } = useAbrirMissoes()
  const navHeight = useUiStore((s) => s.navHeight)

  return (
    // `top` vem da medida do trilho, e nao de um `em` fixo: a altura dele muda
    // com o regime, com o nome da especie em campo e com o `hudScale`. A folga
    // de meio `em` e a mesma que o rodape usa.
    //
    // `pointer-events-none` no container e `auto` nos botoes: a coluna e
    // estreita, mas a caixa dela nao pode capturar clique do canvas na faixa
    // vazia abaixo do ultimo botao.
    <div
      data-journey-shortcuts
      className="pointer-events-none absolute right-[.5em] z-[35] flex flex-col items-end gap-[.15em]"
      // Treinador no cabeçalho; atalhos abaixo da altura realmente medida.
      style={{ top: `calc(${trilhoHeight}px + .5em)`,
        maxHeight: `calc(100% - ${trilhoHeight + navHeight}px - 1em)`, overflowY: 'auto' }}
    >
      <ShortcutHint label="Missões"><button type="button" data-keep-open aria-label="Missões"
        aria-pressed={missoesAbertas}
        onClick={abrirMissoes}
        className="journey-shortcut vidro pointer-events-auto relative">
        <Flag aria-hidden weight={missoesAbertas ? 'fill' : 'regular'} />
        <NotificationBadge count={totalMissoes} titulo={`${totalMissoes} prêmio(s) para coletar em Missões`} />
      </button></ShortcutHint>
      {TELAS_NA_COLUNA.map(({ screen, label, Icon }) => (
        <ShortcutHint key={screen} label={label}><button
          key={screen}
          type="button"
          // `data-keep-open`: estes botoes ja alternam a tela sozinhos. Sem a
          // marca, o fechar-ao-tocar-fora do sheet fecharia a tela ANTES do
          // onClick e o gesto viraria "fecha e reabre" — mesma razao da doca.
          data-keep-open
          aria-label={label}
          aria-pressed={estaAberta(screen)}
          onClick={() => {
            destaques[screen]?.aoTocar()
            toggleScreen(screen)
          }}
          className={cn(
            'journey-shortcut vidro pointer-events-auto',
            estaAberta(screen) ? 'text-foreground' : 'text-n300',
            'relative', tranca(screen) && 'opacity-55', destaques[screen]?.classe,
          )}
        >
          {tranca(screen) && <MarcaDeCadeado passoId={tranca(screen)!} />}
          {screen === 'profissoes' && profissoes.novo && <SeloNovo />}
          <Icon className="shrink-0 text-[1.15em]" weight={estaAberta(screen) ? 'fill' : 'regular'} />
          <NotificationBadge count={pendenciasDosAtalhos[screen] ?? 0} titulo={`${pendenciasDosAtalhos[screen] ?? 0} novidade(s) em ${label}`} />
        </button></ShortcutHint>
      ))}
    </div>
  )
}

function ShortcutHint({ label, children }: { label: string; children: ReactNode }) {
  const { coarse } = useDeviceMode()
  return coarse ? children : <Explicacao envolve="bloco" conteudo={label} side="left">{children}</Explicacao>
}
