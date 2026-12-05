// Bancada das telas de entrada (início, login, registro, senha) sem Supabase.
// ?tela=login|registro|esqueci|nova abre direto numa delas; #escuro troca o tema;
// ?movimento liga as animações mesmo com "reduzir movimento" no sistema.
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import '@/index.css'
import { useAuthStore } from '@/stores/authStore'
import { HomePage } from '@/features/auth/HomePage'
import { LoginPage } from '@/features/auth/LoginPage'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'

const fetchLocal = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (url.origin !== location.origin) return Promise.reject(new Error('Bancada isolada: rede externa bloqueada.'))
  return fetchLocal(input, init)
}
const erro = async () => ({ error: 'Email ou senha incorretos.' })
useAuthStore.setState({ session: null, loading: false, signIn: erro, signUp: erro, enviarRecuperacaoDeSenha: async () => ({ error: null }), atualizarSenha: async () => ({ error: null }) })
// ?movimento força a cena animada mesmo com "reduzir movimento" no sistema.
if (new URLSearchParams(location.search).has('movimento')) {
  const original = window.matchMedia.bind(window)
  window.matchMedia = (q: string) => (q.includes('prefers-reduced-motion') ? { ...original(q), matches: false } : original(q))
}
if (location.hash === '#escuro') document.documentElement.dataset.uiTheme = 'dark'

const ROTA: Record<string, string> = { login: '/login', registro: '/registro', esqueci: '/esqueci-senha', nova: '/nova-senha' }
const inicio = ROTA[new URLSearchParams(location.search).get('tela') ?? ''] ?? '/'
createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={[inicio]}>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/registro" element={<RegisterPage />} />
      <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
      <Route path="/nova-senha" element={<ResetPasswordPage />} />
      <Route path="/jogo" element={<p>jogo</p>} />
    </Routes>
  </MemoryRouter>,
)
