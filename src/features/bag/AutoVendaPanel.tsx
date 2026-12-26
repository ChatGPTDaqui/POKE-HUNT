// Bot de auto-venda: vende a captura no instante em que ela acontece, filtrada
// por raridade.
//
// Mora na Mochila, e nao no painel do Bot com auto-pot/auto-catch, porque o que
// ele evita e a MOCHILA entupir: e aqui que o jogador ve o problema e aqui que
// ele vai procurar a solucao.
//
// Quem decide de fato e o MOTOR (`autoVendeEstaCaptura`, em captureSystem), que
// roda igual no cliente e no servidor. Esta tela so escreve a config — e a
// sincroniza pelo mesmo caminho em bloco das outras automacoes
// (`sincronizarAuto`), porque o servidor LE esta regra durante a simulacao:
// config dessincronizada aqui e POKE vendido (ou nao vendido) contra a vontade
// do jogador.
import { Fragment } from 'react'
import { CaretDown, CurrencyCircleDollar } from '@phosphor-icons/react'
import { RARITIES, type RarityKey, fundoDaCor } from '@/data/rarity'
import { useGameStateStore } from '@/stores/gameStateStore'
import { sincronizarAuto } from '@/data/remote/autoridade'
import { useEnviarQuandoConteudoMudar } from '@/hooks/useEnviarQuandoConteudoMudar'
import { GameSwitch } from '@/components/game/controls'
import { cn } from '@/lib/utils'

// Ordem crescente de raridade, a mesma do resto do jogo — o jogador le de
// "vende o lixo" pra "vende o que e bom", que e a direcao da decisao.
const ORDEM: RarityKey[] = ['comum', 'incomum', 'raro', 'ultra', 'legendary', 'mythic']

/**
 * Resumo do estado para a barra fechada. Fechar a secao NAO pode esconder o
 * estado: sem isto o jogador nao saberia que esta vendendo COMUM
 * automaticamente sem abrir o bloco, e a primeira captura perdida viraria bug
 * reportado.
 */
export function useResumoAutoVenda(): { resumo: string; ligada: boolean; semRaridade: boolean } {
  const config = useGameStateStore((s) => s.autoSellConfig)
  const semRaridade = config.ligado && config.raridades.length === 0
  const resumo = !config.ligado
    ? 'desligada'
    : semRaridade
      ? 'sem raridade'
      : config.raridades.map((r) => RARITIES[r].label).join(', ')
  return { resumo, ligada: config.ligado, semRaridade }
}

/**
 * Gatilho da auto-venda, feito pra caber na fileira das abas.
 *
 * Ele era um bloco proprio no topo da lista: 46px de altura mais o espaco entre
 * blocos, permanentes, numa tela onde cada linha de card custa ~65px. A fileira
 * das abas ao lado usava 190px dos 374 disponiveis — o resto era vidro vazio.
 */
export function ChipAutoVenda({ aberto, onToggle }: { aberto: boolean; onToggle: () => void }) {
  const { resumo, ligada, semRaridade } = useResumoAutoVenda()
  // Um nó de texto por raridade: é por nó que a tradução acha a palavra.
  const partes = resumo.split(', ')
  return (
    <button
      type="button"
      aria-expanded={aberto}
      aria-label={`Auto-venda: ${resumo}`}
      onClick={onToggle}
      className={cn(
        'jogo-botão flex min-w-0 shrink cursor-pointer items-center gap-[.3em] rounded-[.6em]',
        'border border-menu-line bg-menu-card px-[.55em] font-[inherit] text-[.8em] transition-colors',
        semRaridade && 'border-warn/60',
      )}
    >
      <CurrencyCircleDollar className={cn('shrink-0 text-[1.15em]', ligada ? 'text-gold' : 'text-menu-muted')} />
      {/* O nome vai visivel: so "desligada" nao dizia O QUE estava desligado. */}
      <span className="truncate text-menu-muted"><span className="text-menu-ink">Auto-venda</span> · {partes.map((p, i) => <Fragment key={p}>{i > 0 && ', '}{p}</Fragment>)}</span>
      <CaretDown className={cn('shrink-0 text-menu-muted transition-transform duration-150', aberto && 'rotate-180')} />
    </button>
  )
}

export function AutoVendaPanel() {
  const config = useGameStateStore((s) => s.autoSellConfig)
  const setAutoSellConfig = useGameStateStore((s) => s.setAutoSellConfig)

  // Por CONTEUDO, e nao por referencia (ver `useEnviarQuandoConteudoMudar`):
  // todo flush troca a referencia sem mudar o valor, e o primeiro valor — o que
  // acabou de chegar DO servidor — e a linha de base, nao um envio.
  useEnviarQuandoConteudoMudar(config, sincronizarAuto)

  function alternarRaridade(chave: RarityKey) {
    const marcada = config.raridades.includes(chave)
    setAutoSellConfig({
      raridades: marcada
        ? config.raridades.filter((r) => r !== chave)
        : [...config.raridades, chave],
    })
  }

  return (
    <div className="flex flex-col gap-[.5em] rounded-[.7em] border border-menu-line bg-menu-card px-[.6em] py-[.55em]">
      <div className="flex items-center justify-between gap-[.5em]">
        <span className="text-[.8em] text-menu-muted">Vender captura na hora</span>
        <GameSwitch
          label="Ligar auto-venda"
          checked={config.ligado}
          onChange={(valor) => setAutoSellConfig({ ligado: valor })}
        />
      </div>

      <p className="text-[.75em] leading-[1.35] text-menu-muted">
        Vende a captura na hora, antes de ela entrar na mochila.{' '}
        <b className="text-shiny">Shiny nunca é vendido</b>, mesmo com a raridade dele marcada.
      </p>

      <div className="flex flex-wrap gap-[.3em]">
        {ORDEM.map((chave) => {
          const def = RARITIES[chave]
          const marcada = config.raridades.includes(chave)
          return (
            <button
              key={chave}
              type="button"
              aria-pressed={marcada}
              onClick={() => alternarRaridade(chave)}
              className={cn(
                // `jogo-botao`: gancho do alvo minimo de toque (ver index.css).
                // Sao seis chips lado a lado e, com 20px de altura, errar o
                // vizinho no dedo liga a venda automatica de uma raridade que
                // o jogador nao escolheu.
                'jogo-botão flex cursor-pointer items-center rounded-[.35em] border px-[.5em] py-[.25em] text-[.72em] transition-colors',
                marcada ? 'border-transparent font-semibold text-[#0b0e18]' : 'border-menu-line text-menu-muted',
              )}
              style={marcada ? fundoDaCor(def.color) : undefined}
            >
              {def.label}
            </button>
          )
        })}
      </div>

      {config.ligado && config.raridades.length === 0 && (
        <p className="text-[.72em] text-warn">
          Ligado, mas sem raridade marcada — nada será vendido.
        </p>
      )}
    </div>
  )
}
