# Economia e progressão

Fontes: src/data, src/engine/systems e RPCs em supabase/migrations.
Balanceamento deve citar símbolo/fórmula vigente; não copie números do histórico.
Captura, itens, venda, evolução e limite de equipe precisam respeitar os dois caminhos
de autoridade. Antes de alterar regra, confira efeito no motor, no cliente e no SQL vigente.
Se implementação divergir da intenção do produto, registre a divergência antes de escolher.

## Consulta detalhada

- [Progressão](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#progressão)
- [Evolução](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#evolução)
- [Stones](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#stones)
- [Raridade](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#raridade)
- [Shiny](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#shiny)
- [Atributos](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#atributos)
- [Captura](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#captura)
- [Economia](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#economia)
- [Automação](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#automação)
- [Categoria de golpe ancorada no nível 50](../arquivo/2026-09-08/docs/05-regras-de-negocio.md#categoria-de-golpe-ancorada-no-nível-50)

Desmaiar não tira EXP nem nível desde 23/12/2026; a seção arquivada sobre a perda de 5% está superada.

As referências detalhadas preservam o texto anterior à reorganização. Leia somente a seção
necessária; datas, medições, comandos operacionais e pendências antigas exigem confirmação
no código/Jira. Regras de execução vêm exclusivamente do [processo](../PROCESSO.md).
