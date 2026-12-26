// Especialidades (PH-198) como "Maestria elemental": cada elemento tem um selo
// que acende nível a nível (anel de 20 marcas: dano à direita, defesa à
// esquerda) e uma patente, de Iniciado a Grão-Mestre. O detalhe mostra o que o
// jogador já ganhou, o próximo degrau, o caminho de 10 nós de cada trilha (o
// último é a insígnia do ginásio) e a missão e o custo do próximo nível.
// Master-detail como o Bestiário: grade e detalhe lado a lado; no celular o
// detalhe abre num Sheet.
import { useMarcarNovidadesVistas } from '@/features/novidades/novidades'
import { useMemo, useState, type CSSProperties } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ESPECIALIDADE_TYPES, ESPECIALIDADE_NIVEL_MAX, custoDoProximoNivel, progressoGlobal,
  tituloDoProgresso, type EspecialidadeTrilha,
} from '@/data/especialidades'
import { missaoDoNivel } from '@/data/especialidadeMissoes'
import { minhasMissoesDeEspecialidade, type ProgressoDeMissao } from '@/data/remote/especialidadeRpc'
import { stoneItemId, stoneName } from '@/data/stones'
import type { ElementType } from '@/data/generated/types'
import { useGameStateStore } from '@/stores/gameStateStore'
import { useDeviceMode } from '@/stores/uiStore'
import { useToastStore } from '@/stores/toastStore'
import { pedirAcaoComLocal } from '@/data/remote/autoridade'
import { subirNivelEspecialidade } from '@/engine/systems/especialidadeSystem'
import { useAcaoPendente } from '@/hooks/useAcaoPendente'
import { Sheet } from '@/components/game/Sheet'
import { GameButton, Meter, SectionLabel } from '@/components/game/controls'
import { colorForType } from '@/data/typeColors'
import { cn } from '@/lib/utils'
import {
  NIVEIS_POR_ELEMENTO, NOME_DO_ELEMENTO, PATENTES, bonusPct, contagemPorPatente, elementoPrincipal,
  exemploDoGolpe, forteContra, patenteDe, proximaPatente, totalDoElemento,
} from './maestria'
import { SeloDoElemento, SimboloDoElemento } from './SeloDoElemento'
import './especialidades.css'

const fmt = new Intl.NumberFormat('pt-BR')

function toast(message: string, type: 'success' | 'error' = 'success') {
  useToastStore.getState().pushToast(message, type, 'trade')
}

const CHAVE_DAS_MISSOES = ['missoes-especialidade'] as const
const BONUS_MAX = bonusPct(ESPECIALIDADE_NIVEL_MAX)

const corDo = (tipo: ElementType | null) => ({ '--elemento': colorForType(tipo) }) as CSSProperties

/** O progresso das missoes, lido do servidor. Sem servidor (modo local) fica vazio. */
function useMissoes() {
  return useQuery({
    queryKey: CHAVE_DAS_MISSOES,
    queryFn: minhasMissoesDeEspecialidade,
    staleTime: 30_000,
    retry: false,
  })
}

export function EspecialidadesMenu() {
  useMarcarNovidadesVistas('especialidades')
  const especialidades = useGameStateStore((s) => s.especialidades)
  const { compacto, mode } = useDeviceMode()
  const [selecionado, setSelecionado] = useState<ElementType | null>(null)

  return (
    <div className="flex flex-col gap-[.6em]">
      <Topo />

      <div className={compacto ? 'flex flex-col gap-[.65em]' : 'grid grid-cols-[1.25fr_1fr] gap-[.65em]'}>
        <div className="esp-grade" role="group" aria-label="Elementos">
          {ESPECIALIDADE_TYPES.map((tipo) => {
            const p = especialidades[tipo]
            const patente = patenteDe(p.dano + p.defesa)
            return (
              <button
                key={tipo}
                type="button"
                className="esp-celula"
                data-patente={patente.id}
                style={corDo(tipo)}
                onClick={() => setSelecionado(tipo)}
                aria-pressed={selecionado === tipo}
                aria-label={`${NOME_DO_ELEMENTO[tipo]}: ${patente.nome}, dano ${p.dano}, defesa ${p.defesa}`}
              >
                <SeloDoElemento tipo={tipo} dano={p.dano} defesa={p.defesa} tamanho={2.9} />
                <span className="esp-celula-nome">{NOME_DO_ELEMENTO[tipo]}</span>
                <span className="esp-celula-patente">{patente.nome}</span>
              </button>
            )
          })}
        </div>

        {!compacto && <DetalheEspecialidade tipo={selecionado} />}
      </div>

      {compacto && selecionado && (
        <Sheet
          winKey="especialidades-detalhe"
          snap="conteudo"
          zIndex={33}
          onClose={() => setSelecionado(null)}
          title={`Maestria ${NOME_DO_ELEMENTO[selecionado]}`}
          bodyClassName={mode === 'compacto' ? 'folha-detalhe' : undefined}
        >
          <DetalheEspecialidade tipo={selecionado} />
        </Sheet>
      )}
    </div>
  )
}

