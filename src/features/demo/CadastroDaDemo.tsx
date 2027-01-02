// O cadastro no fim da demo: tres campos, o que vai junto e o presente.
//
// A ordem importa: o progresso e guardado ANTES de criar a conta (chave propria,
// `poke-demo:pendente`), a conta nasce, a RPC grava, e so entao a pagina
// recarrega em /jogo. Se a rede cair no meio, o boot do jogo entrega o pendente
// (useProgressoRemoto). Recarregar, e nao navegar, e o que garante que nada do
// jogo local da demo sobrevive dentro da conta.
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Eye, EyeSlash, Gift } from '@phosphor-icons/react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { useGameStateStore } from '@/stores/gameStateStore'
import { TEXTOS, erroNoIdioma, useIdioma } from '@/features/auth/idioma'
import { AvisoLegal } from '@/features/auth/AvisoLegal'
import { MAX_NICK, validaNick, validaSenha } from '@/features/auth/validacao'
import { SPECIES } from '@/data/pokes'
import { gen5SpriteUrl } from '@/data/gen5Sprites'
import { itemIconUrl } from '@/data/sprites'
import { avatarUrl } from '@/data/avatares'
import { entregarDemoPendente, guardarDemo, montarPayloadDaDemo } from '@/data/remote/concluirDemo'
import { Painel } from './Paineis'
import { TEXTOS_DA_DEMO } from './textos'
import { encerrarDemo, useDemoStore } from './demoStore'
import { marcarPasso, marcarTrajeto } from './funil'
import { marcarBoasVindas } from './boasVindas'
import { tocar } from './somDaDemo'

export function CadastroDaDemo({ aoAdiar }: { aoAdiar: () => void }) {
  useEffect(() => { marcarTrajeto('cadastro-aberto') }, [])
  const idioma = useIdioma()
  const t = TEXTOS_DA_DEMO[idioma].cadastro
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [estado, setEstado] = useState<'livre' | 'criando' | 'salvando' | 'falhou'>('livre')
  const { inicial, avatar, skin } = useDemoStore()

  // Foto do momento em que a janela abriu: o jogo segue rodando atras.
  const payload = useMemo(() => {
    const s = useGameStateStore.getState()
    return montarPayloadDaDemo({
      team: s.team, bagPokes: s.bagPokes, pokedexKills: s.pokedexKills, trainer: s.trainer,
      avatar, skin, inicial: inicial ?? 'charmander',
    })
  }, [avatar, skin, inicial])

  function entrarNoJogo() {
    encerrarDemo()
    window.location.assign('/jogo')
  }

  async function salvar() {
    setEstado('salvando')
    const r = await entregarDemoPendente()
    if (r === 'falhou') { marcarTrajeto('cadastro-erro'); return setEstado('falhou') }
    if (r === 'ok') marcarBoasVindas()
    entrarNoJogo()
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (estado !== 'livre') return
    setErro(null)
    const nick = nome.trim()
    const problema = validaNick(nick, TEXTOS[idioma]) ?? validaSenha(senha, TEXTOS[idioma])
    if (problema) return setErro(problema)
    setEstado('criando')
    const { data, error } = await supabase.rpc('nome_de_treinador_disponivel', { nome: nick })
    if (!error && data === false) { setEstado('livre'); return setErro(TEXTOS[idioma].erroNickEmUso(nick)) }
    guardarDemo(payload)
    const r = await useAuthStore.getState().signUp(email.trim(), senha, nick)
    if (r.error) { marcarTrajeto('cadastro-erro'); setEstado('livre'); return setErro(erroNoIdioma(r.error, idioma)) }
    marcarPasso('conta-criada')
    tocar('captura')
    await salvar()
  }

  if (estado === 'falhou') {
    return (
      <Painel rotulo={t.titulo}>
        <h1>{t.titulo}</h1>
        <p role="alert" className="demo-erro">{t.falhou}</p>
        <button type="button" className="demo-botao" onClick={() => void salvar()}>{t.tentarDeNovo}</button>
        {/* O pendente continua guardado: o proprio jogo tenta entregar ao abrir. */}
        <button type="button" className="demo-link" onClick={entrarNoJogo}>{t.seguir}</button>
      </Painel>
    )
  }

  const ocupado = estado !== 'livre'
  return (
    <Painel rotulo={t.titulo} largo>
      <h1>{t.titulo}</h1>
      <p className="demo-sub">{t.subtitulo}</p>
      <div className="demo-cadastro">
        <div className="demo-levando">
          <h2>{t.levando}</h2>
          <ul>
            <li><img src={gen5SpriteUrl(payload.inicial)} alt="" /><b>{t.poke(SPECIES[payload.inicial].name, payload.nivel)}</b></li>
            {payload.capturas.length > 0 && (
              <li><img src={gen5SpriteUrl(payload.capturas[0])} alt="" /><b>{t.capturas(payload.capturas.length)}</b></li>
            )}
            <li><img src={avatarUrl(avatar) ?? ''} alt="" /><b>{t.treinador(payload.treinador.nivel)}</b></li>
          </ul>
          <p className="demo-presente">
            <Gift weight="fill" aria-hidden />
            <span><b>{t.presente}</b>{t.presenteItens}</span>
            <img src={itemIconUrl('poke_ball') ?? ''} alt="" />
          </p>
        </div>
        <form onSubmit={enviar}>
          <label>{t.nome}
            <input name="nick" autoComplete="nickname" required maxLength={MAX_NICK} value={nome} onChange={(e) => setNome(e.target.value)} />
            <small>{t.nomeDica}</small>
          </label>
          <label>{t.email}
            <input name="email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>{t.senha}
            <span className="demo-senha">
              <input
                name="senha" type={ver ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="none"
                spellCheck={false} required value={senha} onChange={(e) => setSenha(e.target.value)}
              />
              <button type="button" aria-label={ver ? t.ocultar : t.mostrar} onClick={() => setVer(!ver)}>
                {ver ? <EyeSlash weight="bold" aria-hidden /> : <Eye weight="bold" aria-hidden />}
              </button>
            </span>
            <small>{t.senhaDica}</small>
          </label>
          {erro && <p role="alert" className="demo-erro">{erro}</p>}
          <button type="submit" className="demo-botao" disabled={ocupado}>
            {estado === 'criando' ? t.enviando : estado === 'salvando' ? t.salvando : t.enviar}
          </button>
          <AvisoLegal className="demo-legal" />
          {!ocupado && (
            <div className="demo-cadastro-saidas">
              <button type="button" className="demo-link" onClick={() => { marcarTrajeto('cadastro-fechado'); aoAdiar() }}>{t.agoraNao}</button>
              {/* O progresso ja esta guardado: entrando numa conta ainda sem POKE, ele e entregue. */}
              <a className="demo-link" href="/login">{TEXTOS_DA_DEMO[idioma].jaTenhoConta}</a>
            </div>
          )}
        </form>
      </div>
    </Painel>
  )
}
