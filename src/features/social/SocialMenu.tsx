// Social como aplicativo de mensagem (PH-81): lista de CONVERSAS, avisos e
// amigos.
//
// Antes eram quatro abas — Entrada, Enviados, Avisos, Amigos — e a mesma pessoa
// aparecia em tres delas: o que ela te mandou na Entrada, o que voce respondeu
// nos Enviados, e o que voces conversaram no fio de Amigos. Nao havia conversa,
// havia tres listas do mesmo dialogo. Agora ha um fio por contato e o resto
// desapareceu junto com a separacao.
//
// "Enviados" nao virou aba nenhuma DE PROPOSITO: num aplicativo de mensagem o
// que voce mandou esta dentro da conversa, do lado direito. Uma caixa separada
// de enviados so existia porque carta e um objeto que sai de casa.
//
// Aviso de sistema e pedido de amizade ficam FORA das conversas: o primeiro nao
// tem interlocutor (`de_id` nulo) e o segundo e uma decisao a tomar, nao uma
// fala num fio. Os dois chegam em rajada (venda no mercado, concessao inicial)
// e afogariam a mensagem de gente de verdade.
import { useCallback, useEffect, useMemo, useState, type ReactNode, Fragment } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, ChatCircleDots, ChatsCircle, Gift, MagnifyingGlass, PencilSimple, Trash, UserPlus, UsersThree, X } from '@phosphor-icons/react'
import {
  ErroServidor, detalheDeErro,
  type AnexoItemSocial, type ConversaResumo,
} from '@/data/remote/servidor'
import * as socialRpc from '@/data/remote/socialRealtime'
import { supabase } from '@/lib/supabase'
import { INTERVALO_PENDENCIAS_MS, recarregarSocial, recarregarSocialEmLote } from '@/hooks/usePendencias'
import { useToastStore, type ToastErroDetalhe } from '@/stores/toastStore'
import { useDeviceMode, useUiStore } from '@/stores/uiStore'
import { Carregando, EstadoVazio, GameButton, GameInput, SegmentedTabs } from '@/components/game/controls'
import { useFecharComEsc } from '@/hooks/useFecharComEsc'
import { useConfirmDialogStore } from '@/stores/confirmDialogStore'
import { BotaoConvidarTroca } from '@/features/troca/BotaoConvidarTroca'
import { ComporMensagem } from './ComporMensagem'
import { Conversa, type Contato } from './Conversa'
import { LinhaDeMensagem } from './LinhaDeMensagem'
import { PainelAmigos } from './PainelAmigos'
import { RecebimentoDePoke } from './RecebimentoDePoke'
import { usePresenteStore } from '@/stores/presenteStore'
import { RostoDoContato } from './RostoDoContato'
import './social.css'

const STALE_MS = 15000

type Aba = 'conversas' | 'avisos' | 'amigos'

function toast(mensagem: string, tipo: 'success' | 'error' = 'success', erroDetalhe?: ToastErroDetalhe) {
  useToastStore.getState().pushToast(mensagem, tipo, 'world', undefined, erroDetalhe)
}

function aoFalhar(padrao: string) {
  return (e: unknown) => toast(e instanceof ErroServidor ? e.message : padrao, 'error', detalheDeErro(e))
}

