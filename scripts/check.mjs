// Regression check: every screen at desktop, 390 px and 320 px.
// Fails on WCAG A/AA violations (axe), sideways scroll, targets under 44 px,
// or missing headings. Run `npm run build` first, then `npm run check`.
// Set CHROME_PATH to use a browser you already have installed.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'

const ROUTES = ['/', '/new/basics', '/new/dates', '/new/travelers', '/new/tools', '/join', '/availability', '/budget', '/flight-preferences', '/approve', '/trip', '/trip/travelers', '/trip/dates', '/trip/flights', '/screens']
const STATES = process.argv.includes('--states') ? ['', 'loading', 'error', 'empty', 'success'] : ['']
const SIZES = [[1224, 749], [390, 844], [320, 640]]
const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')

const server = await preview({ preview: { port: 4179 }, logLevel: 'error' })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
const problems = []
let checked = 0

for (const [width, height] of SIZES) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  page.on('pageerror', (e) => problems.push(`${width} page error: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('ERR_') && problems.push(`${width} console: ${m.text().slice(0, 160)}`))
  await page.goto('http://localhost:4179/')
  await page.evaluate(axe)
  for (const route of ROUTES) {
    for (const state of route === '/screens' ? [''] : STATES) {
      const at = state ? `${route}?state=${state}` : route
      await page.evaluate((r) => { location.hash = r }, at)
      await page.waitForTimeout(80)
      const found = await page.evaluate(async () => {
        const out = []
        const over = document.documentElement.scrollWidth - innerWidth
        if (over > 0) out.push(`scrolls sideways by ${over}px`)
        if (document.querySelectorAll('h1').length !== 1) out.push(`${document.querySelectorAll('h1').length} h1 elements`)
        for (const el of document.querySelectorAll('a, button, input, select, textarea')) {
          // Links inside a sentence are exempt (WCAG 2.5.8), and a label counts as part of its input.
          const inSentence = el.tagName === 'A' && el.closest('p') && el.closest('p').textContent.trim() !== el.textContent.trim()
          if (inSentence || el.classList.contains('skip-link')) continue
          const r = (el.closest('label') || el).getBoundingClientRect()
          // Controls can keep a small look with a larger ::before hit area.
          const hit = getComputedStyle(el, '::before')
          const w = Math.max(r.width, parseFloat(hit.width) || 0)
          const h = Math.max(r.height, parseFloat(hit.height) || 0)
          if (r.width && (w < 43.5 || h < 43.5)) out.push(`small target ${Math.round(w)}x${Math.round(h)}: ${el.className || el.tagName}`)
        }
        const res = await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })
        res.violations.forEach((v) => out.push(`${v.id} x${v.nodes.length}: ${v.nodes[0].target}`))
        return [...new Set(out)]
      })
      found.forEach((f) => problems.push(`${width} ${at}: ${f}`))
      checked++
    }
  }
  await page.close()
}
await browser.close()
await server.close()
console.log(problems.length ? problems.join('\n') : 'No problems found.')
console.log(`${checked} screens checked, ${problems.length} problem(s).`)
process.exit(problems.length ? 1 : 0)
