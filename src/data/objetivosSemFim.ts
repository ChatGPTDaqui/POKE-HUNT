// Metas de longo prazo (25/12/2026): o que vem depois da Jornada do Treinador.
// Escadas de degraus em vez de um fim. So LE o save: nao paga nem trava nada.
import { BIOMAS } from './biomas'
import { ESTAGIOS_POR_BIOMA, GRAUS_DO_PROFUNDO } from './estagios'
import { ESPECIALIDADE_NIVEL_MAX, ESPECIALIDADE_TYPES, type EspecialidadeNiveis } from './especialidades'
import { TOTAL_DE_GRAUS_DO_DOMINIO, grausDaConta, type EstadoDosPremios } from './premiosDeProgresso'
import { maiorEstagioLimpo, type ProgressoPorBioma } from './progressoDeBioma'

export interface MetaSemFim {
  id: string
  titulo: string
  atual: number
  /** O degrau que falta; igual ao atual quando a escada acabou. */
  alvo: number
  tela: 'hunts' | 'especialidades' | 'bestiario'
}

const degrau = (atual: number, degraus: readonly number[]) => degraus.find((d) => atual < d) ?? degraus[degraus.length - 1]

export function metasSemFim(e: {
  progresso: ProgressoPorBioma
  especialidades: Partial<EspecialidadeNiveis>
  premios: EstadoDosPremios | null
  pesadeloAberto: boolean
}): MetaSemFim[] {
  const metas: MetaSemFim[] = []
  const por = (id: string, tela: MetaSemFim['tela'], atual: number, degraus: readonly number[], titulo: (n: number) => string) => {
    const alvo = degrau(atual, degraus)
    metas.push({ id, tela, atual: Math.min(atual, alvo), alvo, titulo: titulo(alvo) })
  }
  if (e.pesadeloAberto) {
    const graus = BIOMAS.reduce((s, b) => s + Math.max(0, maiorEstagioLimpo(e.progresso, b.chave, true) - ESTAGIOS_POR_BIOMA), 0)
    const total = BIOMAS.length * GRAUS_DO_PROFUNDO
    por('profundo', 'hunts', graus, [1, 5, 12, 24, 36, 48, total], (n) => `${n} graus do Pesadelo Profundo`)
  }
  if (e.premios) {
    const n = e.premios.niveis
    por('lv100', 'hunts', n['100'] ?? 0, [3, 6, 12], (a) => `${a} espécies no nível 100`)
    por('lv150', 'hunts', n['150'] ?? 0, [6], (a) => `${a} espécies no nível 150`)
    por('lv250', 'hunts', n['250'] ?? 0, [6], (a) => `${a} espécies no nível 250`)
    por('insignias', 'hunts', Object.values(e.premios.insignias).reduce((s, x) => s + x, 0), [6, 18, 36, 54, 72, 90], (a) => `${a} insígnias de ginásio`)
    por('dominio', 'bestiario', grausDaConta(e.premios.dominio),
      [10, 25, 0.1, 0.25, 0.5, 1].map((x) => (x <= 1 ? Math.ceil(TOTAL_DE_GRAUS_DO_DOMINIO * x) : x)), (a) => `${a} graus do Domínio de Espécie`)
  }
  const noMaximo = ESPECIALIDADE_TYPES.filter((t) => Math.max(e.especialidades[t]?.dano ?? 0, e.especialidades[t]?.defesa ?? 0) >= ESPECIALIDADE_NIVEL_MAX).length
  por('especialidades', 'especialidades', noMaximo, [3, 9, 18], (a) => `${a} tipos com Especialidade ${ESPECIALIDADE_NIVEL_MAX}`)
  return metas
}

export const metaCumprida = (m: MetaSemFim) => m.atual >= m.alvo

/** A meta aberta mais perto do degrau; empate fica com a primeira da lista. */
export function metaMaisPerto(metas: readonly MetaSemFim[]): MetaSemFim | null {
  return metas.filter((m) => !metaCumprida(m)).reduce<MetaSemFim | null>((melhor, m) =>
    (!melhor || m.atual / m.alvo > melhor.atual / melhor.alvo ? m : melhor), null)
}
