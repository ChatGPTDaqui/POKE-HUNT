// O "?" do menu PvP (06/12/2026, pedido do dono): passar a seta (ou tocar, no
// celular) explica o que o jogador precisa saber antes de jogar. Usa a
// `Explicacao`, o mecanismo unico de bolha que abre nos dois ponteiros.
import { Question } from '@phosphor-icons/react'
import { Explicacao } from '@/components/shared/Explicacao'
import { TOPICOS_DO_PVP } from './topicosDoPvp'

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
          {TOPICOS_DO_PVP.map((t) => (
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
