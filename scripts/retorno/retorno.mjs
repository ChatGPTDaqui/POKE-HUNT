// Retorno de jogadores parados (docs/planos/2026-12-26-retorno-de-jogadores.md).
// NAO envia nada: o e-mail sai a mao pelo Gmail do jogo, com o lote aprovado.
//   node scripts/retorno/retorno.mjs lista
//   node scripts/retorno/retorno.mjs registrar <faixa> <email> [email...]   (depois de enviar)
//   node scripts/retorno/retorno.mjs sair <email>                          (respondeu SAIR)
// A saida tem e-mail de jogador: nao redirecionar para arquivo do repositorio.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { textoDoEmail } from './textos.mjs'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const env = Object.fromEntries(readFileSync(path.join(RAIZ, '.env'), 'utf8').split(/\r?\n/)
  .filter((l) => l && !l.startsWith('#') && l.includes('='))
  .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))

async function rest(caminho, corpo, prefer) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${caminho}`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}),
    },
    body: JSON.stringify(corpo),
  })
  if (!r.ok) throw new Error(`${caminho}: ${r.status} ${await r.text()}`)
  const texto = await r.text()
  return texto ? JSON.parse(texto) : null
}

const [comando, ...args] = process.argv.slice(2)
const lista = () => rest('rpc/lista_de_retorno', {})
const idDe = (contas, email) => {
  const c = contas.find((x) => x.email.toLowerCase() === email.toLowerCase())
  if (!c) throw new Error(`fora da lista: ${email}`)
  return c
}

if (comando === 'lista') {
  const contas = await lista()
  for (const faixa of ['1d', '7d', '30d']) {
    const doGrupo = contas.filter((c) => c.faixa === faixa)
    console.log(`\n== ${faixa}: ${doGrupo.length}`)
    for (const c of doGrupo) console.log(`${c.email}\t${c.nick}\t${c.visto_em.slice(0, 10)}`)
    if (doGrupo.length) {
      const { assunto, corpo } = textoDoEmail(faixa, doGrupo[0].nick)
      console.log(`\n--- assunto: ${assunto}\n${corpo}`)
    }
  }
} else if (comando === 'registrar') {
  const [faixa, ...emails] = args
  const contas = await lista()
  const linhas = emails.map((e) => {
    const c = idDe(contas, e)
    if (c.faixa !== faixa) throw new Error(`${e} esta na faixa ${c.faixa}, nao ${faixa}`)
    return { user_id: c.user_id, faixa }
  })
  await rest('retorno_contatos', linhas, 'return=minimal')
  console.log(`registrados: ${linhas.length}`)
} else if (comando === 'sair') {
  // Quem pede para sair pode ja estar fora da lista: procura no Auth.
  let achado = null
  for (let page = 1; !achado; page++) {
    const r = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`, {
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    })
    if (!r.ok) throw new Error(`auth: ${r.status}`)
    const { users } = await r.json()
    if (!users.length) break
    achado = users.find((u) => u.email?.toLowerCase() === args[0]?.toLowerCase()) ?? null
  }
  if (!achado) throw new Error('conta nao encontrada')
  await rest('retorno_saida', { user_id: achado.id }, 'return=minimal,resolution=ignore-duplicates')
  console.log('registrado: nao recebe mais')
} else {
  console.log('uso: lista | registrar <faixa> <email...> | sair <email>')
}
