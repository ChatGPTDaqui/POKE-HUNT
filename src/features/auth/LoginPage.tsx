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
      rodape={{ texto: t.loginRodape, linkTexto: t.criarConta, para: '/registro' }}
    />
  )
}
