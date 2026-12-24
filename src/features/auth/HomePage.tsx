// Landing publica. Nao carrega o jogo nem toca no Supabase alem de checar se
// ja existe sessao (feito pelo authStore no boot) — quem ja esta logado e
// mandado direto pro jogo pelo <Navigate> abaixo.
//
// O quadro repete o topo do site (chamada, título, texto, botões e fatos), na
// mesma moldura; a CenaDeEntrada põe fundo, idioma e música.
import { Link, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { CenaDeEntrada, POKEBOLA } from './CenaDeEntrada'
import { useTextos } from './idioma'

export function HomePage() {
  const session = useAuthStore((s) => s.session)
  const loading = useAuthStore((s) => s.loading)
  const t = useTextos()

  if (loading) return null
  if (session) return <Navigate to="/jogo" replace />

  return (
    <CenaDeEntrada largo>
      <div className="entrada-inicio">
        <p className="entrada-chamada">{t.chamada}</p>
        <h1 className="entrada-titulo">Poke Inspiration</h1>
        <p className="entrada-texto">{t.slogan}</p>
        <div className="entrada-botoes">
          <Link to="/demo" className="entrada-btn">
            <img src={POKEBOLA} alt="" className="entrada-bola" />
            {t.jogarAgora}
          </Link>
          <Link to="/login" className="entrada-btn" data-alt>
            {t.entrar}
          </Link>
        </div>
        {/* A demo já termina no cadastro; este link é para quem quer a conta antes. */}
        <p className="entrada-conta">
          {t.contaAntes} <Link to="/registro">{t.criarConta}</Link>
        </p>
        <ul className="entrada-fatos">{t.fatos.map((f) => <li key={f}>{f}</li>)}</ul>
        <ul className="entrada-destaques">
          {t.destaques.map(([titulo, texto]) => (
            <li key={titulo}>
              <b>{titulo}</b>
              <span>{texto}</span>
            </li>
          ))}
        </ul>
        <p className="entrada-rodape">
          {/* Link para o site de apresentação (site/), na versão do idioma. */}
          <a href={t.comoJogarUrl}>{t.comoJogar}</a>
        </p>
        {/* Aviso de jogo de fã: a página é indexada pelo buscador, então quem
            chega por lá precisa ver logo que não é um produto oficial. */}
        <p className="entrada-aviso">{t.aviso}</p>
      </div>
    </CenaDeEntrada>
  )
}
