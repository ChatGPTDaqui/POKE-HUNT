# Site de apresentação (Astro)

Páginas estáticas PT-BR (raiz), EN (`/en/`) e ES (`/es/`) que apresentam o jogo para buscadores.
O jogo continua no app da raiz do repositório; aqui só há links para ele.

- Endereços: `src/config.mjs`. Pares de idioma e menu: `src/i18n.mjs`.
- Novidades lê `src/data/patchNotes.ts` do jogo no build.
- Wiki e Dicas são escritas uma vez, em português (`src/pages/wiki`, `src/pages/dicas`). O build
  traduz cada bloco por `src/traducao/en.ts` e `es.ts` (chave = o texto em PT, número vira `#`) e,
  na falta, pelo dicionário do jogo. Endereços por idioma: `src/rotas.ts`.
- Mudou texto da Wiki ou das Dicas: rode `npm --prefix site run conferir`. Ele reprova e lista o que
  ficou sem tradução. O build normal só avisa, mas reprova canonical errado, hreflang sem volta e
  link interno quebrado.
- Uma página por tipo elemental (`src/pages/wiki/tipos/[tipo].astro`), escrita nos três idiomas no
  próprio arquivo e entregue pelo slot `pronto` do `WikiLayout`.
- `.github/workflows/indexnow.yml` avisa Bing e outros buscadores depois de cada promoção que muda
  `site/`. O Google não participa: lá, só sitemap e Search Console.
- Assistentes de IA: `src/pages/llms.txt.ts` resume o jogo e `src/pages/dicas/melhores-jogos-idle-de-pokemon.astro`
  compara com outros jogos. Ao mudar um fato do comparativo, confira os sites oficiais e atualize a data.
- Local: `npm --prefix site install` e `npm --prefix site run dev` (porta 4321).

## Publicação (Cloudflare Pages, projeto próprio)

Projeto `pokeinspiration`, ligado a este repositório:

| Campo | Valor |
|---|---|
| Production branch | `main` |
| Root directory | `site` |
| Build command | `npm ci && npm run build` |
| Build output directory | `dist` |

Node vem de `site/.node-version`. O projeto reconstrói quando `site/*` ou `src/*` muda: a Wiki
(`site/src/wiki/dados.ts`) lê os dados do jogo no build. Esses módulos não podem importar pacote
npm, porque o Pages instala só as dependências de `site/`.

Pendência: Astro está no 5.x porque o 7.x exige Node ≥ 22.23.4. As vulnerabilidades
do `npm audit` atingem SSR, endpoint de imagem e servidor de dev, que este site
estático não usa. Subir para o 7.x junto com o Node.