/** "14:32" pra hoje, "22/08" pra antes — o mesmo corte que aplicativo de mensagem faz. */
function quando(iso: string): string {
  const d = new Date(iso)
  const hoje = new Date()
  const mesmoDia = d.getDate() === hoje.getDate()
    && d.getMonth() === hoje.getMonth()
    && d.getFullYear() === hoje.getFullYear()
  return mesmoDia
    ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

export function SocialMenu() {
  const qc = useQueryClient()
  const confirmar = useConfirmDialogStore((s) => s.confirm)
  const { compacto, mode } = useDeviceMode()
  const emPe = mode === 'compacto'
  const [nick, setNick] = useState('')
  const [aba, setAba] = useState<Aba>('conversas')
  const [compondo, setCompondo] = useState<{ nickInicial?: string } | null>(null)
  const [contatoAberto, setContatoAberto] = useState<Contato | null>(null)
  const [meuId, setMeuId] = useState<string | null>(null)
  // POKE que acabou de sair de um anexo (PH-164). Estado de COMPONENTE e nada
  // mais: a tela de recebimento nao pode sobreviver a uma recarga de pagina —
  // ver o cabecalho de `RecebimentoDePoke`.
  const [pokeRecebido, setPokeRecebido] = useState<socialRpc.PokeRecebido | null>(null)

  // PH-119: quem abriu o Social pedindo uma conversa específica (o botão
  // "Conversar" do perfil público). Consumido UMA vez e limpo — sem isso,
  // fechar o fio e voltar ao Social reabriria o mesmo contato para sempre, e o
  // jogador não conseguiria mais ver a lista.
  const contatoInicial = useUiStore((s) => s.socialContatoInicial)
  const consumirContatoInicial = useUiStore((s) => s.consumirSocialContatoInicial)
  useEffect(() => {
    if (!contatoInicial) return
    setAba('conversas')
    // O anuncio vem junto (PH-435): quem chegou pela vitrine ou por um lance
    // recebido abre o fio ja com o contexto da negociacao na mao.
    setContatoAberto({
      userId: contatoInicial.userId,
      nick: contatoInicial.nick,
      anuncio: contatoInicial.anuncio,
    })
    consumirContatoInicial()
  }, [contatoInicial, consumirContatoInicial])

  const { data, isLoading } = useQuery({
    queryKey: ['social'],
    queryFn: () => socialRpc.social(),
    staleTime: STALE_MS,
    // Rede de seguranca do Realtime enquanto a tela esta aberta.
    refetchInterval: INTERVALO_PENDENCIAS_MS,
  })

  const recarregar = useCallback(() => recarregarSocial(qc), [qc])
  // Ler um fio ja volta como aviso do Realtime: os dois caem na mesma recarga.
  const recarregarEmLote = useCallback(() => recarregarSocialEmLote(qc), [qc])

  useEffect(() => {
    let cancelado = false
    void supabase.auth.getSession().then(({ data: sessao }) => {
      if (!cancelado) setMeuId(sessao.session?.user.id ?? null)
    })
    return () => { cancelado = true }
  }, [])

  // A ASSINATURA DE REALTIME NAO MORA MAIS AQUI. Ela subiu pra
  // `hooks/usePendencias.ts#useSocialAoVivo`, que roda enquanto o jogo esta
  // aberto (o `ActionDock` do HUD sempre esta montado) — antes ela existia so
  // com o Social ABERTO, e era justamente por isso que o contador de pendencia
  // dependia de um poll de 60s.
  //
  // Desde PH-81 cada assinante leva um sufixo de canal proprio, entao duas
  // assinaturas ate SERIAM possiveis (o fio aberto tem a dele). O ponto aqui e
  // outro: nao PRECISA. O aviso do Realtime invalida ['social'] junto com o
  // contador (`recarregarSocial`), entao ele ja atualiza a
  // tela aberta aqui — um socket a menos por aba.

  const adicionar = useMutation({
    mutationFn: (n: string) => socialRpc.pedirAmizade(n),
    onSuccess: (r) => { toast(r.mensagem); setNick(''); recarregar() },
    onError: aoFalhar('Não foi possível enviar o pedido.'),
  })

  const responderPedido = useMutation({
    mutationFn: ({ id, aceitar }: { id: string; aceitar: boolean }) => socialRpc.responderPedido(id, aceitar),
    onSuccess: (r) => { toast(r.mensagem); recarregar() },
    onError: aoFalhar('Não foi possível responder.'),
  })

  const marcarLida = useMutation({
    mutationFn: (id: string) => socialRpc.marcarLida(id),
    onSuccess: recarregar,
  })

  const coletar = useMutation({
    mutationFn: (id: string) => socialRpc.coletarAnexo(id),
    onSuccess: (r) => {
      // Com POKE a tela de recebimento JA diz o que chegou; um toast por cima
      // dela seria o mesmo aviso duas vezes, um deles atras de um overlay.
      if (r.poke) setPokeRecebido(r.poke)
      else toast(r.mensagem)
      recarregar()
    },
    onError: aoFalhar('Não foi possível coletar.'),
  })

  // Comecar conversa nova: manda a primeira mensagem por NICK e ja abre o fio
  // com o id que a RPC devolveu — sem isso o jogador escreveria e cairia de
  // volta numa lista, tendo que procurar o proprio contato que acabou de criar.
  const comecar = useMutation({
    mutationFn: (d: { nick: string; corpo: string; anexos: AnexoItemSocial[] }) =>
      socialRpc.enviarMensagem({ paraNick: d.nick }, d.corpo, d.anexos),
    onSuccess: (r) => {
      setCompondo(null)
      setContatoAberto({ userId: r.paraId, nick: r.paraNome })
      recarregar()
    },
    onError: aoFalhar('Não foi possível enviar a mensagem.'),
  })

  const excluir = useMutation({
    mutationFn: (id: string) => socialRpc.excluirSocial(id),
    onSuccess: recarregar,
    onError: aoFalhar('Não foi possível excluir.'),
  })

  const apagarFio = useMutation({
    mutationFn: (id: string) => socialRpc.excluirConversa(id),
    onSuccess: () => { setContatoAberto(null); recarregar() },
    onError: aoFalhar('Não foi possível apagar a conversa.'),
  })

  const remover = useMutation({
    mutationFn: (id: string) => socialRpc.removerAmizade(id),
    onSuccess: (r) => { toast(r.mensagem); recarregar() },
    onError: aoFalhar('Não foi possível remover.'),
  })

  const bloquear = useMutation({
    mutationFn: (id: string) => socialRpc.bloquearJogador(id),
    onSuccess: (r) => { toast(r.mensagem); recarregar() },
    onError: aoFalhar('Não foi possível bloquear.'),
  })

  const desbloquear = useMutation({
    mutationFn: (id: string) => socialRpc.desbloquearJogador(id),
    onSuccess: (r) => { toast(r.mensagem); recarregar() },
    onError: aoFalhar('Não foi possível desbloquear.'),
  })

  // Memoizado porque `?? []` cria um array novo a cada render, e `contatoAtual`
  // depende dele — sem isto o `useMemo` de baixo recalcula sempre e o objeto do
  // contato troca de identidade, remontando o fio inteiro a cada render.
  const conversas = useMemo(() => data?.conversas ?? [], [data?.conversas])
  const avisos = useMemo(() => data?.avisos ?? [], [data?.avisos])
  const naoLidasConversas = conversas.reduce((t, c) => t + c.naoLidas, 0)
  const naoLidosAvisos = avisos.filter((m) => m.estado === 'pendente').length

  const ocupado = remover.isPending || bloquear.isPending || desbloquear.isPending

  // O contato aberto le da query sempre que existir linha la, pra `online` e
  // `naoLidas` nao congelarem no valor que tinham no clique. Quando o fio ainda
  // nao existe (conversa recem-criada), vale o que o clique guardou.
  const contatoAtual = useMemo<Contato | null>(() => {
    if (!contatoAberto) return null
    const daLista = conversas.find((c) => c.userId === contatoAberto.userId)
    // `anuncio` NAO vem da lista — ele e do clique, nao do fio. Ele sobrevive
    // por referencia, e nao copiado campo por campo, pra a identidade do objeto
    // nao trocar a cada refetch: ela entra na `key` do fio la embaixo.
    return daLista
      ? { userId: daLista.userId, nick: daLista.nick, online: daLista.online, anuncio: contatoAberto.anuncio }
      : contatoAberto
  }, [contatoAberto, conversas])

  const abrirComposicao = useCallback((nickInicial?: string) => {
    setCompondo({ nickInicial })
    setAba('conversas')
  }, [])

  const abrirFio = useCallback((c: Contato) => {
    setCompondo(null)
    setContatoAberto(c)
    setAba('conversas')
  }, [])

  const amigos = data?.amigos ?? []
  const onlineAgora = amigos.filter((a) => a.online)
  const pedidos = avisos.filter((m) => m.tipo === 'pedido_amizade' && m.estado === 'pendente')
  const outrosAvisos = avisos.filter((m) => !(m.tipo === 'pedido_amizade' && m.estado === 'pendente'))

  // No celular as abas vão sem ícone e com o número curto: três abas com ícone
  // e "(3)" não cabem em 375px.
  const abas: { value: Aba; label: string; icone?: ReactNode }[] = [
    { value: 'conversas', label: `Conversas${naoLidasConversas ? ` (${naoLidasConversas})` : ''}`, icone: compacto ? undefined : <ChatsCircle /> },
    { value: 'avisos', label: `Avisos${naoLidosAvisos ? ` (${naoLidosAvisos})` : ''}`, icone: compacto ? undefined : <Bell /> },
    { value: 'amigos', label: `Amigos${!compacto && amigos.length ? ` (${amigos.length})` : ''}`, icone: compacto ? undefined : <UsersThree /> },
  ]

  const comPresente = usePresenteStore((s) => s.pendente)
  const linhaDeAviso = (m: (typeof avisos)[number]) => (
    <Fragment key={m.id}>
    <LinhaDeMensagem
      m={m}
      respondendo={responderPedido.isPending}
      coletando={coletar.isPending}
      excluindo={excluir.isPending}
      onMarcarLida={marcarLida.mutate}
      onResponderPedido={(id, aceitar) => responderPedido.mutate({ id, aceitar })}
      onColetar={coletar.mutate}
      onExcluir={excluir.mutate}
    />
    {comPresente && m.tipo === 'sistema' && m.assunto === 'Presente de Ano Novo' && (
      <GameButton variant="primary" onClick={() => usePresenteStore.getState().abrir()}>Abrir presente</GameButton>
    )}
    </Fragment>
  )

  const painelEsquerdo = (
    <div className="flex flex-col gap-[.6em]">
      {compondo && (
        <ComporMensagem
          nickInicial={compondo.nickInicial}
          enviando={comecar.isPending}
          onCancelar={() => setCompondo(null)}
          onEnviar={(d) => comecar.mutate(d)}
        />
      )}

      {isLoading && <Carregando />}

      {!isLoading && aba === 'conversas' && (
        <>
          {/* Quem está online primeiro, como nos aplicativos de mensagem: um
              toque abre o fio sem procurar o nome na lista. */}
          {onlineAgora.length > 0 && (
            <section className="sc-online" aria-label="Amigos online">
              <div className="sc-titulo">Online agora</div>
              <div className="sc-online-faixa">
                {onlineAgora.map((a) => (
                  <button
                    key={a.userId}
                    type="button"
                    className="sc-online-pessoa"
                    aria-label={`Conversar com ${a.nome}`}
                    onClick={() => abrirFio({ userId: a.userId, nick: a.nome, online: true })}
                  >
                    <RostoDoContato userId={a.userId} online tamanho={2.8} />
                    <span>{a.nome}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-[.35em]">
            <div className="sc-cabeca">
              <span className="sc-titulo">
                Conversas {naoLidasConversas > 0 && <b>{naoLidasConversas}</b>}
              </span>
              {!compondo && (
                <GameButton variant="primary" onClick={() => abrirComposicao()}>
                  <PencilSimple /> Nova conversa
                </GameButton>
              )}
            </div>
            {conversas.length === 0 ? (
              <EstadoVazio icone={<ChatCircleDots weight="duotone" />} titulo="Nenhuma conversa ainda">
                Use "Nova conversa" pra falar com alguém pelo nick.
              </EstadoVazio>
            ) : (
              <div className="sc-lista">
                {conversas.map((c) => (
                  <LinhaDeConversa
                    key={c.userId}
                    c={c}
                    aberta={contatoAtual?.userId === c.userId}
                    onAbrir={() => abrirFio({ userId: c.userId, nick: c.nick, online: c.online })}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {!isLoading && aba === 'avisos' && (
        <>
          {avisos.length === 0 && (
            <EstadoVazio icone={<Bell weight="duotone" />} titulo="Nenhum aviso">
              Pedidos de amizade, presentes e recados aparecem aqui.
            </EstadoVazio>
          )}
          {/* Pedido de amizade pendente vai na frente: é a única coisa aqui
              que espera uma decisão sua. */}
          {pedidos.length > 0 && (
            <section className="flex flex-col gap-[.35em]">
              <span className="sc-titulo">Pedidos de amizade <b>{pedidos.length}</b></span>
              <div className="sc-lista">{pedidos.map(linhaDeAviso)}</div>
            </section>
          )}
          {outrosAvisos.length > 0 && (
            <section className="flex flex-col gap-[.35em]">
              <span className="sc-titulo">
                Avisos {outrosAvisos.some((m) => m.estado === 'pendente') && <b>{outrosAvisos.filter((m) => m.estado === 'pendente').length}</b>}
              </span>
              <div className="sc-lista">{outrosAvisos.map(linhaDeAviso)}</div>
            </section>
          )}
        </>
      )}

      {!isLoading && aba === 'amigos' && (
        <PainelAmigos
          amigos={amigos}
          bloqueados={data?.bloqueados ?? []}
          selecionado={contatoAtual?.userId ?? null}
          ocupado={ocupado}
          onSelecionar={(a) => abrirFio({ userId: a.userId, nick: a.nome, online: a.online })}
          onEscrever={abrirComposicao}
          onRemover={(a) => remover.mutate(a.userId)}
          onBloquear={(a) => bloquear.mutate(a.userId)}
          onDesbloquear={(b) => desbloquear.mutate(b.userId)}
        />
      )}
    </div>
  )

  const painelDireito = contatoAtual && meuId ? (
    <Conversa
      // `key` por contato: trocar de conversa precisa REMONTAR, nao reusar.
      // Sem isto o fio do contato anterior fica na tela ate o novo carregar.
      //
      // O ANUNCIO entra na chave (PH-435) porque o chip "vai junto" e estado
      // interno do fio: sem ele aqui, reabrir o mesmo contato por outro
      // anuncio — ou pela lista, sem anuncio — manteria na tela o chip da
      // visita anterior.
      key={`${contatoAtual.userId}:${contatoAtual.anuncio?.id ?? ''}`}
      contato={contatoAtual}
      meuId={meuId}
      aoMarcarLidas={recarregarEmLote}
      anuncio={contatoAtual.anuncio}
      acoes={(
        <>
          {/* PH-314: a troca costuma ser combinada na própria conversa. */}
          <BotaoConvidarTroca userId={contatoAtual.userId} />
          <button
            type="button"
            className="sc-btn"
            data-perigo
            aria-label="Apagar conversa"
            title="Apagar conversa"
            disabled={apagarFio.isPending}
            onClick={() => confirmar({
              title: 'Apagar conversa',
              message: `As mensagens com ${contatoAtual.nick} somem só pra você. ${contatoAtual.nick} continua vendo o histórico.`,
              confirmLabel: 'Apagar',
              onConfirm: () => apagarFio.mutate(contatoAtual.userId),
            })}
          >
            <Trash />
          </button>
          {!emPe && <button
            type="button"
            className="sc-btn"
            aria-label="Fechar conversa"
            title="Fechar"
            onClick={() => setContatoAberto(null)}
          >
            <X />
          </button>}
        </>
      )}
    />
  ) : null

  // Em pé a conversa é uma tela: a seta do topo volta para a lista.
  const fecharFio = useCallback(() => setContatoAberto(null), [])
  useFecharComEsc(fecharFio, 32, emPe && painelDireito != null)

  const enviarPedido = () => { if (nick.trim()) adicionar.mutate(nick.trim()) }

  if (emPe && painelDireito) return <div data-encaixe="" className="sc-tela-do-fio">{painelDireito}</div>

  return (
    <div className="flex flex-col gap-[.6em]">
      {emPe && <SegmentedTabs value={aba} options={abas} onChange={setAba} />}
      {/* Um campo só pra achar alguém pelo nick: daqui sai o pedido de amizade
          ou a primeira mensagem. */}
      {(!emPe || (aba === 'amigos' && !compondo)) && <div className="sc-busca">
        <label className="sc-busca-campo">
          <MagnifyingGlass aria-hidden />
          <GameInput
            aria-label="Nick do treinador"
            placeholder="Nick exato do treinador"
            value={nick}
            onChange={(e) => setNick(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') enviarPedido() }}
          />
        </label>
        <div className="sc-busca-acoes">
          <GameButton
            variant="primary"
            carregando={adicionar.isPending}
            disabled={!nick.trim()}
            onClick={enviarPedido}
          >
            <UserPlus /> Adicionar
          </GameButton>
          <GameButton variant="secondary" disabled={!nick.trim()} onClick={() => abrirComposicao(nick.trim())}>
            <ChatCircleDots /> Conversar
          </GameButton>
        </div>
      </div>}

      {!emPe && <SegmentedTabs value={aba} options={abas} onChange={setAba} />}

      {/* Dois paineis so quando ha conversa aberta E espaco. No compacto a
          conversa OCUPA a tela: dividir 374px uteis em dois deixaria as duas
          metades inutilizaveis. */}
      {painelDireito && !compacto ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] items-start gap-[.65em]">
          {painelEsquerdo}
          {painelDireito}
        </div>
      ) : painelDireito ?? painelEsquerdo}

      {pokeRecebido && (
        <RecebimentoDePoke poke={pokeRecebido} onFechar={() => setPokeRecebido(null)} />
      )}
    </div>
  )
}

/**
 * Uma conversa na lista. Componente de topo (e não declarado dentro do menu)
 * pra não remontar a cada render — mesmo motivo de PH-31.
 */
function LinhaDeConversa({ c, aberta, onAbrir }: { c: ConversaResumo; aberta: boolean; onAbrir: () => void }) {
  const nova = c.naoLidas > 0 && !aberta
  return (
    <button
      type="button"
      className="sc-conversa"
      data-nova={nova || undefined}
      aria-current={aberta || undefined}
      onClick={onAbrir}
    >
      <RostoDoContato userId={c.userId} online={c.online} />
      <span className="sc-conversa-meio">
        <span className="sc-conversa-linha">
          <span className="sc-conversa-nome">{c.nick}</span>
          <span className="sc-conversa-hora">{quando(c.ultimaEm)}</span>
        </span>
        <span className="sc-conversa-linha">
          <span className="sc-conversa-trecho">
            {c.ultimaMinha && 'Você: '}
            {c.ultimoTrecho}
          </span>
          {/* PH-287: O ICONE GANHOU PALAVRA. O selo de mensagem conta MENSAGEM
              por ler; este conta ITEM por coletar. Sao duas coisas, e o sino
              soma as duas — era essa soma sem legenda que fazia o contador
              parecer travado (PH-213). */}
          {c.anexosPendentes > 0 && (
            <span className="sc-presente">
              <Gift aria-hidden weight="fill" />
              {c.anexosPendentes > 1 ? `${c.anexosPendentes} por coletar` : 'por coletar'}
            </span>
          )}
          {c.naoLidas > 0 && <span className="sc-contador" aria-label={`${c.naoLidas} não lidas`}>{c.naoLidas}</span>}
        </span>
      </span>
    </button>
  )
}
