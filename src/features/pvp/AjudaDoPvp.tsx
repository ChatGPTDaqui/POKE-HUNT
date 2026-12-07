// O "?" do menu PvP (06/12/2026, pedido do dono): passar a seta (ou tocar, no
// celular) explica o que o jogador precisa saber antes de jogar. Usa a
// `Explicacao`, o mecanismo unico de bolha que abre nos dois ponteiros.
//
// Os numeros vem das mesmas constantes da tela (ataques por dia, PDL por
// divisao), pra ajuda e regra nao divergirem.
import { Question } from '@phosphor-icons/react'
import { Explicacao } from '@/components/shared/Explicacao'
import { LIMITE_DIARIO_DE_ATAQUES } from './PvpRankedTab'
import { PDL_POR_DIVISAO } from './divisoes'

const TOPICOS: { titulo: string; texto: string }[] = [
  {
    titulo: 'Arena (ranqueado)',
    texto: `Você ataca a defesa salva de outro treinador da sua liga. A luta é automática e decidida no servidor. São ${LIMITE_DIARIO_DE_ATAQUES} ataques por dia.`,
  },
  {
    titulo: 'PDL e ligas',
    texto: `Vencer dá PDL e perder tira. A cada ${PDL_POR_DIVISAO} PDL você sobe uma divisão; abaixo de zero, desce. As ligas vão de Bronze a Mestre.`,
  },
  {
    titulo: 'Sua defesa',
    texto: 'Monte e ative um time de defesa na aba Equipe PvP. Sem ele você não aparece como alvo. Quando alguém ataca, a defesa luta sozinha, mesmo com você fora do jogo.',
  },
  {
    titulo: 'Equipe PvP',
    texto: 'Times salvos só para o PvP: a ordem dos POKEs e os golpes de cada um, inclusive de TM. Não mexem no time da hunt.',
  },
  {
    titulo: 'Temporada',
    texto: 'Cada temporada dura um mês. O Top da liga mostra quem está na frente.',
  },
  {
    titulo: 'Amistoso',
    texto: 'Convide um treinador pelo nick para um duelo que não vale PDL.',
  },
]

export function AjudaDoPvp() {
  return (
    <Explicacao
      rotulo="Como funciona o PvP"
      side="bottom"
      className="cursor-help"
      classeDoConteudo="max-w-[22em]"
      conteudo={(
        <div className="flex flex-col gap-[.45em] py-[.15em] text-left">
          <span className="font-semibold">Como funciona o PvP</span>
          {TOPICOS.map((t) => (
            <div key={t.titulo} className="flex flex-col gap-[.1em]">
              <span className="font-semibold">{t.titulo}</span>
              <span className="opacity-85">{t.texto}</span>
            </div>
          ))}
        </div>
      )}
    >
      <span className="alvo-toque inline-flex h-[1.6em] w-[1.6em] items-center justify-center rounded-full border border-menu-line text-menu-muted transition-colors hover:border-menu-ink hover:text-menu-ink">
        <Question weight="bold" className="text-[.85em]" />
      </span>
    </Explicacao>
  )
}
