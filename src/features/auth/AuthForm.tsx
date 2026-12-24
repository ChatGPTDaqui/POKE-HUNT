// Formulario compartilhado por Login e Registro — mesmos campos e mesma
// validacao; o Registro so acrescenta o nome do treinador e a dica de senha, e
// muda qual funcao da authStore e chamada. Manter um componente evita as duas telas divergirem
// (mensagem de erro diferente pro mesmo caso, validacao aplicada num e nao no
// outro).
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { adiantarJogo } from '@/features/game/baixarJogo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CenaDeEntrada } from './CenaDeEntrada'
import { AvisoLegal } from './AvisoLegal'
import { CampoDeSenha } from './CampoDeSenha'
import { TEXTOS, erroNoIdioma, useIdioma } from './idioma'
import { MAX_NICK, MIN_NICK, MIN_SENHA, validaNick, validaSenha } from './validacao'

export interface AuthFormProps {
  titulo: string
  descricao: string
  rotuloAcao: string
  onSubmit: (email: string, senha: string, nomeTreinador?: string) => Promise<{ error: string | null }>
  rodape: { texto: string; linkTexto: string; para: string }
  // E o que faz deste formulario um CADASTRO: pede o nome do treinador e trata
  // a senha como nova (dica das regras e autocomplete de senha nova).
  pedirNomeTreinador?: boolean
  // So o Login mostra o link — recuperar senha de uma conta que ainda nao
  // existe (Registro) nao faz sentido.
  mostrarEsqueciSenha?: boolean
  aoConcluir?: () => void
}

export function AuthForm({
  titulo, descricao, rotuloAcao, onSubmit, rodape,
  pedirNomeTreinador = false, mostrarEsqueciSenha = false, aoConcluir,
}: AuthFormProps) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nick, setNick] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const idioma = useIdioma()
  const t = TEXTOS[idioma]

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErro(null)

    const problemaSenha = validaSenha(senha, t)
    if (problemaSenha) return setErro(problemaSenha)

    const nickLimpo = nick.trim()
    if (pedirNomeTreinador) {
      const problemaNick = validaNick(nickLimpo, t)
      if (problemaNick) return setErro(problemaNick)
    }

    // Desliga o botao ANTES da consulta do nome: ela tambem vai ao servidor, e um
    // segundo toque durante a espera mandava dois cadastros.
    setEnviando(true)
    if (pedirNomeTreinador) {
      // Checagem de disponibilidade ANTES de criar a conta. E consulta, nao
      // reserva: entre esta resposta e o cadastro alguem pode levar o nome. O
      // trigger `handle_new_user` cobre esse caso desambiguando com sufixo em
      // vez de derrubar o cadastro — perder a conta por causa de um nick seria
      // desproporcional. Aqui a checagem existe pra o caso comum (nome ja
      // usado ha meses) dar uma mensagem util em vez de um nome com sufixo
      // aparecendo do nada.
      const { data, error } = await supabase.rpc('nome_de_treinador_disponivel', { nome: nickLimpo })
      if (!error && data === false) {
        setEnviando(false)
        return setErro(t.erroNickEmUso(nickLimpo))
      }
    }

    const { error } = await onSubmit(email.trim(), senha, pedirNomeTreinador ? nickLimpo : undefined)
    setEnviando(false)
    if (error) return setErro(erroNoIdioma(error, idioma))
    aoConcluir?.()
  }

  return (
    <CenaDeEntrada>
      <form
        // O jogo baixa enquanto a pessoa digita, e nao depois do login.
        onFocus={adiantarJogo} onSubmit={handleSubmit} className="space-y-3">
        <Link to="/" className="entrada-voltar">
          {t.inicio}
        </Link>
        <div className="space-y-1">
          <h1>{titulo}</h1>
          <p className="text-sm text-muted-foreground">{descricao}</p>
        </div>

        {pedirNomeTreinador && (
          <div className="space-y-2">
            <Label htmlFor="nick">{t.nomeTreinador}</Label>
            <Input
              id="nick" name="nick" required autoComplete="nickname"
              maxLength={MAX_NICK} placeholder={t.nomeTreinadorExemplo}
              value={nick} onChange={(e) => setNick(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {t.dicaNick(MIN_NICK, MAX_NICK)}
            </p>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="email">{t.email}</Label>
          <Input
            id="email" type="email" required autoComplete="email"
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <CampoDeSenha rotulo={t.senha} valor={senha} aoMudar={setSenha} nova={pedirNomeTreinador}>
          {pedirNomeTreinador && (
            <p className="text-xs text-muted-foreground">{t.dicaSenha(MIN_SENHA)}</p>
          )}
          {mostrarEsqueciSenha && (
            <Link to="/esqueci-senha" className="inline-block text-xs text-muted-foreground underline underline-offset-4">
              {t.esqueciSenha}
            </Link>
          )}
        </CampoDeSenha>

        {erro && (
          <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {erro}
          </p>
        )}

        <Button type="submit" variant="brand" className="entrada-btn w-full" disabled={enviando}>
          {enviando ? t.aguarde : rotuloAcao}
        </Button>
        {pedirNomeTreinador && <AvisoLegal className="pt-1 text-center text-xs text-muted-foreground" />}

        <p className="text-center text-sm text-muted-foreground">
          {rodape.texto}{' '}
          <Link to={rodape.para} className="font-medium text-foreground underline underline-offset-4">
            {rodape.linkTexto}
          </Link>
        </p>
      </form>
    </CenaDeEntrada>
  )
}
