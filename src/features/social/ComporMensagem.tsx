// Formulario de COMECAR UMA CONVERSA (PH-81).
//
// Era o formulario de escrever/responder carta. Perdeu as duas coisas: o campo
// ASSUNTO (conversa nao tem) e o modo RESPOSTA (responder agora e so mandar
// outra mensagem dentro do fio, em Conversa.tsx). Sobrou o unico caso que ainda
// precisa de formulario proprio: abrir conversa com quem ainda nao tem fio,
// apontando o destinatario pelo nick — e ja mandando anexo junto, se quiser.
import { useMemo, useState } from 'react'
import { Gift, PaperPlaneRight, PencilSimple, Plus, X } from '@phosphor-icons/react'
import { GameButton, GameInput, GameSelect } from '@/components/game/controls'
import { useGameStateStore } from '@/stores/gameStateStore'
import { getItem } from '@/data/items'
import { itemIconUrl } from '@/data/sprites'
import type { AnexoItemSocial } from '@/data/remote/servidor'

export const MAX_CORPO = 1000
/** Espelha o limite da RPC `enviar_mensagem`. */
export const MAX_ANEXOS = 5

interface Props {
  /** Nick pre-preenchido (clicou em "Conversar" a partir de um amigo). */
  nickInicial?: string
  enviando: boolean
  onCancelar: () => void
  onEnviar: (dados: { nick: string; corpo: string; anexos: AnexoItemSocial[] }) => void
}

export function ComporMensagem({ nickInicial, enviando, onCancelar, onEnviar }: Props) {
  const [nick, setNick] = useState(nickInicial ?? '')
  const [corpo, setCorpo] = useState('')
  const [anexos, setAnexos] = useState<AnexoItemSocial[]>([])
  const [itemEscolhido, setItemEscolhido] = useState('')
  const [qtd, setQtd] = useState(1)

  const items = useGameStateStore((s) => s.items)
  const lockedItems = useGameStateStore((s) => s.lockedItems)

  // Item travado nao entra na lista: a RPC recusa de qualquer jeito, e oferecer
  // uma opcao que sempre da erro e pior que nao oferecer. A trava continua
  // revalidada no servidor — isto aqui e conveniencia, nao a regra.
  const disponiveis = useMemo(
    () => Object.entries(items)
      .filter(([id, qty]) => qty > 0 && !lockedItems[id] && !anexos.some((a) => a.itemId === id))
      .map(([id, qty]) => ({ id, qty, nome: getItem(id)?.name ?? id }))
      .sort((a, b) => a.nome.localeCompare(b.nome)),
    [items, lockedItems, anexos],
  )

  const maxQtd = itemEscolhido ? (items[itemEscolhido] ?? 0) : 0
  const podeEnviar = corpo.trim().length > 0 && nick.trim().length > 0

  function adicionarAnexo() {
    if (!itemEscolhido || qtd < 1) return
    const limite = Math.min(qtd, items[itemEscolhido] ?? 0)
    if (limite < 1) return
    setAnexos((a) => [...a, { itemId: itemEscolhido, quantity: limite }])
    setItemEscolhido('')
    setQtd(1)
  }

  return (
    <div className="sc-nova">
      <div className="sc-cabeca">
        <span className="sc-titulo"><PencilSimple aria-hidden /> Nova conversa</span>
        <button type="button" className="sc-btn" onClick={onCancelar} aria-label="Fechar">
          <X />
        </button>
      </div>

      <label>
        Para
        <GameInput
          value={nick}
          placeholder="Nome do treinador"
          maxLength={40}
          onChange={(e) => setNick(e.target.value)}
        />
      </label>

      <label>
        Mensagem
        <textarea
          value={corpo}
          maxLength={MAX_CORPO}
          rows={3}
          placeholder="Escreva aqui"
          onChange={(e) => setCorpo(e.target.value)}
        />
        {corpo.length > MAX_CORPO * 0.8 && (
          <span className="sc-limite" data-cheio={corpo.length >= MAX_CORPO || undefined}>
            {corpo.length}/{MAX_CORPO}
          </span>
        )}
      </label>

      <div className="flex flex-col gap-[.35em]">
        <span className="sc-titulo"><Gift aria-hidden /> Presente (opcional) · {anexos.length}/{MAX_ANEXOS}</span>

        {anexos.length > 0 && (
          <div className="sc-anexos">
            {anexos.map((a) => (
              <span key={a.itemId} className="sc-anexo">
                <img src={itemIconUrl(a.itemId) ?? undefined} alt="" aria-hidden />
                {getItem(a.itemId)?.name ?? a.itemId} x{a.quantity}
                <button
                  type="button"
                  aria-label={`Remover ${getItem(a.itemId)?.name ?? a.itemId}`}
                  onClick={() => setAnexos((prev) => prev.filter((x) => x.itemId !== a.itemId))}
                >
                  <X />
                </button>
              </span>
            ))}
          </div>
        )}

        {anexos.length < MAX_ANEXOS && (
          <div className="sc-nova-anexar">
            <GameSelect
              className="min-w-[10em] flex-1"
              value={itemEscolhido}
              aria-label="Item para anexar"
              onChange={(e) => { setItemEscolhido(e.target.value); setQtd(1) }}
            >
              <option value="">Escolher item...</option>
              {disponiveis.map((i) => (
                <option key={i.id} value={i.id}>{i.nome} ({i.qty})</option>
              ))}
            </GameSelect>
            <GameInput
              type="number"
              aria-label="Quantidade"
              className="w-[5em]"
              min={1}
              max={maxQtd || 1}
              value={qtd}
              disabled={!itemEscolhido}
              onChange={(e) => setQtd(Math.max(1, Math.min(maxQtd, Number(e.target.value) || 1)))}
            />
            <GameButton variant="secondary" disabled={!itemEscolhido} onClick={adicionarAnexo}>
              <Plus /> Anexar
            </GameButton>
          </div>
        )}

        {disponiveis.length === 0 && anexos.length === 0 && (
          <p className="text-[.75em] text-menu-muted">
            Nenhum item disponível. Itens travados não podem ser anexados.
          </p>
        )}
      </div>

      <div className="sc-nova-pe">
        <GameButton variant="ghost" onClick={onCancelar}>Cancelar</GameButton>
        <GameButton
          variant="primary"
          carregando={enviando}
          disabled={!podeEnviar}
          onClick={() => onEnviar({ nick: nick.trim(), corpo: corpo.trim(), anexos })}
        >
          <PaperPlaneRight /> Enviar
        </GameButton>
      </div>
    </div>
  )
}
