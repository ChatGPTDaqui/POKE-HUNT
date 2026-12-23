# Publicação e diagnóstico

PR/merge: [PROCESSO](../PROCESSO.md). Banco: [migrations](banco.md).
Dev/public compartilham projeto; deploy de dev já aplica migrations de ambos.

Consultar estado agregado em intervalos razoáveis enquanto realiza trabalho independente;
não manter loops de `gh pr checks`. Espera não substitui verificar o resultado final.

`node scripts/ci/status-publicacao.mjs [SHA completo]` consulta o run e seu artefato
`publicacao-status`. Sem SHA usa a main atual. O resultado discrimina migration, Edge,
as duas bancadas e o cliente. `verified` exige todos; `configuration-inconclusive`
exige corrigir credenciais e verificar; `functional-failure` exige tratar a regressão;
`client-pending` exige acompanhar o Pages; `deployment-failure` exige investigar a etapa
que falhou. Artefato ausente ou execução em andamento nunca significam verificado.
O cliente precisa apresentar SHA, entrada no HTML e hash do bundle correspondentes,
independentemente da versão das patch notes. A espera por propagação tem limite.

## Sequência

1. Conferir merge e deploy de dev; distinguir aplicação de migrations, publicação e tipos.
2. Conferir staging: servidor e cliente. Revisar intervalo de patch notes: anunciar somente
   mudanças completas que o jogador vê/sente; documentação/CI internos não exigem nota de jogo.
3. PR dev → main, merge commit; sem nova espera por aprovação humana já dispensada.
4. Conferir deploy de produção e as duas bancadas: scripts/harness/fumaca-de-producao.mjs
   e scripts/harness/abrir-hunt-em-producao.mjs. Credencial ausente/recusada é inconclusivo:
   corrigir e verificar. Regressão funcional confirmada exige reversão antes de investigação longa.
5. Cliente Pages é publicação separada: conferir com o build promovido. Resultado real na issue.
   `client-pending` que persiste: `node scripts/ci/pages-producao.mjs` lista os deployments de
   produção do Cloudflare (o check "Cloudflare Pages" no commit pode ser o da branch de sync,
   mesmo sha); `--retry` refaz o último se falhou (ex.: `clone_repo/failure`, infra deles).

Durante a propagação o Pages pode responder `/build/*.js` com o `index.html`, e o cache
eterno guarda isso no navegador (tela branca, 23/12/2026). O script `recuperar-build` do
`index.html` baixa de novo e recarrega; não o remova nem o mova para um arquivo com cache.
Tela branca sem erro no console: compare o tipo e o tamanho do JS no próprio navegador.

## Ambientes e ferramentas

Servidor: jogo-dev (dev), jogo (public). Cliente: dev.poke-hunt-euj.pages.dev (projeto Pages
poke-hunt, branch dev) e jogar-pokeinspiration.pages.dev (projeto jogar-pokeinspiration, main).
A produção antiga poke-hunt-euj.pages.dev só redireciona para a nova (index.html). O jogo fica fora do Google (meta robots noindex); quem aparece na busca é o site pokeinspiration.pages.dev. Ícones dos dois: node scripts/gerar-favicon.mjs. Configuração: [ambiente local](ambiente-local.md).
Build publicável: npm run build inclui copiar-assets; build:verificar não inclui arte.
Deploy normal é pelo CI. Acesso técnico a edge:publicar/db push não autoriza uso fora do fluxo.
Diagnóstico de crédito pode exigir fumaca-credito.mjs: ele escreve com conta de teste;
confirmar alvo e consultar suas opções antes de usar. Tela de login/HTTP 200 não prova hunt funcional.

Detalhes de incidentes: [operação histórica](../arquivo/2026-09-08/docs/11-operacao.md).
As alegações antigas de falta de workflow/proteção não descrevem o estado atual; consulte GitHub.
