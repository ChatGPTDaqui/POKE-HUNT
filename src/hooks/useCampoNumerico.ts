// Campo numerico que deixa APAGAR tudo antes de digitar outro valor.
//
// Preso direto ao numero (`value={n}` + `Number(v) || 1`), apagar o campo
// devolvia o minimo na mesma tecla e "20" virava "120". Aqui o texto digitado
// fica em um rascunho enquanto o jogador edita; o numero so e repassado quando
// e valido, e ao sair do campo ele volta a mostrar o valor real.
import { useState, type ChangeEvent } from 'react'

export function useCampoNumerico({ valor, aoMudar, min = 0, max, aoEsvaziar }: {
  valor: number | undefined
  aoMudar: (n: number) => void
  min?: number
  max?: number
  /** Chamado quando o campo fica vazio. Sem ele, o ultimo valor e mantido. */
  aoEsvaziar?: () => void
}) {
  const [rascunho, setRascunho] = useState<string | null>(null)
  const limitar = (n: number) => Math.max(min, max != null ? Math.min(max, n) : n)
  return {
    value: rascunho ?? (valor ?? ''),
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const texto = e.target.value.replace(/\D/g, '')
      if (texto === '') { setRascunho(''); aoEsvaziar?.(); return }
      const n = Number(texto)
      // Acima do maximo ja corta; abaixo do minimo espera o resto dos digitos.
      if (max != null && n > max) { setRascunho(null); aoMudar(max); return }
      setRascunho(texto)
      if (n >= min) aoMudar(n)
    },
    onBlur: () => {
      if (rascunho != null && rascunho !== '') aoMudar(limitar(Number(rascunho)))
      setRascunho(null)
    },
  }
}
