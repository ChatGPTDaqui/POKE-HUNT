// A tela da mesa de troca, refeita em 31/12/2026.
//
// O que ela tem obrigação de deixar claro:
//  1. O QUE EU VOU RECEBER. Raridade, shiny, nível, IV e a ficha inteira do POKE do
//     outro, num toque. Antes só apareciam nome, nível e IV.
//  2. CONFIRMAR NÃO É O FIM. Só acontece quando os dois confirmam a MESMA oferta.
//  3. MUDAR A OFERTA DERRUBA AS CONFIRMAÇÕES, e quem vê a mudança ganha alguns
//     segundos com o botão travado para olhar de novo.
//  4. TROCA SEM RETORNO É PRESENTE. Confirmar com o outro lado vazio pede um segundo sim.
//
// Nenhuma REGRA mora aqui: quem pode aceitar, o que pode entrar e se a confirmação
// vale é do servidor. Ver `trocaStore` e as migrations da troca.
import { useEffect, useState } from 'react'
import { ChatCircle, Clock } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { Carregando, GameButton } from '@/components/game/controls'
import * as rankingRpc from '@/data/remote/rankingRpc'
import { useConfirmDialogStore } from '@/stores/confirmDialogStore'
import { useDeviceMode, useUiStore } from '@/stores/uiStore'
import { EscolherNaMochila } from './EscolherNaMochila'
import { LadoDaMesa } from './OfertaDaMesa'
import { SemMesa } from './SemMesa'
import { useTroca, type EstadoDaTroca } from './useTroca'
import './troca.css'

/** O nick do outro lado. A sessão só guarda ids: o nome vem do perfil público. */
export function useNickDoOutro(outroId: string | null): string {
  const { data } = useQuery({
    queryKey: ['perfil-publico', outroId],
    queryFn: () => rankingRpc.perfilPublico(outroId as string),
    enabled: !!outroId,
    staleTime: 300000,
  })
  return data?.nome ?? 'Outro treinador'
}

function useAgora(): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 500)
    return () => clearInterval(t)
  }, [])
  return agora
}

/** Só leitura: quem encerra a mesa vencida é o servidor. */
export function Prazo({ ate }: { ate: string }) {
  const faltam = Math.max(0, Math.floor((new Date(ate).getTime() - useAgora()) / 1000))
  return (
    <span className="troca-prazo" data-acabando={faltam < 60 || undefined} title="A mesa fecha sozinha se ninguém mexer nela. O prazo recomeça a cada mudança.">
      <Clock aria-hidden /> {Math.floor(faltam / 60)}:{String(faltam % 60).padStart(2, '0')}
    </span>
  )
}

function Topo({ troca, nick }: { troca: EstadoDaTroca; nick: string }) {
  const abrirPerfil = useUiStore((s) => s.abrirPerfilPublico)
  const abrirSocialCom = useUiStore((s) => s.abrirSocialCom)
  const outroId = troca.outroId
  return (
    <div className="troca-topo">
      <span className="min-w-0 flex-1">
        <span>Trocando com</span>{' '}
        <button type="button" className="troca-nick" data-sem-traducao onClick={() => outroId && abrirPerfil({ userId: outroId, nome: nick })}>{nick}</button>
      </span>
      <GameButton variant="ghost" onClick={() => outroId && abrirSocialCom({ userId: outroId, nick })}><ChatCircle aria-hidden /> Conversar</GameButton>
      <Prazo ate={troca.sessao!.expiraEm} />
    </div>
  )
}

