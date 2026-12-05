// Uma linha da lista de AVISOS do Social (PH-74, reduzido em PH-81).
//
// Era a linha de qualquer mensagem da caixa. Desde que conversa virou fio
// proprio (Conversa.tsx), este componente so ve o que NAO e conversa: aviso de
// sistema e pedido de amizade. Por isso perdeu o modo `enviada` (aviso nunca
// sai de mim) e o botao Responder (aviso de sistema nao tem remetente pra
// responder, e pedido de amizade se responde com Aceitar/Recusar).
//
// Componente de topo, NAO uma funcao declarada dentro de SocialMenu: componente
// definido no corpo de outro e recriado a cada render, o que remonta a subarvore
// inteira e joga fora foco e estado interno. Mesmo motivo de PH-31.
import type { CSSProperties } from 'react'
import { Bell, Check, Gift, Trash, UserPlus, X } from '@phosphor-icons/react'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import { GameButton } from '@/components/game/controls'
import { getItem } from '@/data/items'
import { SPECIES } from '@/data/pokes'
import { faceIconUrl, itemIconUrl } from '@/data/sprites'
import type { MensagemSocial } from '@/data/remote/servidor'

const ROTULO_TIPO: Record<MensagemSocial['tipo'], string> = {
  texto: 'Mensagem',
  pedido_amizade: 'Pedido de amizade',
  sistema: 'Aviso',
}

interface Props {
  m: MensagemSocial
  respondendo: boolean
  coletando: boolean
  excluindo: boolean
  onMarcarLida: (id: string) => void
  onResponderPedido: (id: string, aceitar: boolean) => void
  onColetar: (id: string) => void
  onExcluir: (id: string) => void
}

export function LinhaDeMensagem({
  m, respondendo, coletando, excluindo,
  onMarcarLida, onResponderPedido, onColetar, onExcluir,
}: Props) {
  const pendente = m.estado === 'pendente'
  const ehPedido = m.tipo === 'pedido_amizade'
  const anexos = m.anexo_itens ?? []
  // PH-164: o anexo pode ser um POKE em vez de (ou alem de) itens. Tudo que
  // olhava so `anexo_itens` passava batido por uma carta so-com-POKE — o botao
  // Coletar simplesmente nao aparecia, e o presente ficava invisivel.
  const pokeAnexado = m.anexo_poke ?? null
  const temAnexo = anexos.length > 0 || pokeAnexado !== null
  const coletado = Boolean(m.anexo_coletado_em)
  // O item ja saiu do inventario de quem mandou. Excluir com anexo pendente
  // destruiria o item sem ninguem ficar com ele — a RPC recusa, e o botao
  // desabilitado explica antes do erro. Vale igual pro POKE anexado (PH-164),
  // e ali e pior: a concessao e UNICA, entao o presente apagado nao volta.
  const anexoPreso = temAnexo && !coletado
  const pedidoEmAberto = ehPedido && pendente

  // Cor e ícone dizem o tipo antes do texto: pedido de amizade (verde),
  // presente a coletar (ouro) e aviso do jogo (cor do menu).
  const cor = ehPedido ? 'var(--color-ok)' : temAnexo ? 'var(--color-gold)' : undefined
  const icone = ehPedido ? <UserPlus weight="fill" /> : temAnexo ? <Gift weight="fill" /> : <Bell weight="fill" />
  const clicavel = pendente && !ehPedido && !temAnexo

  return (
    <article
      className="sc-aviso"
      data-novo={pendente || undefined}
      data-clicavel={clicavel || undefined}
      style={cor ? ({ '--sc-cor': cor } as CSSProperties) : undefined}
      onClick={() => { if (clicavel) onMarcarLida(m.id) }}
    >
      <span className="sc-aviso-icone" aria-hidden>{icone}</span>

      <div className="sc-aviso-meio">
        <div className="sc-aviso-topo">
          <b>{m.assunto ?? ROTULO_TIPO[m.tipo]}</b>
          <small>{quandoFoi(m.created_at)}</small>
        </div>
        <div className="sc-aviso-corpo">{m.corpo}</div>

        {temAnexo && (
          <div className="sc-anexos">
            {pokeAnexado && (
              <span className="sc-anexo" data-poke>
                <img src={faceIconUrl(pokeAnexado.speciesId, pokeAnexado.isShiny) ?? undefined} alt="" aria-hidden />
                {SPECIES[pokeAnexado.speciesId]?.name ?? pokeAnexado.speciesId}
                {' '}
                Lv{pokeAnexado.level}
              </span>
            )}
            {anexos.map((a) => (
              <span key={a.itemId} className="sc-anexo">
                <img src={itemIconUrl(a.itemId) ?? undefined} alt="" aria-hidden />
                {getItem(a.itemId)?.name ?? a.itemId} x{a.quantity}
              </span>
            ))}
          </div>
        )}

        <span className="sc-aviso-de">
          {m.de_id && <AvatarDoTreinador userId={m.de_id} tamanho={1.2} className="rounded-full!" />}
          {`de ${m.de_nome}`}
          {pendente && !ehPedido && <span className="sc-estado text-menu-brand!">· nova</span>}
        </span>

        {(temAnexo || ehPedido) && (
          <div className="sc-aviso-acoes">
            {temAnexo && (
              coletado ? (
                <span className="sc-estado" data-ok>Recebido</span>
              ) : (
                <GameButton
                  variant="primary"
                  carregando={coletando}
                  onClick={(e) => { e.stopPropagation(); onColetar(m.id) }}
                >
                  <Gift /> Coletar
                </GameButton>
              )
            )}
            {pedidoEmAberto && (
              <>
                <GameButton
                  variant="primary"
                  carregando={respondendo}
                  onClick={(e) => { e.stopPropagation(); onResponderPedido(m.id, true) }}
                >
                  <Check /> Aceitar
                </GameButton>
                <GameButton
                  variant="ghost"
                  carregando={respondendo}
                  onClick={(e) => { e.stopPropagation(); onResponderPedido(m.id, false) }}
                >
                  <X /> Recusar
                </GameButton>
              </>
            )}
            {ehPedido && !pendente && (
              <span className="sc-estado" data-ok={m.estado === 'aceito' || undefined}>
                {m.estado === 'aceito' ? 'Aceito' : 'Recusado'}
              </span>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        className="sc-btn sc-aviso-lixo"
        data-perigo
        title={
          anexoPreso ? 'Colete o anexo antes de excluir'
            : pedidoEmAberto ? 'Responda ao pedido antes de excluir'
              : 'Excluir'
        }
        aria-label={`Excluir ${m.assunto ?? ROTULO_TIPO[m.tipo]}`}
        disabled={anexoPreso || pedidoEmAberto || excluindo}
        onClick={(e) => { e.stopPropagation(); onExcluir(m.id) }}
      >
        <Trash />
      </button>
    </article>
  )
}

/** "14:32" pra hoje, "22/08" pra antes. */
function quandoFoi(iso: string): string {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}
