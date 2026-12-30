// As telas de menu ficam fora do pacote que abre o jogo. Todas baixam em segundo
// plano logo depois da entrada; clique antes disso baixa so a tela pedida.
//
// Sem `React.lazy`: ele suspende por um instante mesmo com o modulo ja baixado, e
// guarda a falha para sempre. Aqui, tela baixada aparece no mesmo quadro do clique
// e falha de rede tem "Tentar de novo".
import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { conexaoPermiteAquecer } from '@/data/preload'
import type { ScreenName } from '@/stores/uiStore'

type Tela = () => ReactElement | null

const BAIXAR: Record<ScreenName, () => Promise<Tela>> = {
  equipe: () => import('@/features/team/TeamMenu').then((m) => m.TeamMenu),
  mochila: () => import('@/features/bag/BagMenu').then((m) => m.BagMenu),
  loja: () => import('@/features/shop/ShopMenu').then((m) => m.ShopMenu),
  hunts: () => import('@/features/hunt/HuntMenu').then((m) => m.HuntMenu),
  pokedex: () => import('@/features/pokedex/PokedexMenu').then((m) => m.PokedexMenu),
  wiki: () => import('@/features/wiki/WikiMenu').then((m) => m.WikiMenu),
  config: () => import('@/features/settings/SettingsScreen').then((m) => m.SettingsScreen),
  bestiario: () => import('@/features/bestiario/BestiarioMenu').then((m) => m.BestiarioMenu),
  tasks: () => import('@/features/contratos/ContratosMenu').then((m) => m.ContratosMenu),
  social: () => import('@/features/social/SocialMenu').then((m) => m.SocialMenu),
  calc: () => import('@/features/calc/CalculadoraMenu').then((m) => m.CalculadoraMenu),
  mercado: () => import('@/features/mercado/MercadoMenu').then((m) => m.MercadoMenu),
  ranking: () => import('@/features/ranking/RankingMenu').then((m) => m.RankingMenu),
  tutoriais: () => import('@/features/tutorial/TutoriaisMenu').then((m) => m.TutoriaisMenu),
  especialidades: () => import('@/features/especialidades/EspecialidadesMenu').then((m) => m.EspecialidadesMenu),
  profissoes: () => import('@/features/profissoes/ProfissoesMenu').then((m) => m.ProfissoesMenu),
  troca: () => import('@/features/troca/TrocaMenu').then((m) => m.TrocaMenu),
  pvp: () => import('@/features/pvp/PvpMenu').then((m) => m.PvpMenu),
  conquistas: () => import('@/features/conquistas/ConquistasMenu').then((m) => m.ConquistasMenu),
  missoes: () => import('@/features/missoes/MissoesMenu').then((m) => m.MissoesMenu),
  patch: () => import('@/features/settings/PatchNotesScreen').then((m) => m.PatchNotesScreen),
  herbalista: () => import('@/features/herbalista/HerbalistaMenu').then((m) => m.HerbalistaMenu),
}

/** A partida ja tem download proprio (arte da hunt): as telas esperam ela assentar. */
export const ESPERA_ANTES_DAS_TELAS_MS = 4000

const prontas = new Map<ScreenName, Tela>()

export async function baixarTela(nome: ScreenName): Promise<Tela> {
  const tela = prontas.get(nome) ?? await BAIXAR[nome]()
  prontas.set(nome, tela)
  return tela
}

/** Uma por vez, para nao disputar a rede com a partida. Devolve o cancelamento. */
export function baixarTelasAoFundo(): () => void {
  if (!conexaoPermiteAquecer()) return () => {}
  let cancelado = false
  const id = setTimeout(() => { void (async () => {
    for (const nome of Object.keys(BAIXAR) as ScreenName[]) {
      if (cancelado) return
      // Falha aqui nao pode recarregar a pagina no meio da caçada: o script
      // `recuperar-build` do index.html ignora a falha enquanto isto esta ligado.
      if (prontas.has(nome)) continue
      window.pokeBaixandoAoFundo = true
      try { await baixarTela(nome) } catch { return } finally { window.pokeBaixandoAoFundo = false }
    }
  })() }, ESPERA_ANTES_DAS_TELAS_MS)
  return () => { cancelado = true; clearTimeout(id) }
}

export function useTela(nome: ScreenName | null) {
  const [falhou, setFalhou] = useState<ScreenName | null>(null)
  const [, redesenhar] = useState(0)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    if (!nome || prontas.has(nome)) return
    let vivo = true
    baixarTela(nome).then(
      () => { if (vivo) redesenhar((n) => n + 1) },
      () => { if (vivo) setFalhou(nome) },
    )
    return () => { vivo = false }
  }, [nome, tentativa])

  const tentarDeNovo = useCallback(() => {
    setFalhou(null)
    setTentativa((n) => n + 1)
  }, [])
  return { Tela: nome ? prontas.get(nome) ?? null : null, falhou: !!nome && falhou === nome, tentarDeNovo }
}

declare global {
  interface Window { pokeBaixandoAoFundo?: boolean }
}
