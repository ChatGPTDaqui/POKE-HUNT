// "Ao criar a conta, você concorda com os Termos e a Política". Vai junto do
// botão nos dois cadastros (página de registro e fim da demo). Os links abrem em
// outra aba para não perder o que a pessoa já digitou.
import { useTextos } from './idioma'

export function AvisoLegal({ className }: { className?: string }) {
  const t = useTextos().legal
  return (
    <p className={className}>
      {t.antes}{' '}
      <a className="underline underline-offset-4" href={t.termosUrl} target="_blank" rel="noopener">{t.termos}</a>
      {' '}{t.meio}{' '}
      <a className="underline underline-offset-4" href={t.privacidadeUrl} target="_blank" rel="noopener">{t.privacidade}</a>.
    </p>
  )
}
