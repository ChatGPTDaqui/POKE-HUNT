// A caixa de fala do Prof. Carvalho, no jeito do Game Boy: o texto e escrito
// letra a letra e so da para avancar depois que a frase TERMINA (regra do dono).
//
//  - Segurar (ou tocar) enquanto escreve acelera, nunca pula nem avanca.
//  - O toque que acelerou nao conta como avanco: precisa de um toque novo depois
//    que a setinha aparece.
//  - Quem pede menos movimento ve a frase inteira de uma vez.
//  - Leitor de tela recebe a frase completa numa regiao viva; as letras andando
//    sao `aria-hidden`.
//
// `data-keep-open`: um toque aqui nao pode fechar a Loja que o passo mandou
// abrir. Sem `role=dialog`, que travaria o andar do treinador.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useIdioma } from '@/features/auth/idioma'
import { TEXTOS_DA_DEMO, type Fala } from './textos'
import { tocar } from './somDaDemo'
import './demo.css'

const LETRAS_POR_SEGUNDO = 45
const ACELERADO = 4
/** Respiro depois da ultima letra, para um toque duplo nao pular a frase. */
const TRAVA_MS = 160
const PAUSA_MS: Record<string, number> = { '.': 170, '!': 170, '?': 170, ',': 70 }

const semMovimento = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function CaixaDeFala({ falas, aoTerminar, noAlto = false }: {
  falas: readonly Fala[]
  aoTerminar: () => void
  /** Presa ao alto da tela, quando o assunto da fala esta embaixo. */
  noAlto?: boolean
}) {
  const t = TEXTOS_DA_DEMO[useIdioma()]
  const [indice, setIndice] = useState(0)
  const [letras, setLetras] = useState(0)
  const [pronta, setPronta] = useState(false)
  const rapido = useRef(false)
  const fala = falas[Math.min(indice, falas.length - 1)]
  const texto = fala?.texto ?? ''

  // Um relogio por frase, com o tempo real: aba lenta nao deixa a fala lenta.
  useEffect(() => {
    rapido.current = false
    setPronta(false)
    if (semMovimento()) {
      setLetras(texto.length)
      const id = window.setTimeout(() => setPronta(true), 400)
      return () => window.clearTimeout(id)
    }
    setLetras(0)
    let n = 0
    let saldo = 0
    let espera = 0
    let antes = performance.now()
    let fim = 0
    const id = window.setInterval(() => {
      const agora = performance.now()
      const dt = Math.min(250, agora - antes)
      antes = agora
      if (n >= texto.length) {
        if (agora - fim >= TRAVA_MS) { window.clearInterval(id); setPronta(true) }
        return
      }
      const passo = dt * (rapido.current ? ACELERADO : 1)
      if (espera > 0) { espera -= passo; return }
      saldo += (passo * LETRAS_POR_SEGUNDO) / 1000
      while (saldo >= 1 && n < texto.length && espera <= 0) {
        saldo -= 1
        const letra = texto[n++]
        if (n < texto.length && texto[n] === ' ') espera = PAUSA_MS[letra] ?? 0
        if (n % 3 === 0 && letra !== ' ') tocar('letra')
      }
      if (n >= texto.length) fim = agora
      setLetras(n)
    }, 16)
    return () => window.clearInterval(id)
  }, [texto, indice])

  const avancar = useCallback(() => {
    if (!pronta) { rapido.current = true; return }
    tocar('avancar')
    if (indice + 1 < falas.length) { setPronta(false); setIndice(indice + 1) }
    else aoTerminar()
  }, [pronta, indice, falas.length, aoTerminar])

  // Teclado em qualquer lugar da tela, como no aparelho. `repeat` nao vale:
  // segurar a tecla nao pode atravessar as falas.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key.toLowerCase() !== 'z') return
      // Atalho do navegador, ou foco em outro controle (idioma, som, chat): e dele.
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const foco = e.target instanceof Element
        ? e.target.closest('a, button, input, textarea, select, [contenteditable]') : null
      if (foco && !foco.classList.contains('demo-fala-avancar')) return
      e.preventDefault()
      if (e.repeat) { rapido.current = true; return }
      avancar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [avancar])

  if (!fala) return null
  return (
    <div className="demo-fala-camada" data-alto={noAlto || undefined} data-keep-open data-sem-traducao onClick={avancar}>
      <div className="demo-fala" data-pronta={pronta || undefined}>
        <img className="demo-fala-rosto" src={`assets/demo/carvalho-${fala.rosto}.webp`} alt="" draggable={false} />
        <div className="demo-fala-corpo">
          <b className="demo-fala-nome">{t.professor}</b>
          <p className="demo-fala-texto" aria-hidden="true">
            {/* A frase inteira ocupa o espaco desde o comeco: sem isso a caixa
                cresceria no meio da leitura e a palavra pularia de linha. */}
            {texto.slice(0, letras)}<span className="demo-fala-resto">{texto.slice(letras)}</span>
          </p>
          <p className="sr-only" aria-live="polite" aria-atomic="true">{texto}</p>
          <button
            type="button"
            className="demo-fala-avancar"
            aria-disabled={!pronta}
            onClick={(e) => { e.stopPropagation(); avancar() }}
          >
            {pronta ? t.continuar : t.escrevendo}
            <i className="demo-fala-seta" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
