// Botão de sugestões e melhorias, sempre visível na tela principal, logo abaixo
// do time reserva. Grava a mensagem do jogador no Supabase.
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ChatCircleText, X } from '@phosphor-icons/react'
import { enviarSugestao, TAMANHO_MAXIMO_DA_SUGESTAO } from '@/data/remote/sugestoesRpc'
import { useToastStore } from '@/stores/toastStore'
import './sugestoes.css'

export function BotaoDeSugestoes() {
  const [aberta, setAberta] = useState(false)
  return (
    <div className="sugestao-discreta pointer-events-auto" data-keep-open>
      <button type="button" className="sugestao-discreta-botao" onClick={() => setAberta(true)}>
        <ChatCircleText weight="fill" aria-hidden /> Sugestões e melhorias
      </button>
      {aberta && <JanelaDeSugestao onFechar={() => setAberta(false)} />}
    </div>
  )
}

export function JanelaDeSugestao({ onFechar }: { onFechar: () => void }) {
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
    <div className="sugestao-fundo" data-keep-open onClick={onFechar}>
      <div className="sugestao" role="dialog" aria-modal="true" aria-labelledby="sugestao-titulo" onClick={(e) => e.stopPropagation()}>
        <div className="sugestao-cabeca">
          <h2 id="sugestao-titulo">Sugestões e melhorias</h2>
          <button type="button" aria-label="Fechar" onClick={onFechar} className="sugestao-x"><X weight="bold" /></button>
        </div>
        <p className="sugestao-dica">O que deixaria o jogo melhor? Toda mensagem é lida.</p>
        <textarea autoFocus value={texto} maxLength={TAMANHO_MAXIMO_DA_SUGESTAO} rows={5}
          aria-label="Sua sugestão" placeholder="Escreva aqui…"
          onChange={(e) => setTexto(e.target.value)} className="sugestao-campo" />
        <div className="sugestao-rodape">
          <span className="tabular-nums">{texto.length}/{TAMANHO_MAXIMO_DA_SUGESTAO}</span>
          {erro && <span role="alert" className="sugestao-erro">{erro}</span>}
          <button type="button" disabled={!valido || enviando} onClick={() => void enviar()} className="sugestao-enviar jogo-botão">
            {enviando ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
