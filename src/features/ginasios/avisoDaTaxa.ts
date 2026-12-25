import { DESAFIOS_POR_DIA, REPASSE_DO_LIDER } from '@/data/ginasios'

const fmt = new Intl.NumberFormat('pt-BR')

/** Texto da confirmacao do desafio. O repasse so existe quando o lider e outro jogador. */
export function avisoDaTaxa(taxa: number, liderHumano: boolean, porDia = DESAFIOS_POR_DIA): string {
  const repasse = liderHumano ? ` Se você perder, ${Math.round(REPASSE_DO_LIDER * 100)}% vão para o líder.` : ''
  return `Taxa de ${fmt.format(taxa)} de ouro, que não volta.${repasse} Conta 1 dos ${porDia} desafios de hoje.`
}
