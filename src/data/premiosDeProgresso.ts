// Premios de progresso (25/12/2026): Dominio de Especie, premio por bioma,
// graus do Pesadelo Profundo e conjuntos de insignias. Tudo e pago UMA vez, por
// coleta manual, pela RPC `coletar_premio_de_progresso`, que confere o feito no
// save. Os numeros se repetem no SQL; `premiosDeProgresso.test.ts` le a
// migration e tranca os dois lados.
//
// Regras do dono: nada de bonus de combate, ouro, ficha ou runa; ovo de premio
// nasce VINCULADO (nao vende nem troca), senao conta nova vira fabrica de ovo.
import { BIOMAS } from './biomas'
import { ESTAGIOS_POR_BIOMA, GRAUS_DO_PROFUNDO } from './estagios'
import { FAIXAS_DE_GINASIO } from './ginasios'
import { FAMILIAS, TOTAL_DE_FAMILIAS } from './familias'
import { maiorEstagioLimpo, type ProgressoPorBioma } from './progressoDeBioma'
import { SPECIES } from './pokes'
import { stoneName } from './stones'
import type { DegrauDoSeguravel } from './itensSeguraveis'

/** Vitorias com a familia em campo para cada grau. O ultimo e ~34 h de caca. */
export const GRAUS_DO_DOMINIO = [500, 2_500, 6_000, 12_000] as const
export const TOTAL_DE_GRAUS_DO_DOMINIO = TOTAL_DE_FAMILIAS * GRAUS_DO_DOMINIO.length
/** O inimigo conta quando tem pelo menos metade do nivel do POKE em campo. */
export const contaParaODominio = (nivelDoPoke: number, nivelDoInimigo: number) => nivelDoInimigo * 2 >= nivelDoPoke

export const ULTRA_BALLS_DO_DOMINIO = 10
export const PEDRAS_DO_PREMIO = 5
export const INSIGNIAS_DA_LIGA = 18
export const INSIGNIAS_DA_METADE = 9

/** Epico fica de fora da escolha: cai 1 em 80 mil vitorias, e 12 por conta acabariam com ele. */
export const DEGRAUS_DA_ESCOLHA: readonly DegrauDoSeguravel[] = ['comum', 'incomum', 'raro']

export const grauDoDominio = (vitorias: number) => GRAUS_DO_DOMINIO.filter((g) => vitorias >= g).length

/** O que `premios_de_progresso()` devolve. */
export interface EstadoDosPremios {
  coletados: readonly string[]
  /** forma base -> vitorias com a familia em campo. */
  dominio: Readonly<Record<string, number>>
  /** faixa da liga ("100") -> insignias. */
  insignias: Readonly<Record<string, number>>
  /** nivel ("100", "150", "250") -> especies diferentes nesse nivel ou acima. */
  niveis: Readonly<Record<string, number>>
}

export interface PremioDeProgresso {
  chave: string
  titulo: string
  premio: string
  grupo: 'bioma' | 'pesadelo' | 'profundo' | 'insignias' | 'dominio'
  /** O jogador escolhe um item seguravel. */
  escolha?: boolean
}

/** Premios ja conquistados e ainda nao coletados. */
export function premiosAColetar(progresso: ProgressoPorBioma, e: EstadoDosPremios): PremioDeProgresso[] {
  const feitos = new Set(e.coletados)
  const lista: PremioDeProgresso[] = []
  const por = (p: PremioDeProgresso) => { if (!feitos.has(p.chave)) lista.push(p) }
  for (const b of BIOMAS) {
    if (maiorEstagioLimpo(progresso, b.chave) >= ESTAGIOS_POR_BIOMA) {
      por({ chave: `bioma:${b.chave}`, grupo: 'bioma', titulo: `${b.nome}: estágio ${ESTAGIOS_POR_BIOMA} vencido`,
        premio: `1 ovo Raro do bioma e ${PEDRAS_DO_PREMIO}x ${stoneName(b.tipo)}` })
    }
    const pesadelo = maiorEstagioLimpo(progresso, b.chave, true)
    if (pesadelo >= ESTAGIOS_POR_BIOMA) {
      por({ chave: `pesadelo:${b.chave}`, grupo: 'pesadelo', titulo: `${b.nome}: Pesadelo vencido`,
        premio: '1 ovo Ultra do bioma e 1 item segurável à sua escolha (até Raro)', escolha: true })
    }
    for (let g = 1; g <= GRAUS_DO_PROFUNDO; g++) {
      if (pesadelo >= ESTAGIOS_POR_BIOMA + g) {
        por({ chave: `profundo:${b.chave}:${g}`, grupo: 'profundo', titulo: `${b.nome}: Pesadelo Profundo, grau ${g}`,
          premio: '1 ovo Ultra do bioma' })
      }
    }
  }
  for (const f of FAIXAS_DE_GINASIO) {
    if ((e.insignias[f.nivel] ?? 0) >= INSIGNIAS_DA_METADE) {
      por({ chave: `insignias:${f.nivel}`, grupo: 'insignias', titulo: `${f.liga}: ${INSIGNIAS_DA_METADE} insígnias`, premio: '1 ovo Raro' })
    }
  }
  for (const [base, vitorias] of Object.entries(e.dominio)) {
    if (!FAMILIAS[base]) continue
    const nome = SPECIES[base].name
    const premios = [
      `${ULTRA_BALLS_DO_DOMINIO}x Ultra Ball`,
      `${PEDRAS_DO_PREMIO}x ${stoneName(SPECIES[base].type)}`,
      `1 ovo Raro de ${nome}`,
    ]
    premios.forEach((premio, i) => {
      if (vitorias >= GRAUS_DO_DOMINIO[i]) por({ chave: `dominio:${base}:${i + 1}`, grupo: 'dominio', titulo: `Domínio de ${nome}: grau ${i + 1}`, premio })
    })
  }
  return lista
}

/** Graus somados da conta toda (a barra do Dominio). */
export function grausDaConta(dominio: EstadoDosPremios['dominio']): number {
  return Object.entries(dominio).reduce((s, [b, v]) => s + (FAMILIAS[b] ? grauDoDominio(v) : 0), 0)
}

/** As familias mais perto do proximo grau, da mais adiantada para a menos. */
export function familiasMaisPerto(dominio: EstadoDosPremios['dominio'], quantas = 3) {
  return Object.entries(dominio).flatMap(([base, vitorias]) => {
    const alvo = GRAUS_DO_DOMINIO[grauDoDominio(vitorias)]
    return FAMILIAS[base] && alvo && vitorias > 0 ? [{ base, vitorias, alvo, grau: grauDoDominio(vitorias) + 1 }] : []
  }).sort((a, b) => b.vitorias / b.alvo - a.vitorias / a.alvo).slice(0, quantas)
}