function Topo() {
  const especialidades = useGameStateStore((s) => s.especialidades)
  const global = useMemo(() => progressoGlobal(especialidades), [especialidades])
  const principal = elementoPrincipal(especialidades)
  const contagem = contagemPorPatente(especialidades)
  const titulo = tituloDoProgresso(global.atual, global.max)
  const pct = Math.round((global.atual / global.max) * 100)
  return (
    <section className="esp-topo" style={principal ? corDo(principal) : undefined} aria-label="Maestria elemental">
      {principal ? (
        <SeloDoElemento tipo={principal} dano={especialidades[principal].dano} defesa={especialidades[principal].defesa} tamanho={4} />
      ) : (
        <span className="grid h-[4em] w-[4em] place-items-center rounded-full border border-dashed border-menu-line font-mono text-menu-muted">{pct}%</span>
      )}
      <div className="min-w-0">
        <div className="text-[.7em] font-bold uppercase tracking-[.08em] text-menu-muted">Maestria elemental</div>
        <div className="font-heading text-[1.15em] leading-tight">
          {principal
            ? `${patenteDe(totalDoElemento(especialidades, principal)).nome} em ${NOME_DO_ELEMENTO[principal]}`
            : 'Escolha seu primeiro elemento'}
        </div>
        <Meter pct={pct} height=".3em" color="var(--elemento, var(--color-primary))" className="mt-[.35em]" />
        <div className="mt-[.2em] text-[.72em] text-menu-muted">
          {global.atual} de {global.max} níveis ({titulo}) · cada nível dá +{bonusPct(1)}% de dano ou −{bonusPct(1)}% de dano recebido no elemento
        </div>
        <div className="esp-patentes" aria-label="Elementos por patente">
          {PATENTES.filter((p) => p.id !== 'nenhuma' && contagem[p.id] > 0).map((p) => (
            <span key={p.id}><b>{contagem[p.id]}</b> {p.nome}</span>
          ))}
        </div>
      </div>
    </section>
  )
}

function DetalheEspecialidade({ tipo }: { tipo: ElementType | null }) {
  if (!tipo) {
    return (
      <div className="self-start rounded-[.7em] border border-dashed border-menu-line p-[.8em] text-[.85em] text-menu-muted">
        Escolha um elemento para ver sua patente, os bônus que você já tem e a próxima missão.
      </div>
    )
  }
  return <Detalhe tipo={tipo} />
}

