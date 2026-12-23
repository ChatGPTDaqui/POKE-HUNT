// Selo "Novo" do item recem-liberado: avisa uma vez quando aparece na tela.
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

export function SeloDeNovo({ aoVer, className }: { aoVer: () => void; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const avisar = useRef(aoVer)
  avisar.current = aoVer
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { avisar.current(); return }
    const olho = new IntersectionObserver((entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return
      olho.disconnect()
      avisar.current()
    }, { threshold: 0.9 })
    olho.observe(el)
    return () => olho.disconnect()
  }, [])
  return <span ref={ref} className={cn('shrink-0 rounded-full bg-bad px-[.5em] py-[.05em] text-[.68em] font-bold leading-[1.5] text-white', className)}>Novo</span>
}
