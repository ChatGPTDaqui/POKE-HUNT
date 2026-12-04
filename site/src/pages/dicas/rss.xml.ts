// Feed RSS das Dicas (/dicas/rss.xml), montado à mão para não somar dependência.
import { POSTS } from '../../blog/posts'
import { SITE_URL } from '../../config.mjs'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function GET() {
  const itens = [...POSTS]
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((p) => {
      const url = new URL(`/dicas/${p.slug}/`, SITE_URL).href
      return `    <item>
      <title>${esc(p.titulo)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(`${p.data}T12:00:00Z`).toUTCString()}</pubDate>
      <description>${esc(p.descricao)}</description>
    </item>`
    })
    .join('\n')
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Dicas do Poke Inspiration</title>
    <link>${SITE_URL}/dicas/</link>
    <atom:link href="${SITE_URL}/dicas/rss.xml" rel="self" type="application/rss+xml" />
    <description>Guias e tutoriais do Poke Inspiration, o jogo idle de captura e batalha.</description>
    <language>pt-BR</language>
${itens}
  </channel>
</rss>
`
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })
}
