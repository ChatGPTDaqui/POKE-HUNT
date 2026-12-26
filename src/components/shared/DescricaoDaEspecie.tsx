// A descrição da espécie, igual em toda ficha de POKE. O texto já vem no idioma do
// jogador, então fica fora do tradutor da tela (`translate="no"`).
import { useEffect, useState } from 'react'
import { carregarDescricoes, descricoesProntas } from '@/data/descricoesDaPokedex'
import { IDIOMAS, useIdioma } from '@/features/auth/idioma'
import { cn } from '@/lib/utils'

export function DescricaoDaEspecie({ speciesId, className }: { speciesId: string; className?: string }) {
  const idioma = useIdioma()
  const [, avisar] = useState(0)
  const descricoes = descricoesProntas(idioma)
  useEffect(() => {
    if (descricoesProntas(idioma)) return
    let vivo = true
    // Sem rede a ficha continua inteira, só sem este texto; a próxima ficha tenta de novo.
    carregarDescricoes(idioma).then(() => { if (vivo) avisar((n) => n + 1) }, () => {})
    return () => { vivo = false }
  }, [idioma, speciesId])

  // Duas linhas reservadas enquanto o arquivo chega, para a ficha não pular.
  if (!descricoes) return <p aria-hidden className={cn('min-h-[2.6em] text-[length:max(.85em,12px)] leading-snug', className)} />
  const texto = descricoes[speciesId]
  if (!texto) return null
  return (
    <p data-descricao-da-especie translate="no" lang={IDIOMAS.find((i) => i.id === idioma)?.lang}
      className={cn('text-[length:max(.85em,12px)] leading-snug text-menu-ink', className)}>
      {texto}
    </p>
  )
}
