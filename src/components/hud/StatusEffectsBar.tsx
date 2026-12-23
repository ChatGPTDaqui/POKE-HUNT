// Faixa de buffs/debuffs ativos no POKE em campo, acima da barra de golpes.
//
// Cobre os DOIS sistemas que hoje so tinham representacao textual (StatusBadge,
// selo "VEN"/"QUE"/...) ou nenhuma (estagios de atributo — Danca das Espadas,
// Rosnado etc nunca tiveram icone algum antes desta leva, so o numero cru na
// ficha de Status):
//   - condicao nao-volatil/volatil (`poke.status`/`player.statusVolatil`);
//   - estagio de atributo (`player.estagios`, +/-6 por stat) — pedido
//     explicito do usuario ("de maneira visual seja melhor entendido").
// Desde o plano 2026-12-06-buffs-debuffs cobre tambem controle e protecao.
import { SPECIES } from '@/data/pokes'
import { faceIconUrl } from '@/data/sprites'
import { getAbility } from '@/data/abilities'
import { nomeDaTrait } from '@/data/traits'
import type { FonteDeEstagio } from '@/data/statusEffects'
import { efeitosDoLugar, efeitosVisiveis, estaAcabando, type EfeitoVisivel } from '@/data/efeitosVisiveis'
import { formatarPrazoEmSegundos } from '@/data/textoDeEstagioEPrazo'
import type { WorldEntity } from '@/engine/types'
import { cenaDoMundo, contextoDoEfeito, type Cena } from '@/render/persistentes/estados'
import { useWorldStore } from '@/stores/worldStore'
import { useDeviceMode } from '@/stores/uiStore'
import { Sheet } from '@/components/game/Sheet'
import { Palavra } from '@/components/shared/Explicacao'
import { SectionLabel } from '@/components/game/controls'
import { Crosshair, MapPin } from '@phosphor-icons/react'
import type { Verbete } from '@/data/glossario'
import { useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

// PLANO 2026-12-06-buffs-debuffs (P0-P2). O selo deixou de ser montado aqui: a
// lista vem de `data/efeitosVisiveis.ts`, a mesma que a fileira sob a barra de
// HP desenha no campo. Tres mudancas de leitura vieram junto:
//   - condicao mostra a PROPRIA sigla e cor (`QUE`, `CNF`). Antes o fundo era a
//     arte do TIPO DO POKE, e queimadura e confusao no mesmo Pidgey saiam
//     identicas;
//   - a FORMA diz bom ou ruim (capsula x canto reto), alem da cor e da seta;
//   - o PRAZO aparece como barra que esvazia, e vira segundos piscando nos dois
//     ultimos turnos.
// E os estados que nunca apareciam (escudos, semente, preso, provocado...)
// entram, com o nome por extenso.

type Badge = EfeitoVisivel & { key: string }

/** "Danca das Espadas (voce)" / "Rosnado (Rattata)" / "Intimidate (Gyarados)". */
function descreverFonte(fonte: FonteDeEstagio): string {
  const nome = fonte.tipo === 'golpe'
    ? getAbility(fonte.id)?.name ?? fonte.id
    : nomeDaTrait(fonte.id) ?? fonte.id
  const quem = fonte.proprio ? 'você' : fonte.deQuem
  const marca = fonte.tipo === 'trait' ? ' · habilidade' : ''
  return `${nome} (${quem})${marca}`
}

/**
 * Os selos de UMA entidade (PH-132: jogador e alvo pela mesma regra).
 * `prefixo` entra na `key` do React: o mesmo efeito pode estar nos dois lados.
 */
function selosDaEntidade(entidade: WorldEntity | null, prefixo: string, cena: Cena): Badge[] {
  if (!entidade || !SPECIES[entidade.poke.speciesId]) return []
  return efeitosVisiveis(entidade, contextoDoEfeito(entidade, cena)).map((e) => ({ ...e, key: `${prefixo}-${e.id}` }))
}

/** Capsula = ajuda voce; canto reto = atrapalha; canto macio = vale pros dois lados. */
const FORMA: Record<Badge['polaridade'], string> = { bom: 'rounded-full', ruim: 'rounded-[.2em]', neutro: 'rounded-[.55em]' }

/** Texto curto do prazo: `9s`, ou `até curar` quando nao passa sozinho. */
function textoDoPrazo(badge: Badge): string {
  if (badge.prazo == null && badge.categoria === 'campo') return 'sem prazo para acabar'
  return badge.prazo == null ? 'até curar ou fim da luta' : `acaba em ${formatarPrazoEmSegundos(badge.prazo)}`
}

/**
 * O maior prazo visto de cada efeito, pra barra saber o que e "cheio".
 *
 * O motor guarda so o que FALTA (escudo, provocacao, estagio...), e a duracao
 * original varia por golpe. O maior valor observado desde que o efeito apareceu
 * e o total; uma renovacao (prazo subindo) reinicia a conta.
 */
function useFracaoDoPrazo(): (badge: Badge) => number | null {
  const maximos = useRef(new Map<string, number>())
  const vistos = new Set<string>()
  const fracao = (badge: Badge): number | null => {
    vistos.add(badge.key)
    if (badge.prazo == null) { maximos.current.delete(badge.key); return null }
    const max = Math.max(maximos.current.get(badge.key) ?? 0, badge.prazo)
    maximos.current.set(badge.key, max)
    return max > 0 ? Math.max(0, Math.min(1, badge.prazo / max)) : 0
  }
  // Esquece quem saiu, senao um efeito reaplicado mais curto herdaria o total antigo.
  queueMicrotask(() => {
    for (const k of maximos.current.keys()) if (!vistos.has(k)) maximos.current.delete(k)
  })
  return fracao
}

export function StatusEffectsBar() {
  const jogador = useWorldStore((s) => s.player ?? null)
  // O ALVO ATUAL (PH-132). `player.targetId` e publicado pelo motor
  // (combatSystem#updateCombat) exatamente pra isto — antes o buff do inimigo
  // nao aparecia em lugar nenhum, e a assimetria era o pior caso: Rosnado NO
  // jogador acendia selo, Danca das Espadas NO inimigo nao acendia nada, o que
  // ensina que "selo = tudo que esta ativo".
  const alvo = useWorldStore((s) => (
    s.player?.targetId ? s.enemies.find((e) => e.id === s.player!.targetId) ?? null : null
  ))
  const { coarse } = useDeviceMode()
  // O NOME de cada efeito so existia no `title`, ou seja, so no hover: no
  // celular a faixa era uma fileira de icones sem legenda nenhuma. O toque abre
  // a lista escrita. Mesmo remendo do slot de golpe, mesma razao.
  const [aberta, setAberta] = useState(false)

  if (!jogador) return null

  // Mira, Baton Pass, gas e clima moram no mundo. O jogador muda a cada tick de
  // combate, entao esta leitura acompanha sem assinar o mundo inteiro.
  const mundo = useWorldStore.getState()
  const cena = cenaDoMundo(mundo)
  const badgesDoCampo: Badge[] = efeitosDoLugar(mundo).map((e) => ({ ...e, key: e.id }))
  const badges = selosDaEntidade(jogador, 'eu', cena)
  const badgesDoAlvo = selosDaEntidade(alvo, 'alvo', cena)
  const nomeDoAlvo = alvo ? SPECIES[alvo.poke.speciesId]?.name ?? alvo.poke.speciesId : null
  // A cara do alvo ao lado do nome (PH-193, item 2) — ver o comentario do
  // rotulo. `faceIconUrl` e o mesmo icone que o trilho de reservas usa, entao o
  // jogador ja conhece esse vocabulario.
  const faceDoAlvo = alvo ? faceIconUrl(alvo.poke.speciesId, alvo.poke.isShiny) : null

  if (badges.length === 0 && badgesDoAlvo.length === 0 && badgesDoCampo.length === 0) return null

  return (
    <>
    <div
      className={cn(
        'flex flex-col items-center gap-[.2em]',
        coarse ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none',
      )}
      onClick={coarse ? () => setAberta(true) : undefined}
      data-keep-open={coarse ? '' : undefined}
      role={coarse ? 'button' : undefined}
      aria-label={coarse ? 'Ver efeitos ativos' : undefined}
    >
      {badges.length > 0 && <FileiraDeSelos badges={badges} coarse={coarse} />}
      {/* O ALVO em fileira PROPRIA, com rotulo (PH-132). Misturar os dois numa
          fila so seria pior que nao mostrar: o jogador leria o buff do inimigo
          como se fosse dele. O rotulo e o que separa — icone igual dos dois
          lados e proposital (mesmo vocabulario), entao a unica coisa que
          responde "de quem" e a linha. */}
      {badgesDoAlvo.length > 0 && (
        <div className="flex items-center gap-[.3em]">
          {/* O ROTULO PRECISA SOBREVIVER AO FUNDO PIOR, NAO AO MAIS BONITO
              (PH-193, lição do PH-141).

              Ele saía em `text-n400` (#9b9ea8) direto sobre o cenário da hunt,
              sem superfície nenhuma atrás. Sobre a grama clara de Route 46 o
              nome da espécie ficava praticamente apagado — e ele é o UNICO
              elemento que responde "de quem são estes selos". Perdê-lo devolve
              exatamente o defeito que o PH-132 veio tirar: o jogador lê o buff
              do inimigo como se fosse dele.

              A correção é a superfície, não a cor: `vidro` é a mesma linguagem
              do trilho e da doca, e não depende do que está atrás. A cor sobe
              junto pra `n100` porque agora há contraste garantido pra gastar.

              A CARA DO ALVO vem junto pelo item 2 da issue: os selos moram no
              rodapé, a ~500px do POKE a que se referem, e relacionar "esse +2 é
              do Sentret" dependia de memória. O ícone é o vínculo mais barato
              que existe hoje — a marcação de alvo NO CAMPO, que seria o vínculo
              ideal, é PH-189 e ainda não existe. Quando ela chegar, a cor dela
              entra aqui e os dois passam a se apontar. */}
          <span className="vidro flex shrink-0 items-center gap-[.25em] rounded-full py-[.15em] pr-[.45em] pl-[.3em] text-[.55em] uppercase tracking-wide text-n100">
            <Crosshair size="1.4em" weight="bold" aria-hidden />
            {faceDoAlvo && (
              <img
                src={faceDoAlvo}
                alt=""
                aria-hidden
                draggable={false}
                className="h-[1.6em] w-[1.6em] shrink-0 rounded-full object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
            )}
            {nomeDoAlvo}
          </span>
          <FileiraDeSelos badges={badgesDoAlvo} coarse={coarse} />
        </div>
      )}
      {/* O LUGAR em fileira propria: sala, terreno e armadilha nao sao de ninguem. */}
      {badgesDoCampo.length > 0 && (
        <div className="flex items-center gap-[.3em]">
          <span className="vidro flex shrink-0 items-center gap-[.25em] rounded-full py-[.15em] pr-[.45em] pl-[.3em] text-[.55em] uppercase tracking-wide text-n100">
            <MapPin size="1.4em" weight="bold" aria-hidden />
            Campo
          </span>
          <FileiraDeSelos badges={badgesDoCampo} coarse={coarse} />
        </div>
      )}
    </div>

    {aberta && (
      <Sheet
        winKey="efeitos"
        snap="conteudo"
        zIndex={33}
        onClose={() => setAberta(false)}
        title="Efeitos ativos"
      >
        {/* DOIS GRUPOS COM TITULO (PH-132). No dedo esta lista e o unico lugar
            que abre, entao ela precisa dizer de quem e cada efeito — uma lista
            corrida faria o jogador ler o buff do inimigo como se fosse dele. */}
        <ListaDeEfeitos titulo="No seu POKE" badges={badges} />
        {badgesDoAlvo.length > 0 && (
          <ListaDeEfeitos titulo={`No alvo · ${nomeDoAlvo}`} badges={badgesDoAlvo} />
        )}
        <ListaDeEfeitos titulo="No campo" badges={badgesDoCampo} />
      </Sheet>
    )}
    </>
  )
}

// No DEDO o toque em qualquer icone abre a LISTA inteira (sheet), que e o que
// cabe num alvo de 1.7em; no mouse, cada icone abre a propria bolha.
/** Um grupo da lista escrita, com titulo dizendo de QUEM sao os efeitos. */
function ListaDeEfeitos({ titulo, badges }: { titulo: string; badges: Badge[] }) {
  if (badges.length === 0) return null
  return (
    <>
      <SectionLabel>{titulo}</SectionLabel>
      <ul className="mb-[.6em] flex flex-col gap-[.35em]">
        {badges.map((badge) => (
          <li
            key={badge.key}
            className="flex items-center gap-[.5em] rounded-[.5em] border border-menu-line px-[.6em] py-[.45em] text-[.85em]"
          >
            <span
              className={cn('mt-[.35em] h-[.6em] w-[.6em] shrink-0', FORMA[badge.polaridade])}
              style={{ background: badge.cor }}
            />
            <span className="flex min-w-0 flex-col gap-[.15em]">
              <b className="font-medium">
                {badge.verbete.titulo}{badge.detalhe && badge.categoria !== 'atributo' ? ` · ${badge.detalhe}` : ''}
              </b>
              <span className="leading-tight text-menu-ink">{textoDoPrazo(badge)}</span>
              {badge.fontes.length > 0 && (
                <span className="leading-tight text-menu-ink">
                  Origem: {badge.fontes.map(descreverFonte).join(' · ')}
                </span>
              )}
              {badge.verbete.corpo.map((linha) => (
                <span key={linha} className="leading-tight text-menu-muted">{linha}</span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Uma fileira de selos. Extraida pra o jogador e o alvo desenharem igual. */
function FileiraDeSelos({ badges, coarse }: { badges: Badge[]; coarse: boolean }) {
  const fracaoDoPrazo = useFracaoDoPrazo()
  return (
    <div className="flex flex-wrap justify-center gap-[.3em]">
      {badges.map((badge) => {
        const fracao = fracaoDoPrazo(badge)
        const acabando = estaAcabando(badge)
        // O texto principal: condicao e atributo pela sigla que o campo tambem
        // usa (`QUE`, `AtkF▲▲`); controle e protecao pelo nome, que no campo nao
        // cabe e por isso so existe aqui.
        const complemento = acabando ? formatarPrazoEmSegundos(badge.prazo!) : badge.detalhe
        return (
          <BadgeDoEfeito key={badge.key} badge={badge} coarse={coarse}>
            <div
              data-efeito={badge.id}
              data-polaridade={badge.polaridade}
              // FORMA = POLARIDADE (plano 3.2): capsula e bom, canto reto e
              // ruim. A cor da borda reforca e a seta/sinal do texto tambem —
              // tres canais, pra ler em escala de cinza.
              className={cn(
                'relative flex h-[1.7em] shrink-0 items-center gap-[.3em] overflow-hidden border-2 px-[.45em] leading-none whitespace-nowrap',
                FORMA[badge.polaridade],
                acabando && 'animate-pulse',
              )}
              style={{
                borderColor: badge.cor,
                background: 'color-mix(in srgb, var(--color-n900) 82%, transparent)',
              }}
            >
              {badge.categoria === 'condicao' && (
                <span aria-hidden className="h-[.95em] w-[.2em] shrink-0 rounded-[.1em]" style={{ background: badge.cor }} />
              )}
              <span
                className="text-[.62em] font-bold"
                style={{ color: badge.categoria === 'atributo' ? badge.cor : 'var(--color-n100)' }}
              >
                {badge.sigla}
              </span>
              {complemento && (
                <span className="text-[.5em] font-semibold tabular-nums text-n300">{complemento}</span>
              )}
              {fracao != null && (
                <span
                  aria-hidden
                  className="absolute bottom-0 left-0 h-[.14em]"
                  style={{ width: `${fracao * 100}%`, background: badge.cor }}
                />
              )}
            </div>
          </BadgeDoEfeito>
        )
      })}
    </div>
  )
}

function BadgeDoEfeito(
  { badge, coarse, children }: { badge: Badge; coarse: boolean; children: ReactNode },
) {
  if (coarse) return <>{children}</>
  // No mouse a bolha e o unico lugar que abre, entao ela carrega o MESMO
  // conteudo da lista do celular: titulo, prazo, origem e a explicacao.
  const verbete: Verbete = {
    ...badge.verbete,
    corpo: [
      textoDoPrazo(badge).replace(/^./, (c) => c.toUpperCase()) + '.',
      ...(badge.fontes.length > 0 ? [`Origem: ${badge.fontes.map(descreverFonte).join(' · ')}`] : []),
      ...badge.verbete.corpo,
    ],
  }
  return (
    <Palavra verbete={verbete} className="pointer-events-auto no-underline" side="top">
      {children}
    </Palavra>
  )
}