function Detalhe({ tipo }: { tipo: ElementType }) {
  const { dano, defesa } = useGameStateStore((s) => s.especialidades[tipo])
  const total = dano + defesa
  const patente = patenteDe(total)
  const prox = proximaPatente(total)
  const nome = NOME_DO_ELEMENTO[tipo]
  const fortes = forteContra(tipo)

  return (
    <div className="esp-detalhe" style={corDo(tipo)}>
      <div className="esp-faixa">
        <SimboloDoElemento tipo={tipo} className="esp-faixa-fundo" />
        <SeloDoElemento tipo={tipo} dano={dano} defesa={defesa} tamanho={4.6} />
        <div className="min-w-0">
          <div className="esp-patente-nome">{patente.nome}</div>
          <div className="font-heading text-[1.3em] leading-tight">Maestria {nome}</div>
          <div className="text-[.74em] text-menu-muted">
            {total}/{NIVEIS_POR_ELEMENTO} níveis
            {prox ? ` · faltam ${prox.min - total} para ${prox.nome}` : ' · maestria completa'}
          </div>
        </div>
      </div>

      <div className="esp-corpo">
        <div className="esp-beneficios" aria-label="Bônus ativos">
          <Beneficio trilha="dano" nivel={dano} nome={nome} />
          <Beneficio trilha="defesa" nivel={defesa} nome={nome} />
        </div>

        {fortes.length > 0 && (
          <div className="esp-forte">
            <span className="text-menu-muted">Golpes {nome} são fortes contra</span>
            {fortes.map((t) => (
              <span key={t} className="rounded-full px-[.5em] py-[.05em] text-[.92em] font-semibold text-[#0b0e18]"
                style={{ background: colorForType(t) }}>{NOME_DO_ELEMENTO[t]}</span>
            ))}
          </div>
        )}

        <Trilha tipo={tipo} trilha="dano" rotulo="Trilha de dano" />
        <Trilha tipo={tipo} trilha="defesa" rotulo="Trilha de defesa" />
      </div>
    </div>
  )
}

function Beneficio({ trilha, nivel, nome }: { trilha: EspecialidadeTrilha; nivel: number; nome: string }) {
  const dano = trilha === 'dano'
  const agora = bonusPct(nivel)
  const sinal = dano ? '+' : '−'
  const noMax = nivel >= ESPECIALIDADE_NIVEL_MAX
  return (
    <div className="esp-beneficio" data-zero={nivel === 0 || undefined}>
      <span className="esp-beneficio-valor">{sinal}{agora}%</span>
      <span className="esp-beneficio-texto">
        {dano ? `de dano com golpes ${nome}` : `de dano recebido de golpes ${nome}`}
      </span>
      <span className="esp-beneficio-prox">
        {noMax
          ? 'No máximo'
          : `Próximo: ${sinal}${bonusPct(nivel + 1)}% · máx. ${sinal}${BONUS_MAX}%`}
      </span>
      {nivel > 0 && (
        <span className="esp-beneficio-prox">
          Golpe de 1.000 → {fmt.format(exemploDoGolpe(trilha, nivel))}
        </span>
      )}
    </div>
  )
}

