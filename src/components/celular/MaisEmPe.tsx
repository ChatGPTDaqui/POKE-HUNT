// Aba "Mais" do celular em pé: tudo que não tem aba própria, em três grupos.
// Missões fica de fora: tem atalho com selo no campo, e dois selos dobrariam a conta.
// O selo da aba soma exatamente os selos daqui (`usePendenciasDoMais`).
import {
  ArrowsLeftRight, Books, Calculator, ChartLineUp, ChatCircleText, CheckSquare, Gear, GraduationCap,
  Newspaper, Sparkle, Sword, TreeStructure, Trophy, type Icon,
} from '@phosphor-icons/react'
import { EquipmentArt, type ArtKind } from '@/components/game/JourneyArtwork'
import { NotificationBadge } from '@/components/game/NotificationBadge'
import { Sheet } from '@/components/game/Sheet'
import { BonusAtivos } from '@/components/hud/BotaoBonusDeAtributos'
import { usePendenciasDosAtalhos } from '@/features/missoes/pendenciasDeMissoes'
import { MarcaDeCadeado } from '@/features/primeirosPassos/MarcaDeCadeado'
import { useTrancas } from '@/features/primeirosPassos/useDesbloqueio'
import { useDestaqueDoPasso } from '@/features/primeirosPassos/useDestaqueDoPasso'
import { JanelaDeSugestao } from '@/features/sugestoes/BotaoDeSugestoes'
import { fraseDasPendencias, usePendenciasDoMercado, usePendenciasDoSocial } from '@/hooks/usePendencias'
import { cn } from '@/lib/utils'
import { useUiStore, type ScreenName } from '@/stores/uiStore'
import { TelaMovel } from './TelaMovel'
import { SeloNovo, useSeloNovoDeProfissoes } from '@/components/game/SeloNovo'

interface DestinoDoMais { id: ScreenName | 'bonus' | 'sugestoes'; rotulo: string; arte?: ArtKind; Icon?: Icon }

export const GRUPOS_DO_MAIS: { titulo: string; destinos: DestinoDoMais[] }[] = [
  { titulo: 'Mais usados', destinos: [
    { id: 'pokedex', rotulo: 'Pokédex', arte: 'dex' },
    { id: 'mercado', rotulo: 'Mercado', arte: 'market' },
    { id: 'social', rotulo: 'Social', arte: 'social' },
    { id: 'pvp', rotulo: 'PvP', Icon: Sword },
    { id: 'ranking', rotulo: 'Ranking', Icon: Trophy },
    { id: 'troca', rotulo: 'Troca', Icon: ArrowsLeftRight },
  ] },
  { titulo: 'Progresso', destinos: [
    { id: 'tasks', rotulo: 'Contratos', Icon: CheckSquare },
    { id: 'especialidades', rotulo: 'Especialidades', Icon: Sparkle },
    { id: 'profissoes', rotulo: 'Profissões', Icon: TreeStructure },
    { id: 'bonus', rotulo: 'Bônus', Icon: ChartLineUp },
  ] },
  { titulo: 'Ajuda e ajustes', destinos: [
    { id: 'wiki', rotulo: 'Wiki', Icon: Books },
    { id: 'tutoriais', rotulo: 'Tutoriais', Icon: GraduationCap },
    { id: 'calc', rotulo: 'Calculadora', Icon: Calculator },
    { id: 'patch', rotulo: 'Patch notes', Icon: Newspaper },
    { id: 'sugestoes', rotulo: 'Sugestões', Icon: ChatCircleText },
    { id: 'config', rotulo: 'Ajustes', Icon: Gear },
  ] },
]

export function usePendenciasDoMais(): { total: number; por: Partial<Record<string, number>>; doSocial: string | null } {
  const mercado = usePendenciasDoMercado()
  const social = usePendenciasDoSocial()
  const atalhos = usePendenciasDosAtalhos()
  const por: Partial<Record<string, number>> = { ...atalhos, mercado, social: social.total }
  return { total: Object.values(por).reduce<number>((s, n) => s + (n ?? 0), 0), por, doSocial: fraseDasPendencias(social) }
}

export function MaisEmPe() {
  const aberto = useUiStore((s) => s.moreOpen)
  const folha = useUiStore((s) => s.folhaDoMais)
  const setFolha = useUiStore((s) => s.setFolhaDoMais)
  return (
    <>
      {aberto && <GradeDoMais aoAbrirBonus={() => setFolha('bonus')} aoSugerir={() => setFolha('sugestao')} />}
      {aberto && folha === 'bonus' && (
        <Sheet appearance="journey" winKey="efeitos" snap="conteudo" zIndex={34} title="Bônus" onClose={() => setFolha(null)}>
          <BonusAtivos />
        </Sheet>
      )}
      {aberto && folha === 'sugestao' && <JanelaDeSugestao onFechar={() => setFolha(null)} />}
    </>
  )
}

function GradeDoMais({ aoAbrirBonus, aoSugerir }: { aoAbrirBonus: () => void; aoSugerir: () => void }) {
  const fechar = () => useUiStore.getState().setMoreOpen(false)
  const tranca = useTrancas()
  const { por, doSocial } = usePendenciasDoMais()
  const contratos = useDestaqueDoPasso('tasks')
  const profissoes = useSeloNovoDeProfissoes()
  const especialidades = useDestaqueDoPasso('especialidades')
  const destaques: Partial<Record<string, typeof contratos>> = { tasks: contratos, especialidades }

  function abrir(id: DestinoDoMais['id']) {
    destaques[id]?.aoTocar()
    if (id === 'bonus') aoAbrirBonus()
    else if (id === 'sugestoes') aoSugerir()
    else useUiStore.getState().openScreen(id)
  }

  return (
    <TelaMovel winKey="mais" zIndex={33} onClose={fechar}
      title={<span className="journey-title"><EquipmentArt kind="more" /><span>Mais</span></span>}>
      {GRUPOS_DO_MAIS.map((grupo) => (
        <section key={grupo.titulo} aria-label={grupo.titulo} className="celular-grupo">
          <h3>{grupo.titulo}</h3>
          <div className="celular-destinos">
            {grupo.destinos.map(({ id, rotulo, arte, Icon }) => {
              const passo = id === 'bonus' || id === 'sugestoes' ? null : tranca(id)
              const selo = por[id] ?? 0
              return (
                <button key={id} type="button" aria-label={rotulo} data-locked={passo ? true : undefined}
                  onClick={() => abrir(id)} className={cn('celular-destino', destaques[id]?.classe)}>
                  {passo && <MarcaDeCadeado passoId={passo} />}
                  {id === 'profissoes' && profissoes.novo && <SeloNovo />}
                  {arte ? <EquipmentArt kind={arte} /> : Icon && <Icon weight="duotone" aria-hidden />}
                  <span>{rotulo}</span>
                  <NotificationBadge count={selo}
                    titulo={id === 'social' && doSocial ? `${rotulo}: ${doSocial}` : `${selo} pendência(s) em ${rotulo}`} />
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </TelaMovel>
  )
}
