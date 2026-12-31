// Ano Novo 2027: quem entra de 31/12/2026 00:01 a 03/01/2027 23:59 (Brasília)
// ganha o presente. Quem decide é o banco (`receber_presente_de_ano_novo`,
// migration 20261231230000); aqui a data só tira o banner do ar.
export const FIM_DO_ANO_NOVO_MS = Date.parse('2027-01-04T00:00:00-03:00')

export function anoNovoAtivo(agoraMs: number = Date.now()): boolean {
  return agoraMs < FIM_DO_ANO_NOVO_MS
}