function Caminho({ nivel, rotulo }: { nivel: number; rotulo: string }) {
  const nos = Array.from({ length: ESPECIALIDADE_NIVEL_MAX }, (_, i) => i + 1)
  const feito = nivel <= 1 ? 0 : ((nivel - 1) / (ESPECIALIDADE_NIVEL_MAX - 1)) * 90
  return (
    <ol className="esp-caminho" style={{ '--feito': `${feito + 5}%` } as CSSProperties}
      aria-label={`${rotulo}: nível ${nivel} de ${ESPECIALIDADE_NIVEL_MAX}`}>
      {nos.map((n) => {
        const estado = n <= nivel ? 'feito' : n === nivel + 1 ? 'proximo' : 'bloqueado'
        const insignia = n === ESPECIALIDADE_NIVEL_MAX
        return (
          <li key={n} className="esp-no" data-estado={estado} data-insignia={insignia || undefined}
            title={insignia ? 'Nível 10: pede a insígnia do ginásio do tipo' : `Nível ${n}`}>
            {insignia && (
              <svg viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" /></svg>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function Trilha({ tipo, trilha, rotulo }: { tipo: ElementType; trilha: EspecialidadeTrilha; rotulo: string }) {
  const nivel = useGameStateStore((s) => s.especialidades[tipo][trilha])
  const gold = useGameStateStore((s) => s.wallet.gold)
  const stoneQtd = useGameStateStore((s) => s.items[stoneItemId(tipo)] ?? 0)
  const acao = useAcaoPendente()
  const queryClient = useQueryClient()
  const missoes = useMissoes()
  const nome = NOME_DO_ELEMENTO[tipo]

  const custo = custoDoProximoNivel(tipo, nivel)
  const missao = missaoDoNivel(tipo, trilha, nivel + 1)
  const progresso: ProgressoDeMissao | undefined = missoes.data?.find(
    (m) => m.tipo === tipo && m.trilha === trilha && m.nivel === nivel + 1,
  )
  // Missao cumprida: todo requisito no alvo. Sem leitura do servidor (erro ou
  // modo local) a tela nao trava o botao — quem confere de verdade e a RPC.
  const missaoCumprida = !progresso || progresso.requisitos.every((r) => r.valor >= r.alvo)
  const noMax = custo == null
  const key = `${tipo}:${trilha}`

  async function subir() {
    if (!custo) return
    await acao.run(key, async () => {
      const { ok, local } = await pedirAcaoComLocal(
        { tipo: 'subirNivelEspecialidade', especialidadeTipo: tipo, trilha },
        () => subirNivelEspecialidade(useGameStateStore.getState(), tipo, trilha),
      )
      if (!ok) return // pedirAcao ja avisou o erro do servidor
      void queryClient.invalidateQueries({ queryKey: CHAVE_DAS_MISSOES })
      if (!local) return // caminho remoto: a mensagem certa vem do servidor
      if (local.success) toast(`Maestria ${nome} (${trilha}) subiu para o nível ${nivel + 1}.`)
      else toast(
        local.reason === 'insufficient_gold' ? 'Ouro insuficiente.'
          : local.reason === 'stone_insuficiente' ? `${stoneName(tipo)} insuficiente.`
            : 'Não foi possível subir de nível.',
        'error',
      )
    })
  }

  const podeSubir = !noMax && !acao.isPending(key) && missaoCumprida
    && custo != null && gold >= custo.gold && stoneQtd >= custo.stoneQtd

  return (
    <section className="esp-trilha" aria-label={rotulo}>
      <div className="flex items-center justify-between text-[.85em]">
        <b className="font-medium">{rotulo}</b>
        <span className="tabular-nums text-menu-muted">Nível {nivel}/{ESPECIALIDADE_NIVEL_MAX}</span>
      </div>
      <Caminho nivel={nivel} rotulo={rotulo} />

      {noMax ? (
        <div className="text-[.78em] font-medium text-gold">Trilha completa: bônus máximo de {BONUS_MAX}%.</div>
      ) : (
        <>
          <SectionLabel className="mt-[.1em]">MISSÃO DO NÍVEL {nivel + 1}</SectionLabel>
          {missao && (
            <ul className="flex flex-col gap-[.3em] text-[.76em]">
              {missao.requisitos.map((req, i) => {
                const p = progresso?.requisitos[i]
                const feito = p != null && p.valor >= p.alvo
                return (
                  <li key={i} className="flex flex-col gap-[.15em]">
                    <span className={cn(feito ? 'text-ok' : 'text-menu-ink')}>
                      {feito ? '✓ ' : ''}{req.texto}
                      {p && !feito && (
                        <span className="text-menu-muted"> — {fmt.format(Math.min(p.valor, p.alvo))}/{fmt.format(p.alvo)}</span>
                      )}
                    </span>
                    {p && !feito && (
                      <Meter pct={p.alvo > 0 ? Math.min(100, (p.valor / p.alvo) * 100) : 0} height=".22em" color="var(--elemento)" />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-[.6em] text-[.78em]">
            <span className="text-menu-muted">Custo:</span>
            <span className={cn('tabular-nums', stoneQtd >= custo!.stoneQtd ? 'text-menu-ink' : 'text-warn')}>
              {stoneName(tipo)} {fmt.format(stoneQtd)}/{fmt.format(custo!.stoneQtd)}
            </span>
            <span className={cn('tabular-nums', gold >= custo!.gold ? 'text-menu-ink' : 'text-warn')}>
              Gold {fmt.format(gold)}/{fmt.format(custo!.gold)}
            </span>
          </div>
          <GameButton
            variant="primary"
            className="w-full"
            disabled={!podeSubir}
            carregando={acao.isPending(key)}
            onClick={subir}
          >
            Subir para o nível {nivel + 1} ({trilha === 'dano' ? '+' : '−'}{bonusPct(nivel + 1)}%)
          </GameButton>
        </>
      )}
    </section>
  )
}
