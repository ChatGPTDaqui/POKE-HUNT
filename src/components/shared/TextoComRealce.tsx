// Renderiza uma linha de log/toast pintando trechos dela numa cor propria: o
// nome de um POKE na cor da raridade dele (stores/toastStore.ts#ToastRealce) e
// os ganhos (ouro, EXP, diamantes) cada um na sua cor. Fica num componente
// compartilhado porque o chat e a pilha de toasts mostram a MESMA linha.
import type { CSSProperties, ReactNode } from 'react'
import { textoDaCor } from '@/data/rarity'
import { traduzirTexto } from '@/features/traducao/traducaoNaTela'
import type { ToastRealce } from '@/stores/toastStore'

const GANHO = /([+]?\d[\d.,]*\s*(?:de\s+)?(?:(ouro|gold|oro)|(EXP|XP)|(diamantes?|diamonds?))(?![\p{L}]))/giu

function cores(texto: string, chave: string): ReactNode[] {
  const partes: ReactNode[] = []
  let fim = 0
  for (const m of texto.matchAll(GANHO)) {
    const cor = m[2] ? 'var(--color-gold)' : m[3] ? 'var(--color-exp)' : 'var(--color-diamond)'
    partes.push(texto.slice(fim, m.index), <span key={`${chave}${m.index}`} style={{ color: cor, fontWeight: 600 }}>{m[0]}</span>)
    fim = m.index + m[0].length
  }
  partes.push(texto.slice(fim))
  return partes
}

export function TextoComRealce({ texto, realce }: { texto: string; realce?: ToastRealce }) {
  // Traduz a frase INTEIRA antes de cortar: depois de cortada, os pedacos nao
  // casam mais com o dicionario.
  const frase = traduzirTexto(texto)
  const nome = realce?.texto ? traduzirTexto(realce.texto) : ''
  const i = nome ? frase.indexOf(nome) : -1
  if (i === -1) return <>{cores(frase, 'a')}</>
  const estilo: CSSProperties = { ...textoDaCor(realce!.cor), fontWeight: 600 }
  return (
    <>
      {cores(frase.slice(0, i), 'a')}
      <span className="nome-com-cor"><span style={estilo}>{nome}</span></span>
      {cores(frase.slice(i + nome.length), 'b')}
    </>
  )
}
