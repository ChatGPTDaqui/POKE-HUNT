// Tempos do perfil em texto curto: "4d 18h" de jogo, "há 3 meses" de conta.

/** Duração em segundos, no maior par de unidades que couber ("4d 18h", "52min"). */
export function duracaoCurta(segundos: number): string {
  if (segundos < 60) return `${Math.floor(segundos)}s`
  const minutos = Math.floor(segundos / 60)
  if (minutos < 60) return `${minutos}min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `${horas}h ${minutos % 60}min`
  return `${Math.floor(horas / 24)}d ${horas % 24}h`
}

const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

/** "hoje", "ontem", "há 5 dias", "há 3 meses", "há 1 ano". */
export function haQuanto(data: string | Date, agora: Date = new Date()): string {
  const dias = Math.floor((agora.getTime() - new Date(data).getTime()) / 86_400_000)
  if (dias < 1) return 'hoje'
  if (dias < 30) return relativo.format(-dias, 'day')
  if (dias < 365) return relativo.format(-Math.floor(dias / 30), 'month')
  return relativo.format(-Math.floor(dias / 365), 'year')
}
