// Lista de amigos e de bloqueados (PH-74).
//
// Cada linha e um alvo de acao, nao so texto: conversar, escrever mensagem,
// remover e bloquear. Remover e bloquear passam pelo ConfirmDialog — as duas
// sao destrutivas e bloquear ainda desfaz a amizade junto, o que nao e obvio
// pelo rotulo do botao.
import { ChatCircle, Envelope, Prohibit, UserMinus, UsersThree } from '@phosphor-icons/react'
import { EstadoVazio, GameButton } from '@/components/game/controls'
import { PokeSwatch } from '@/components/shared/PokeSwatch'
import { SPECIES } from '@/data/pokes'
import { useConfirmDialogStore } from '@/stores/confirmDialogStore'
import type { AmigoDetalhado, BloqueadoRemoto } from '@/data/remote/servidor'
import { BotaoConvidarTroca } from '@/features/troca/BotaoConvidarTroca'
import { RostoDoContato } from './RostoDoContato'

interface Props {
  amigos: AmigoDetalhado[]
  bloqueados: BloqueadoRemoto[]
  selecionado: string | null
  ocupado: boolean
  onSelecionar: (amigo: AmigoDetalhado) => void
  onEscrever: (nick: string) => void
  onRemover: (amigo: AmigoDetalhado) => void
  onBloquear: (amigo: AmigoDetalhado) => void
  onDesbloquear: (bloqueado: BloqueadoRemoto) => void
}

export function PainelAmigos({
  amigos, bloqueados, selecionado, ocupado,
  onSelecionar, onEscrever, onRemover, onBloquear, onDesbloquear,
}: Props) {
  const confirmar = useConfirmDialogStore((s) => s.confirm)

  // Online primeiro, depois quem tem mensagem esperando, depois alfabetico. A
  // ordem alfabetica pura enterraria justamente quem esta falando com voce.
  const ordenados = [...amigos].sort((a, b) =>
    Number(b.online) - Number(a.online)
    || b.naoLidas - a.naoLidas
    || a.nome.localeCompare(b.nome))

  const online = amigos.filter((a) => a.online).length

  return (
    <div className="flex flex-col gap-[.65em]">
      <section className="flex flex-col gap-[.35em]">
        <span className="sc-titulo">
          Amigos {amigos.length > 0 && <b>{amigos.length}</b>}
          {online > 0 && <span className="text-ok normal-case tracking-normal">· {online} online</span>}
        </span>

        {amigos.length === 0 && (
          <EstadoVazio icone={<UsersThree weight="duotone" />} titulo="Você ainda não tem amigos">
            Digite o nick de um treinador no campo acima e toque em Adicionar.
          </EstadoVazio>
        )}

        <div className="sc-amigos">
          {ordenados.map((a) => {
            const especie = a.pokeAtivo ? SPECIES[a.pokeAtivo.speciesId] : undefined
            const ativo = selecionado === a.userId
            return (
              <article key={a.userId} className="sc-amigo" aria-current={ativo || undefined}>
                <div className="sc-amigo-topo">
                  {/* PH-548: foto do amigo. */}
                  <RostoDoContato userId={a.userId} online={a.online} tamanho={2.6} />
                  <div className="sc-amigo-nome">
                    <b>{a.nome}</b>
                    <small data-online={a.online || undefined}>
                      {a.online ? 'Online' : 'Offline'} · Treinador Nv {a.nivel}
                    </small>
                  </div>
                  {a.naoLidas > 0 && <span className="sc-contador" aria-label={`${a.naoLidas} não lidas`}>{a.naoLidas}</span>}
                </div>

                {especie && a.pokeAtivo && (
                  <div className="sc-amigo-poke">
                    <PokeSwatch species={especie} isShiny={a.pokeAtivo.shiny} size={1.9} />
                    <span>
                      Usando <b className={a.pokeAtivo.shiny ? 'text-shiny!' : undefined}>{especie.name}</b> Nv {a.pokeAtivo.nivel}
                    </span>
                  </div>
                )}

                <div className="sc-amigo-acoes">
                  <GameButton
                    variant="secondary"
                    aria-pressed={ativo}
                    aria-label={`Conversar com ${a.nome}`}
                    onClick={() => onSelecionar(a)}
                  >
                    <ChatCircle /> Conversar
                  </GameButton>
                  <button
                    type="button"
                    className="sc-btn"
                    title="Mandar mensagem com presente"
                    aria-label={`Escrever para ${a.nome}`}
                    onClick={() => onEscrever(a.nome)}
                  >
                    <Envelope />
                  </button>
                  <BotaoConvidarTroca userId={a.userId} />
                  <button
                    type="button"
                    className="sc-btn"
                    data-perigo
                    title="Remover amigo"
                    aria-label={`Remover ${a.nome}`}
                    disabled={ocupado}
                    onClick={() => confirmar({
                      title: 'Remover amigo',
                      message: `${a.nome} sai da sua lista e você sai da lista dele. A conversa entre vocês some do alcance dos dois.`,
                      confirmLabel: 'Remover',
                      onConfirm: () => onRemover(a),
                    })}
                  >
                    <UserMinus />
                  </button>
                  <button
                    type="button"
                    className="sc-btn"
                    data-perigo
                    title="Bloquear"
                    aria-label={`Bloquear ${a.nome}`}
                    disabled={ocupado}
                    onClick={() => confirmar({
                      title: `Bloquear ${a.nome}`,
                      // Diz o efeito colateral: bloquear tambem DESFAZ a
                      // amizade, e ninguem espera isso lendo so "Bloquear".
                      message: `${a.nome} deixa de ser seu amigo e não consegue mais mandar pedido, mensagem nem conversa. Você também não consegue mandar nada pra ele.`,
                      confirmLabel: 'Bloquear',
                      onConfirm: () => onBloquear(a),
                    })}
                  >
                    <Prohibit />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {bloqueados.length > 0 && (
        <section className="flex flex-col gap-[.35em]">
          <span className="sc-titulo">Bloqueados <b className="bg-menu-wash!">{bloqueados.length}</b></span>
          <div className="sc-lista">
            {bloqueados.map((b) => (
              <div key={b.userId} className="sc-bloqueado">
                <span className="inline-flex items-center gap-[.4em]"><Prohibit aria-hidden /> {b.nome}</span>
                <GameButton variant="ghost" disabled={ocupado} onClick={() => onDesbloquear(b)}>
                  Desbloquear
                </GameButton>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
