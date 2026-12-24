import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { AuthForm } from './AuthForm'
import { useTextos } from './idioma'

export function LoginPage() {
  const signIn = useAuthStore((s) => s.signIn)
  const navigate = useNavigate()
  const t = useTextos()

  return (
    <AuthForm
      titulo={t.entrar}
      descricao={t.loginDescricao}
      rotuloAcao={t.entrar}
      onSubmit={signIn}
      mostrarEsqueciSenha
      aoConcluir={() => navigate('/jogo', { replace: true })}
      // Quem não tem conta joga primeiro: a demo termina no cadastro.
      rodape={{ texto: t.loginRodape, linkTexto: t.jogarAgora, para: '/demo' }}
    />
  )
}
