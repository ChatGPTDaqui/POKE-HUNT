import { buildInfo } from './scripts/build-info.mts'
import { dadosGeradosComoJson, ehDadoGerado } from './scripts/dados-gerados-como-json.mts'
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin, Connect } from 'vite'
// `vitest/config` e nao `vite`: e ele que conhece a chave `test`.
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// A arte do jogo (~270MB: battle sprites, gen5ani, backgrounds, icones) vive
// em `assets/` na RAIZ do repo, fora de web/, e o codigo a referencia por
// caminho relativo (`assets/battle-sprites/...`, ver data/sprites.ts).
//
// Antes isso funcionava por uma JUNCAO do Windows em web/public/assets — o
// que quebrava de tres jeitos: so existe na maquina de quem a criou (some ao
// clonar), o git a segue e duplicaria 6.300 arquivos no repositorio, e no
// `vite build` o publicDir seria copiado inteiro pra dentro de dist/.
//
// Em vez disso, este plugin serve `/assets/*` direto da pasta original, tanto
// no dev server quanto no `vite preview`. Nada e copiado, nada depende de
// link de sistema de arquivos, e funciona igual em qualquer clone.
const GAME_ASSETS_DIR = path.resolve(import.meta.dirname, 'assets')

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
}

function gameAssetsMiddleware(): Connect.NextHandleFunction {
  return (req, res, next) => {
    const url = req.url || ''
    if (!url.startsWith('/assets/')) return next()

    // decodeURIComponent: varios arquivos tem espaco/acento no nome.
    let rel: string
    try {
      rel = decodeURIComponent(url.slice('/assets/'.length).split('?')[0])
    } catch {
      return next()
    }

    const filePath = path.join(GAME_ASSETS_DIR, rel)
    // Guarda de path traversal: o caminho resolvido precisa continuar dentro
    // de assets/ (mesma protecao do server.js do jogo vanilla).
    if (!filePath.startsWith(GAME_ASSETS_DIR)) {
      res.statusCode = 403
      return res.end('Forbidden')
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return next()

    res.setHeader('Content-Type', MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream')
    fs.createReadStream(filePath).pipe(res)
  }
}

function serveGameAssets(): Plugin {
  return {
    name: 'serve-game-assets',
    configureServer: (server) => {
      server.middlewares.use(gameAssetsMiddleware())
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(gameAssetsMiddleware())
    },
  }
}

// Os labs de VFX (lab-vfx.html), de batalha (lab-duelo.html) e a vitrine dos golpes (vitrine-golpes.html) entram no build SO no staging: o Cloudflare Pages
// define CF_PAGES_BRANCH com a branch que esta publicando, e a branch `dev` e a
// que vira dev.poke-hunt-euj.pages.dev. Lista de permissao, e nao "tudo menos
// main": build local, CI, preview de PR e producao ficam so com o jogo. O dono
// revisa os golpes no celular em /lab-vfx sem depender de sessao com `vite dev`.
const LAB_NO_BUILD = process.env.CF_PAGES_BRANCH === 'dev'

// https://vite.dev/config/
export default defineConfig({
  plugins: [buildInfo(), dadosGeradosComoJson(), react(), tailwindcss(), serveGameAssets()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  // Sem `environment` aqui de proposito: o padrao do Vitest ja e o ambiente
  // 'node', que serve pra quase todo teste deste projeto (motor e dado puro).
  // jsdom custa ~10x mais pra subir, entao so os testes de componente o pedem,
  // cada um no proprio arquivo com `// @vitest-environment jsdom`.
  test: {
    // `.claude/worktrees/*` sao worktrees do git de OUTRAS branches, criadas
    // por sessoes de agente. O vitest as varre por padrao e roda os testes
    // delas contra o codigo desta branch — resultado sem sentido (12 falhas
    // vindas de arquivos que nem estao nesta arvore) que esconde falha real.
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/**', 'authority/engine/**'],
    // Stubs das APIs de browser que o jsdom nao tem e que a HUD usa. Global de
    // proposito, e o motivo esta no proprio arquivo: um componente que passa a
    // usar `ResizeObserver` quebra os testes de QUEM O MONTA, que podem ser
    // arquivos sem nenhuma relacao com a mudanca (PH-190 quebrou PH-157 assim).
    // Custo em teste 'node': uma checagem de `in`.
    //
    // CAMINHO ABSOLUTO, e nao `./src/testes/...`. `authority/` NAO tem config de
    // vitest propria: rodar `cd authority && npx vitest run` (o que o CI faz)
    // sobe a arvore, acha ESTE arquivo e resolve o caminho relativo contra
    // `authority/` — onde `src/testes/` nao existe. Resultado no CI: as 6 suites
    // de authority falhando com "Cannot find module", sem nenhum teste rodar.
    // `import.meta.dirname` e o diretorio DESTA config, entao aponta pro arquivo
    // certo de onde quer que o vitest seja invocado.
    setupFiles: [path.resolve(import.meta.dirname, './src/testes/apiDoBrowserQueOJsdomNaoTem.ts')],
    // 15s, e nao os 5s padrao (PH-411). O que estourava os 5s NAO era logica
    // lenta: era `await import(...)` de modulo pesado escrito DENTRO do primeiro
    // caso de um arquivo. O modulo fica em cache depois da primeira vez, entao o
    // grafo inteiro cai no orcamento de quem chegou primeiro — e `import` e o
    // item mais caro da suite com folga (1.953s de uma corrida de 214s de
    // relogio, com os workers em paralelo).
    //
    // Ja aconteceu TRES vezes, em tres arquivos diferentes: `controller.test.ts`
    // (PH-322), `reordenarReservas.test.ts` (PH-404) e
    // `confirmacaoDaTrocaNoCliente.test.ts` (esta). Sao 20 arquivos com esse
    // formato hoje; remendar um por um significa redescobrir a causa do zero a
    // cada vez, sempre numa maquina ocupada, sempre parecendo falha de logica.
    //
    // 15s continua curto pra pegar teste travado de verdade — o caso mais lento
    // daqui faz menos de 2s de trabalho real — e nao substitui os `beforeAll` de
    // aquecimento das duas issues anteriores, que continuam protegendo o runner
    // do CI (mais lento e compartilhado). Timeout individual por caso continua
    // proibido: ele mascara logica lenta junto com import lento.
    testTimeout: 15000,
    // `threads` (worker_threads) e nao o padrao `forks` (um processo filho por
    // worker). O que domina a suite NAO e rodar teste: numa corrida cheia o
    // proprio vitest reporta `import` como o item mais caro com folga (578s
    // somados entre workers, contra 79s de `tests`). Thread compartilha o
    // processo, entao o custo de partida do runtime e do resolvedor de modulo e
    // pago uma vez por worker em vez de uma vez por processo.
    //
    // O que isso NAO muda: cada arquivo continua isolado (`isolate` fica no
    // padrao `true`), entao `vi.mock` e estado global de modulo seguem se
    // comportando igual. Desligar isolamento e outra conversa, mede -44% e
    // quebra 3 a 5 arquivos por vazamento entre eles (PH-457).
    pool: 'threads',
  },
  build: {
    // Por padrao o Vite emite os chunks em `dist/assets/`, que colidiria com
    // o `/assets/` da arte do jogo (mesmo prefixo de URL). Renomeado pra
    // `dist/build/` — assim `/assets/*` fica exclusivamente da arte, servida
    // pelo plugin acima (ou pelo servidor estatico em producao).
    assetsDir: 'build',
    // Os pedacos se chamam por um mapa no index.html, e nao pelo nome com hash
    // dentro do codigo: mudar um arquivo deixa de renomear (e rebaixar) todos os
    // que o importam.
    chunkImportMap: true,
    rolldownOptions: {
      ...(LAB_NO_BUILD
        ? { input: { main: path.resolve(import.meta.dirname, 'index.html'), labVfx: path.resolve(import.meta.dirname, 'lab-vfx.html'), labDuelo: path.resolve(import.meta.dirname, 'lab-duelo.html'), vitrineGolpes: path.resolve(import.meta.dirname, 'vitrine-golpes.html') } }
        : {}),
      // Tabelas geradas num chunk proprio (ver scripts/dados-gerados-como-json.mts):
      // mudam pouco, entao o navegador as mantem em cache entre deploys de codigo.
      output: { codeSplitting: { groups: [{ name: 'dados', test: (id: string) => ehDadoGerado(id) }] } },
    },
  },
})
