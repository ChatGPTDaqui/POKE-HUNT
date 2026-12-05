// Landing publica. Nao carrega o jogo nem toca no Supabase alem de checar se
// ja existe sessao (feito pelo authStore no boot) — quem ja esta logado e
// mandado direto pro jogo pelo <Navigate> abaixo.
//
// A arte, os iniciais, a marca, o idioma e a música vêm da CenaDeEntrada; aqui
// ficam só as frases sobre o que se faz no jogo e os dois caminhos.
import { Link, Navigate } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { useAuthStore } from '@/stores/authStore'
import { CenaDeEntrada } from './CenaDeEntrada'
import { useTextos } from './idioma'

export function HomePage() {
  const session = useAuthStore((s) => s.session)
  const loading = useAuthStore((s) => s.loading)
  const t = useTextos()

  if (loading) return null
  if (session) return <Navigate to="/jogo" replace />

  return (
    <CenaDeEntrada largo marcaEhTitulo>
      <div className="w-full space-y-4 rounded-lg border bg-card p-5 text-center">
        <p className="text-muted-foreground">{t.slogan}</p>
        <ul className="grid gap-2 text-left sm:grid-cols-3">
          {t.destaques.map(([titulo, texto]) => (
            <li key={titulo} className="rounded-lg border bg-background/60 p-3">
              <div className="font-semibold">{titulo}</div>
              <div className="text-sm text-muted-foreground">{texto}</div>
            </li>
          ))}
        </ul>
        {/* `buttonVariants` em vez de <Button asChild>: este Button (base-ui)
            não expoe `asChild`, e um <button> não pode envolver um <a>. */}
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/registro" className={buttonVariants({ size: 'lg', variant: 'brand' })}>
            {t.criarConta}
          </Link>
          <Link to="/login" className={buttonVariants({ size: 'lg', variant: 'outline' })}>
            {t.entrar}
          </Link>
        </div>
        {/* Link para o site de apresentação (site/), na versão do idioma. */}
        <a
          href={t.comoJogarUrl}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {t.comoJogar}
        </a>
        {/* Aviso de jogo de fã: a página é indexada pelo buscador, então quem
            chega por lá precisa ver logo que não é um produto oficial. */}
        <p className="text-xs text-muted-foreground">{t.aviso}</p>
      </div>
    </CenaDeEntrada>
  )
}