function Confirmacao({ troca, nick }: { troca: EstadoDaTroca; nick: string }) {
  const perguntar = useConfirmDialogStore((s) => s.confirm)
  const espera = Math.ceil((troca.conferirAte - useAgora()) / 1000)
  const vazia = troca.mesa.length === 0
  const soEntrego = troca.minhaOferta.length > 0 && troca.ofertaDoOutro.length === 0
  const soRecebo = troca.minhaOferta.length === 0 && troca.ofertaDoOutro.length > 0

  if (troca.euConfirmei) {
    return (
      <>
        <span className="troca-nota">Você confirmou. A troca acontece quando o outro lado confirmar também. Se alguém mexer na mesa, as duas confirmações caem.</span>
        <GameButton block carregando={troca.ocupado} onClick={() => { void troca.desconfirmar() }}>Desfazer minha confirmação</GameButton>
      </>
    )
  }
  const confirmar = () => {
    if (!soEntrego) { void troca.confirmar(); return }
    perguntar({
      title: 'Entregar sem receber nada?',
      message: `${nick} não pôs nada na mesa. Se os dois confirmarem agora, você entrega tudo o que ofereceu e não recebe nada em troca. Promessa feita no chat não vale: espere aparecer na mesa.`,
      confirmLabel: 'Dar de presente',
      cancelLabel: 'Esperar a oferta',
      onConfirm: () => { void troca.confirmar() },
    })
  }
  return (
    <>
      {soEntrego ? <p className="troca-alerta" role="alert">O outro lado está vazio: do jeito que está, você entrega e não recebe nada.</p> : null}
      {soRecebo ? <p className="troca-nota">Você não pôs nada na mesa: vai receber como presente.</p> : null}
      <GameButton variant={soEntrego ? 'danger' : 'primary'} block disabled={vazia || espera > 0} carregando={troca.ocupado} onClick={confirmar}>
        {vazia ? 'Ponha algo na mesa' : espera > 0 ? `A oferta mudou, confira (${espera})` : 'Confirmar minha parte'}
      </GameButton>
    </>
  )
}

function Convite({ troca, nick }: { troca: EstadoDaTroca; nick: string }) {
  const souOConvidado = troca.papel === 'convidado'
  return (
    <div className="troca">
      <span>
        {souOConvidado
          ? <><strong data-sem-traducao>{nick}</strong> <span>quer trocar com você.</span></>
          : <><span>Convite enviado para</span> <strong data-sem-traducao>{nick}</strong>. <span>Esperando aceitar...</span></>}
      </span>
      <Prazo ate={troca.sessao!.expiraEm} />
      <div className="flex gap-[.4em]">
        {souOConvidado ? <GameButton variant="primary" block carregando={troca.ocupado} onClick={() => { void troca.aceitar() }}>Aceitar</GameButton> : null}
        <GameButton variant="danger" block carregando={troca.ocupado} onClick={() => { void troca.encerrar() }}>{souOConvidado ? 'Recusar' : 'Cancelar'}</GameButton>
      </div>
    </div>
  )
}

export function TrocaMenu() {
  const troca = useTroca()
  const nick = useNickDoOutro(troca.outroId)
  const emPe = useDeviceMode().mode === 'compacto'

  if (troca.carregando) return <Carregando texto="Procurando mesa aberta..." />
  if (!troca.sessao) return <SemMesa />
  if (troca.sessao.estado === 'convidada') return <Convite troca={troca} nick={nick} />

  return (
    <div className="troca">
      <Topo troca={troca} nick={nick} />
      <div className="troca-mesa">
        <LadoDaMesa
          titulo="Você oferece"
          linhas={troca.minhaOferta}
          confirmado={troca.euConfirmei}
          vazio="Escolha na sua mochila, logo abaixo."
          ocupado={troca.ocupado}
          aoTirar={(l) => {
            if (l.tipo === 'poke' && l.pokeUid) void troca.tirarPoke(l.pokeUid)
            else if (l.itemId) void troca.tirarItem(l.itemId, l.quantidade)
          }}
        />
        <LadoDaMesa titulo={`${nick} oferece`} linhas={troca.ofertaDoOutro} confirmado={troca.eleConfirmou} vazio="Nada na mesa ainda." />
      </div>
      {/* Some enquanto EU estou confirmado: mexer na mesa derruba o meu próprio "sim". */}
      {troca.euConfirmei ? null : <EscolherNaMochila troca={troca} />}
      <div className="troca-pe acao-fixa flex flex-col gap-[.35em]">
        <Confirmacao troca={troca} nick={nick} />
        <GameButton variant="danger" block={emPe} carregando={troca.ocupado} onClick={() => { void troca.encerrar() }}>Cancelar a troca</GameButton>
      </div>
    </div>
  )
}
