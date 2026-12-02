// Emblema da divisão: escudo no metal da liga com uma Poké Ball ao centro e
// as marcas da subdivisão (I a III) embaixo; o Mestre leva coroa.
import { useId } from 'react'
import { ligaDa, nivelDa, nomeDaDivisao } from './divisoes'

interface Props {
  divisao: string
  /** Lado, em `em`. */
  tamanho?: number
  className?: string
  /** Decorativo quando o nome da divisão já está escrito ao lado. */
  decorativo?: boolean
}

export function EmblemaDaDivisao({ divisao, tamanho = 3, className = '', decorativo = false }: Props) {
  // O id do React traz ":"/"«", que não valem dentro de url(#...).
  const gid = `emblema-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const liga = ligaDa(divisao)
  const nivel = nivelDa(divisao)
  const marcas = Array.from({ length: nivel }, (_, i) => 41 - (nivel - 1) * 5.5 + i * 11)
  return (
    <svg
      viewBox="0 0 82 82"
      width={`${tamanho}em`}
      height={`${tamanho}em`}
      className={`shrink-0 ${className}`}
      role={decorativo ? undefined : 'img'}
      aria-hidden={decorativo ? true : undefined}
      aria-label={decorativo ? undefined : nomeDaDivisao(divisao)}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={liga.brilho} />
          <stop offset="1" stopColor={liga.cor} />
        </linearGradient>
      </defs>
      <path d="M41 4l30 11v22c0 20-13 33-30 41C24 70 11 57 11 37V15z" fill={`url(#${gid})`} stroke="#1b120c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M41 12l22 8v17c0 15-9 25-22 31-13-6-22-16-22-31V20z" fill="rgba(0,0,0,.22)" />
      <circle cx="41" cy="37" r="12" fill="#f6efe8" stroke="#1b120c" strokeWidth="3" />
      <path d="M29 37h24" stroke="#1b120c" strokeWidth="3" />
      <circle cx="41" cy="37" r="4" fill="#f6efe8" stroke="#1b120c" strokeWidth="2.5" />
      {liga.id === 'mestre'
        ? <path d="M29 22l4-9 8 6 8-6 4 9z" fill={liga.brilho} stroke="#1b120c" strokeWidth="2" strokeLinejoin="round" />
        : marcas.map((x) => <circle key={x} cx={x} cy="63" r="3.8" fill={liga.brilho} stroke="#1b120c" strokeWidth="1.4" />)}
    </svg>
  )
}
