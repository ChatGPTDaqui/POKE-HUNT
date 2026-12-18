// Build que também reprova texto da Wiki/Dicas sem tradução em inglês ou espanhol.
import { spawnSync } from 'node:child_process'
const r = spawnSync('npx astro build', { stdio: 'inherit', shell: true, env: { ...process.env, SITE_ESTRITO: '1' } })
process.exit(r.status ?? 1)
