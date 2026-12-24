// Campo de senha com botão de mostrar/ocultar. No cadastro ele substitui o
// segundo campo de confirmação: ver o que digitou resolve o erro de digitação
// com um campo a menos para preencher.
import { useState, type ReactNode } from 'react'
import { Eye, EyeSlash } from '@phosphor-icons/react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useTextos } from './idioma'

export function CampoDeSenha({ id = 'senha', rotulo, valor, aoMudar, nova = false, children }: {
  id?: string
  rotulo: string
  valor: string
  aoMudar: (senha: string) => void
  /** Senha sendo criada: o gerenciador do navegador oferece uma nova em vez de preencher a salva. */
  nova?: boolean
  /** Dica ou link embaixo do campo. */
  children?: ReactNode
}) {
  const [visivel, setVisivel] = useState(false)
  const t = useTextos()

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <div className="entrada-senha">
        <Input
          id={id} type={visivel ? 'text' : 'password'} required
          autoComplete={nova ? 'new-password' : 'current-password'}
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
          value={valor} onChange={(e) => aoMudar(e.target.value)}
        />
        <button
          type="button" className="entrada-ver-senha"
          aria-label={visivel ? t.ocultarSenha : t.mostrarSenha}
          onClick={() => setVisivel((v) => !v)}
        >
          {visivel ? <EyeSlash weight="bold" aria-hidden /> : <Eye weight="bold" aria-hidden />}
        </button>
      </div>
      {children}
    </div>
  )
}
