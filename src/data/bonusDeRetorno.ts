// Presente de quem volta: EXP ×1,5 por 25 h. Quem liga e desliga e o banco
// (RPC ativar_bonus_retorno -> players.bonus_exp_ate); cliente e servidor so leem.
export const BONUS_DE_RETORNO = 1.5
export const HORAS_DO_BONUS_DE_RETORNO = 25

export function multiplicadorDoRetorno(ate: string | null | undefined, agora = Date.now()): number {
  return ate && Date.parse(ate) > agora ? BONUS_DE_RETORNO : 1
}
