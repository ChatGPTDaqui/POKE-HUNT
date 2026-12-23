// Descricao FUNCIONAL de um item, derivada dos numeros reais dele.
//
// A planilha guarda uma descricao generica por CATEGORIA — as quatro bolas
// dizem "Item de captura.", as quatro pocoes dizem "Restaura HP.". Isso nao
// responde a unica pergunta que o jogador tem com o mouse parado em cima do
// item: "esta e melhor que a que eu ja tenho?".
//
// Por isso o texto e DERIVADO (`healAmount`, `captureRate`, `reviveHpPercent`,
// preco) em vez de escrito a mao numa segunda lista: reequilibrar a Hyper
// Potion na planilha muda a descricao junto, sem ninguem lembrar de vir aqui.
// A frase da planilha continua aparecendo como primeira linha.
import { SPECIAL_EVOLUTION_LEVEL, SPECIAL_EVOLUTION_STONE_COUNT } from './pokes'
import type { AnyItem } from './items'
import { ESTRELA_DE_NATAL, natalAtivo } from './eventoDeNatal'
import { MENTA_DA_NATUREZA } from './mentaDaNatureza'
import { NOME_DO_DEGRAU } from './itensSeguraveis'
import { lugaresDoSeguravel } from './dropDeSeguraveis'
import { nomeDoStatus } from './statusEffects'
import { getAbility } from './abilities'
import { NOME_DO_TIPO } from './nomesDosTipos'
import { MOVE_DESCRIPTIONS } from './moveDescriptions'

const fmt = new Intl.NumberFormat('pt-BR')

export interface InfoDeItem {
  /** A frase de catalogo (vem da planilha ou do gerador de Stones). */
  resumo: string
  /** O que ele faz, em numeros. Uma linha por efeito real. */
  efeitos: string[]
  /** Preco de compra (quando vendido na Loja) e de venda. */
  precos: string[]
}

export function infoDoItem(item: AnyItem): InfoDeItem {
  const efeitos: string[] = []
  if (item.kind === 'tm') {
    // O que o GOLPE faz em combate: tipo, categoria, poder, precisao, PP e
    // efeito. E isso que decide se a TM vale a compra.
    const g = getAbility(item.golpe)
    if (g) {
      const categoria = g.category === 'physical' ? 'Físico' : g.category === 'special' ? 'Especial' : g.category === 'status' ? 'Status' : 'Variável'
      efeitos.push(`Golpe ${g.name} · tipo ${NOME_DO_TIPO[g.type] ?? g.type} · ${categoria}`)
      const numeros = [
        g.power > 0 ? `Poder ${g.power}` : 'Sem dano direto',
        g.accuracy > 0 && g.accuracy <= 100 ? `Precisão ${g.accuracy}%` : 'Nunca erra',
        `PP ${g.pp}`,
      ]
      efeitos.push(numeros.join(' · '))
      if (g.status && g.statusChance) efeitos.push(`${g.statusChance}% de causar ${nomeDoStatus(g.status)}.`)
      if (g.flinchChance) efeitos.push(`${g.flinchChance}% de fazer o alvo recuar.`)
      if (g.drainPercent) efeitos.push(`Recupera ${g.drainPercent}% do dano causado.`)
      if (g.healPercent) efeitos.push(`Cura ${g.healPercent}% do HP máximo.`)
      const desc = MOVE_DESCRIPTIONS[g.id]
      if (desc) efeitos.push(desc)
    }
    efeitos.push('Ensina o golpe para sempre a um POKE compatível no Hospital; a TM é consumida.')
  }

  if (item.kind === 'potion' && item.healAmount != null) {
    efeitos.push(
      // `Infinity` e o valor real da Max Potion no dado gerado — imprimir
      // "Infinity HP" seria vazamento de detalhe interno.
      Number.isFinite(item.healAmount)
        ? `Restaura ${fmt.format(item.healAmount)} de HP do POKE em campo.`
        : 'Restaura TODO o HP do POKE em campo.',
    )
    efeitos.push('Não funciona com o POKE desmaiado — use um Revive.')
  }

  if (item.kind === 'revive' && item.reviveHpPercent != null) {
    efeitos.push(`Reanima um POKE desmaiado com ${Math.round(item.reviveHpPercent * 100)}% do HP máximo.`)
  }

  if (item.kind === 'ball' && item.captureRate != null) {
    efeitos.push(`Multiplica a chance de captura por ${fmt.format(item.captureRate)}x.`)
    efeitos.push('Capturados entram na Mochila no Nível 1.')
  }

  if (item.kind === 'status_heal' && item.healsStatus?.length) {
    efeitos.push(`Tira o status ${item.healsStatus.map(nomeDoStatus).join(', ')} do POKE.`)
  }

  if (item.kind === 'rod') {
    efeitos.push('A pesca ainda não existe no jogo — esta vara não faz nada.')
  }

  if (item.kind === 'held') {
    efeitos.push(`Raridade: ${NOME_DO_DEGRAU[item.degrau]}`)
    efeitos.push(`Cai em: ${lugaresDoSeguravel(item).join(', ')}`)
    efeitos.push('Um POKE segura um item por vez, e ele não se gasta. Não vale em PvP nem em ginásio.')
  }

  if (item.id === MENTA_DA_NATUREZA) {
    efeitos.push('Cai de qualquer POKE derrotado. É muito rara; Guardian e Lord têm 5 vezes mais chance.')
    efeitos.push('A Melissa também cobra ouro, e o preço cresce com o nível do POKE.')
    efeitos.push('A Natureza nova é sempre diferente da atual, e a antiga não volta.')
  }

  if (item.id === ESTRELA_DE_NATAL) {
    efeitos.push(natalAtivo()
      ? 'Cai de qualquer POKE derrotado até 31 de dezembro. É muito rara; Guardian e Lord têm 5 vezes mais chance.'
      : 'O evento de Natal acabou: ela não cai mais, mas continua funcionando.')
    efeitos.push('Cada IV novo vai de 0 a 31. Lendários sempre saem com pelo menos 3 IVs perfeitos.')
    efeitos.push('A Estrela é gasta no sorteio, mesmo que você mantenha os IVs antigos.')
  }

  if (item.kind === 'stone') {
    // Numero INTERPOLADO, nao escrito a mao (PH-136): estava `20` literal aqui
    // enquanto a constante dizia outra coisa, e a ficha que o jogador le e
    // exatamente o lugar onde essa divergencia nao aparece como bug — aparece
    // como o jogo mentindo.
    efeitos.push(
      `Evolução especial: ${SPECIAL_EVOLUTION_STONE_COUNT} unidades no Nível ${SPECIAL_EVOLUTION_LEVEL}.`,
    )
    efeitos.push('Não é vendida na Loja: só cai de POKEs derrotados do tipo dela.')
  }

  const precos: string[] = []
  if ('buyPrice' in item && item.buyPrice > 0) precos.push(`Compra: ${fmt.format(item.buyPrice)} de ouro`)
  if (item.sellPrice > 0) precos.push(`Venda: ${fmt.format(item.sellPrice)} de ouro`)

  return { resumo: item.description, efeitos, precos }
}
