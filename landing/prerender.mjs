import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { renderMarketingPages } = await vite.ssrLoadModule('/src/prerender.tsx')
  await writeFile(new URL('./dist/marketing-pages.json', import.meta.url), JSON.stringify(renderMarketingPages()))
} finally {
  await vite.close()
}
