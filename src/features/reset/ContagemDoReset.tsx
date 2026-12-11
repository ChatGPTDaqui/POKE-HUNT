// Contagem regressiva do reset do servidor (08/12/2026), sempre visível na tela
// principal, logo abaixo do time reserva. Traz o botão de sugestões e
// melhorias, que grava a mensagem do jogador no Supabase.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChatCircleText, X } from '@phosphor-icons/react'
import { RESET_DO_SERVIDOR_EM, tempoAteOReset } from '@/data/resetDoServidor'
import { enviarSugestao, TAMANHO_MAXIMO_DA_SUGESTAO } from '@/data/remote/sugestoesRpc'
import { useToastStore } from '@/stores/toastStore'
import { idiomaAtual } from '@/features/auth/idioma'
import './contagem-do-reset.css'

const LOCALE: Record<string, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-419' }

const dois = (n: number) => String(n).padStart(2, '0')

export function ContagemDoReset({ agoraInicial }: { agoraInicial?: number } = {}) {
  const [agora, setAgora] = useState(() => agoraInicial ?? Date.now())
  const [sugerindo, setSugerindo] = useState(false)
  useEffect(() => {
    if (agoraInicial != null) return
    const id = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [agoraInicial])

  const r = tempoAteOReset(agora)
  // Depois do reset (11/12/2026): so a caixa de sugestoes, discreta.
  if (!r) return (
    <div className="sugestao-discreta pointer-events-auto" data-keep-open>
      <button type="button" className="sugestao-discreta-botao" onClick={() => setSugerindo(true)}>
        <ChatCircleText weight="fill" aria-hidden /> Sugestões e melhorias
      </button>
      {sugerindo && <JanelaDeSugestao onFechar={() => setSugerindo(false)} />}
    </div>
  )
  const quando = new Date(RESET_DO_SERVIDOR_EM).toLocaleString(LOCALE[idiomaAtual()] ?? 'pt-BR', {
    weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo',
  })

  return (
    <section className="reset-banner pointer-events-auto" aria-label="Contagem para o reset do servidor" data-keep-open>
      <div className="reset-banner-topo">
        <span className="reset-banner-selo">Reset</span>
        <span className="reset-banner-quando">{quando}</span>
      </div>
      <div className="reset-banner-relogio" role="timer" aria-live="off">
        {r.dias > 0 && <><b>{r.dias}</b><small>d</small></>}
        <b>{dois(r.horas)}</b><small>h</small><b>{dois(r.minutos)}</b><small>m</small><b>{dois(r.segundos)}</b><small>s</small>
      </div>
      <p className="reset-banner-texto">Obrigado por jogar o teste! O progresso será zerado.</p>
      <button type="button" className="reset-banner-cta jogo-botão" onClick={() => setSugerindo(true)}>
        <ChatCircleText weight="fill" aria-hidden /> Sugestões e melhorias
      </button>
      {sugerindo && <JanelaDeSugestao onFechar={() => setSugerindo(false)} />}
    </section>
  )
}

function JanelaDeSugestao({ onFechar }: { onFechar: () => void }) {
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const valido = texto.trim().length >= 3

  const enviar = async () => {
    if (!valido || enviando) return
    setEnviando(true)
    setErro(null)
    try {
      await enviarSugestao(texto.trim())
      useToastStore.getState().pushToast('Sugestão enviada. Obrigado!', 'success', 'world')
      onFechar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar agora.')
    } finally {
      setEnviando(false)
    }
  }

  return createPortal(
    <div className="reset-sugestao-fundo" data-keep-open onClick={onFechar}>
      <div className="reset-sugestao" role="dialog" aria-modal="true" aria-labelledby="reset-sugestao-titulo" onClick={(e) => e.stopPropagation()}>
        <div className="reset-sugestao-cabeca">
          <h2 id="reset-sugestao-titulo">Sugestões e melhorias</h2>
          <button type="button" aria-label="Fechar" onClick={onFechar} className="reset-sugestao-x"><X weight="bold" /></button>
        </div>
        <p className="reset-sugestao-dica">O que deixaria o jogo melhor? Toda mensagem é lida.</p>
        <textarea autoFocus value={texto} maxLength={TAMANHO_MAXIMO_DA_SUGESTAO} rows={5}
          aria-label="Sua sugestão" placeholder="Escreva aqui…"
          onChange={(e) => setTexto(e.target.value)} className="reset-sugestao-campo" />
        <div className="reset-sugestao-rodape">
          <span className="tabular-nums">{texto.length}/{TAMANHO_MAXIMO_DA_SUGESTAO}</span>
          {erro && <span role="alert" className="reset-sugestao-erro">{erro}</span>}
          <button type="button" disabled={!valido || enviando} onClick={() => void enviar()} className="reset-banner-cta jogo-botão">
            {enviando ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
