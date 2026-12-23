// Site de apresentação do jogo. Fica separado do app (raiz do repo) porque o
// app é uma SPA que o buscador lê mal; aqui tudo sai como HTML pronto no build.
// Publicado num projeto Cloudflare Pages próprio (raiz do build: site/).
import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { SITE_URL } from './src/config.mjs'

// Um /sitemap.xml simples (urlset direto) ao lado do
// sitemap-index.xml do @astrojs/sitemap. Desde 22/11/2026 o Search Console
// mostra "Não foi possível buscar o sitemap" para o índice e o sitemap-0, sem
// nunca lê-los, embora os dois respondam 200 com application/xml. Este é o
// endereço que fica cadastrado no Search Console e no robots.txt.
function sitemapSimples() {
  return {
    name: 'sitemap-simples',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const pasta = fileURLToPath(dir)
        const fonte = readFileSync(`${pasta}/sitemap-0.xml`, 'utf8')
        const locs = [...fonte.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
        if (locs.length < 10) throw new Error(`sitemap-0.xml com só ${locs.length} páginas`)
        // Sem lastmod: a data do build em todas as páginas seria falsa, e o Google
        // passa a ignorar o campo.
        const xml =
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          locs.map((l) => `  <url><loc>${l}</loc></url>`).join('\n') +
          '\n</urlset>\n'
        writeFileSync(`${pasta}/sitemap.xml`, xml)
      },
    },
  }
}

// Confere o site pronto. Reprova o build se uma página não apontar o canonical
// para si mesma (até 18/12/2026 toda a Wiki e as Dicas apontavam para o índice,
// e o Google só indexava a inicial), se um hreflang não for recíproco ou se
// houver link interno quebrado. Texto sem tradução só avisa, para uma mudança
// do jogo não travar a publicação; com SITE_ESTRITO=1 (`npm run conferir`) reprova.
function conferirSite() {
  return {
    name: 'conferir-site',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const pasta = fileURLToPath(dir)
        const locs = [...readFileSync(`${pasta}/sitemap-0.xml`, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
        const erros = []
        const alternativas = new Map()
        for (const loc of locs) {
          const html = readFileSync(`${pasta}${new URL(loc).pathname}index.html`, 'utf8')
          const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1]
          if (canonical !== loc) erros.push(`${loc}: canonical aponta para ${canonical}`)
          alternativas.set(loc, [...html.matchAll(/hreflang="([^"]+)" href="(https[^"]+)"/g)].map((m) => m[2]))
          for (const [, h] of html.matchAll(/href="(\/[^"?#]*)/g)) {
            if (!existsSync(`${pasta}${h}${h.endsWith('/') ? 'index.html' : ''}`)) erros.push(`${loc}: link quebrado ${h}`)
          }
        }
        for (const [loc, outras] of alternativas) {
          for (const o of outras) if (!alternativas.get(o)?.includes(loc)) erros.push(`${loc}: hreflang sem volta em ${o}`)
        }
        if (erros.length) throw new Error(`Site com ${erros.length} problema(s):\n${erros.join('\n')}`)
        const faltas = [...(globalThis.__faltasDeTraducao ?? [])].sort()
        if (faltas.length) {
          const texto = `${faltas.length} texto(s) sem tradução em src/traducao:\n${faltas.join('\n')}`
          if (process.env.SITE_ESTRITO) throw new Error(texto)
          logger.warn(texto)
        }
        logger.info(`${locs.length} páginas conferidas`)
      },
    },
  }
}

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'always',
  // PT-BR na raiz (público principal), inglês em /en/. Sem o roteamento i18n
  // do Astro: são poucas páginas, e cada uma declara o par no outro idioma
  // (hreflang) pelo layout.
  // O hreflang já está no <head> de cada página. A opção i18n do sitemap
  // pareia por caminho igual (/x/ com /en/x/) e as slugs aqui diferem.
  integrations: [sitemap(), sitemapSimples(), conferirSite()],
  vite: {
    // A Wiki lê os dados do próprio jogo (src/data, src/core) no build, com o
    // mesmo alias "@" do app. Esses módulos não podem importar pacote npm: o
    // Pages instala só as dependências de site/ (ver site/src/wiki/dados.ts).
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  },
})
