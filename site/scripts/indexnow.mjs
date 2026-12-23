// Avisa Bing, Yandex e outros buscadores do IndexNow (que alimentam DuckDuckGo e
// Copilot) quais páginas existem. O Google não participa. Roda depois do deploy,
// por .github/workflows/indexnow.yml, e só com o que está no sitemap publicado.
// A chave é pública de propósito: ela prova a posse do site pelo arquivo .txt.
const SITE = 'https://pokeinspiration.pages.dev'
const CHAVE = '7c1f4e0b9a5d42e68f3b6d0c2a91e57d'

const prova = await fetch(`${SITE}/${CHAVE}.txt`)
if (!prova.ok || (await prova.text()).trim() !== CHAVE) throw new Error('Arquivo da chave ainda não está publicado')
const xml = await (await fetch(`${SITE}/sitemap.xml`)).text()
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
if (urlList.length < 10) throw new Error(`sitemap.xml com só ${urlList.length} páginas`)
const r = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE).host, key: CHAVE, keyLocation: `${SITE}/${CHAVE}.txt`, urlList }),
})
if (!r.ok) throw new Error(`IndexNow respondeu ${r.status}: ${await r.text()}`)
console.log(`${urlList.length} páginas enviadas (HTTP ${r.status})`)
