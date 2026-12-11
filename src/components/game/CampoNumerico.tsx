// GameInput numerico que deixa apagar tudo e redigitar (ver useCampoNumerico).
import type { InputHTMLAttributes } from 'react'
import { useCampoNumerico } from '@/hooks/useCampoNumerico'
import { GameInput } from './controls'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur' | 'min' | 'max' | 'type'>
  & Parameters<typeof useCampoNumerico>[0]

export function CampoNumerico({ valor, aoMudar, min = 0, max, aoEsvaziar, ...props }: Props) {
  const campo = useCampoNumerico({ valor, aoMudar, min, max, aoEsvaziar })
  return <GameInput {...props} {...campo} type="number" inputMode="numeric" min={min} max={max} />
}
