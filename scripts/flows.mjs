// Walks the four flows and the private note with the keyboard, and checks the
// promises the interface makes: privacy, undo, focus and announcements.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const URL_ = 'http://localhost:4178/#'
const server = await preview({ preview: { port: 4178 }, logLevel: 'error' })
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined })
let passed = 0
let failed = 0

async function test(name, fn, { width = 390, height = 844 } = {}) {
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await fn(page)
    assert.deepEqual(errors, [])
    passed++
    console.log(`ok   ${name}`)
  } catch (e) {
    failed++
    console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 8).join('\n     ')}`)
  }
  await page.close()
}

const go = async (p, r) => { await p.evaluate((x) => { location.hash = x }, r); await p.waitForTimeout(120) }
const text = (p) => p.locator('.main-col, .join-card').innerText()
const focusText = (p) => p.evaluate(() => (document.activeElement === document.body ? 'BODY' : document.activeElement.innerText || document.activeElement.id))
// Press Enter on a control after focusing it, the way a keyboard user would.
const press = async (p, name, role = 'button') => {
  const el = p.getByRole(role, { name }).locator('visible=true').first()
  await el.focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(120)
}
const lockAndSend = async (p) => {
  await press(p, /^Lock Mar/)
  await press(p, 'Lock dates and tell everyone')
  await press(p, /^Send Package/)
}

await test('Flow A: create a trip', async (p) => {
  await p.goto(`${URL_}/`)
  await press(p, 'Create a trip', 'link')
  for (let i = 0; i < 3; i++) await press(p, 'Continue')
  await press(p, 'Create trip')
  assert.match(p.url(), /#\/trip$/)
})

await test('Flow B: join, answer, and the organizer counts update', async (p) => {
  await p.goto(`${URL_}/join`)
  await p.fill('#name', '')
  await press(p, 'Join trip')
  assert.equal(await p.evaluate(() => document.activeElement.id), 'name')
  await p.fill('#name', 'Sam Lee')
  await press(p, 'Join trip')
  await p.getByRole('group', { name: /Window A/ }).getByLabel(/Can't do it/).check()
  await press(p, 'Submit and continue')
  await press(p, 'Save budget')
  await press(p, 'Finish')
  assert.match(await text(p), /You're all set/)
  await go(p, '/trip/dates')
  assert.match(await text(p), /2 free, 1 maybe, 1 can't go, 1 no reply/)
  await go(p, '/trip/travelers')
  assert.match(await text(p), /Sam Lee/)
})

await test('Budget: moving one category changes only that one and the total', async (p) => {
  await p.goto(`${URL_}/budget`)
  const amounts = () => p.locator('.breakdown__amount').allInnerTexts()
  const highs = async () => (await amounts()).map((t) => Number(t.split('–')[1].replace(',', '')))
  const total = async () => Number((await p.locator('.range-card__value').innerText()).match(/([\d,]+)$/)[1].replace(',', ''))
  const before = await highs()
  assert.equal(before.reduce((a, b) => a + b), await total())
  await p.getByRole('slider', { name: 'Flights' }).focus()
  for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowRight')
  const after = await highs()
  assert.equal(after[0], before[0] + 50)
  assert.deepEqual(after.slice(1), before.slice(1))
  assert.equal(after.reduce((a, b) => a + b), await total())
  await p.keyboard.press('End')
  assert.ok((await total()) <= 2500)
  for (const n of ['Flights', 'Accommodation per person, shared', 'Activities', 'Food & transit']) {
    await p.getByRole('slider', { name: n }).focus()
    await p.keyboard.press('Home')
  }
  assert.ok((await total()) >= 250)
  assert.equal((await highs()).reduce((a, b) => a + b), await total())
  await press(p, 'Reset to typical split')
  assert.equal(await focusText(p), 'Where it goes')
})

await test('Arrival: several times can be picked, and no preference clears them', async (p) => {
  await p.goto(`${URL_}/flight-preferences`)
  const box = (n) => p.getByRole('checkbox', { name: n })
  await box(/Afternoon/).focus()
  await p.keyboard.press('Space')
  assert.equal(await box(/Morning/).isChecked(), true)
  assert.match(await text(p), /Landing in BCN in the morning or afternoon/)
  await box(/No preference/).check()
  assert.equal(await box(/Morning/).isChecked(), false)
  assert.match(await text(p), /Landing in BCN at any time/)
  await box(/Evening/).check()
  assert.equal(await box(/No preference/).isChecked(), false)
})

await test('Flow C: lock, send Package B, approve, and every screen agrees', async (p) => {
  await p.goto(`${URL_}/trip/dates`)
  await press(p, /^Lock Mar/)
  assert.equal(await focusText(p), 'Keep voting open')
  await press(p, 'Lock dates and tell everyone')
  await p.getByRole('radio', { name: /Package B/ }).check()
  await press(p, 'Send Package B to the group')
  assert.match(await focusText(p), /Package B is with the group/)
  await go(p, '/trip')
  assert.match(await text(p), /approved Package B/)
  await go(p, '/approve')
  assert.match(await text(p), /Alex picked Package B/)
  await press(p, 'Approve this flight')
  await press(p, /^Approve for/)
  assert.equal(await focusText(p), 'You approved this flight')
  await go(p, '/trip/flights')
  await p.getByRole('radio', { name: /Package A/ }).check()
  await press(p, 'Send Package A to the group')
  await go(p, '/approve')
  assert.doesNotMatch(await text(p), /You approved this flight/)
})

await test('Flow D: overview always offers one next step', async (p) => {
  await p.goto(`${URL_}/trip`)
  assert.equal(await p.locator('#main .btn--primary:visible').count(), 1)
})

await test('Organizer never sees a price, a budget hint or a route', async (p) => {
  await p.goto(`${URL_}/trip/dates`)
  const seen = [await text(p)]
  await lockAndSend(p)
  for (let i = 0; i < 3; i++) await press(p, /See arrival times/)
  seen.push(await text(p))
  for (const r of ['/trip/flights', '/trip', '/trip/travelers', '/trip/dates']) { await go(p, r); seen.push(await text(p)) }
  assert.doesNotMatch(seen.join(' '), /\$\d|over (their )?budget|budget ceiling|AUS|LHR|MAD|Iberia|British Airways/)
})

await test('Approval can be undone for 10 minutes, then not', async (p) => {
  await p.clock.install()
  await p.goto(`${URL_}/approve`)
  const click = async (n) => { await p.getByRole('button', { name: n }).first().click(); await p.clock.runFor(200) }
  await click('Approve this flight')
  await click(/^Approve for/)
  await p.clock.runFor(9 * 60000)
  assert.equal(await p.locator('#main').getByRole('button', { name: 'Undo' }).count(), 1)
  await p.clock.runFor(70000)
  assert.equal(await p.locator('#main').getByRole('button', { name: 'Undo' }).count(), 0)
})

await test('Private note: anonymous, organizer only, keep the package', async (p) => {
  await p.goto(`${URL_}/trip/dates`)
  await lockAndSend(p)
  await go(p, '/approve')
  await press(p, "This doesn't work for me")
  assert.equal(await p.evaluate(() => document.querySelector('[role=dialog]').contains(document.activeElement)), true)
  for (let i = 0; i < 12; i++) {
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(() => document.querySelector('[role=dialog]').contains(document.activeElement)), true, 'focus left the dialog')
  }
  await p.keyboard.press('Escape')
  await p.waitForTimeout(60)
  assert.equal(await focusText(p), "This doesn't work for me")
  await press(p, "This doesn't work for me")
  await p.fill('#cf-note', 'I could do the week after.')
  const promised = await p.locator('.concern-preview .strong').innerText()
  await press(p, 'Tell Alex privately')
  assert.equal(await focusText(p), 'Alex has your note')
  assert.match(await p.locator('.toast-region').innerText(), /Sent to Alex privately/)
  // There is a way out, and a way back in.
  await press(p, 'Done', 'link')
  assert.match(p.url(), /#\/$/)
  await press(p, /Alex is deciding/, 'link')
  assert.equal(await p.locator('h1').innerText(), 'Alex has your note')
  await go(p, '/trip')
  assert.match(await text(p), /One traveler can't make/)
  assert.doesNotMatch(await p.locator('.next').innerText(), /Marcus/)
  assert.doesNotMatch(await p.locator('.activity li').first().innerText(), /Marcus/)
  await press(p, 'Decide privately', 'link')
  assert.equal(`${await p.locator('h1').innerText()}.`, promised)
  assert.match(await text(p), /I could do the week after/)
  assert.doesNotMatch(await p.locator('.main-col').innerText(), /Marcus/)
  await press(p, 'Keep Package A')
  assert.match(await focusText(p), /Package A is with the group/)
  await go(p, '/approve')
  assert.match(await text(p), /Alex is keeping Mar/)
  assert.equal(await p.getByRole('button', { name: 'Approve this flight' }).count(), 1)
})

await test('Private note: explore other dates, nothing moves until locked', async (p) => {
  await p.goto(`${URL_}/trip/dates`)
  await lockAndSend(p)
  await go(p, '/approve')
  await press(p, "This doesn't work for me")
  await press(p, 'Tell Alex privately')
  await go(p, '/trip/flights')
  await press(p, 'Compare dates')
  assert.equal(await p.locator('h1').innerText(), 'Compare other dates')
  assert.equal(await p.getByRole('radio').count(), 2)
  await go(p, '/join')
  assert.match(await text(p), /Mar\s14\s–.?\s21/)
  await go(p, '/trip/dates')
  await press(p, /^Move to/)
  await press(p, 'Move the trip')
  assert.match(await text(p), /For Mar\s21\s–.?\s28/)
  await go(p, '/approve')
  assert.match(await text(p), /Alex is choosing/)
})

await test('Private note: update dates, then take it back', async (p) => {
  await p.goto(`${URL_}/approve`)
  await press(p, "This doesn't work for me")
  await press(p, 'Tell Alex privately')
  await press(p, /^Update/, 'link')
  const a = p.getByRole('group', { name: /Window A/ })
  assert.equal(await a.getByLabel(/Can't do it/).isChecked(), true)
  await p.getByRole('group', { name: /Window B/ }).getByLabel(/Yes, I'm free/).check()
  await press(p, 'Save and go back')
  assert.equal(await p.locator('h1').innerText(), 'Alex has your note')
  await press(p, 'Take it back')
  assert.equal(await focusText(p), 'Your flight to Barcelona')
  assert.equal(await p.getByRole('button', { name: 'Approve this flight' }).count(), 1)
  await go(p, '/availability')
  assert.equal(await a.getByLabel(/Yes, I'm free/).isChecked(), true)
  await go(p, '/approve')
  await press(p, 'Exit', 'link')
  assert.match(p.url(), /#\/$/)
})

await test('Name is shared only when the traveler turns it on', async (p) => {
  await p.goto(`${URL_}/approve`)
  await press(p, "This doesn't work for me")
  const sw = p.getByRole('switch', { name: 'Include my name' })
  assert.equal(await sw.getAttribute('aria-checked'), 'false')
  await sw.focus()
  await p.keyboard.press('Space')
  await press(p, 'Tell Alex privately')
  await go(p, '/trip/flights')
  assert.match(await p.locator('h1').innerText(), /^Marcus can't make/)
})

await test('Skip link stays on the page', async (p) => {
  await p.goto(`${URL_}/trip/dates`)
  await p.locator('h1').waitFor()
  await p.keyboard.press('Tab')
  assert.equal(await focusText(p), 'Skip to content')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(60)
  assert.match(p.url(), /trip\/dates$/)
  assert.equal(await p.evaluate(() => document.activeElement.id), 'main')
})

await test('Nudge shows an editable preview before sending', async (p) => {
  await p.goto(`${URL_}/trip/travelers`)
  await press(p, 'Nudge them')
  await p.fill('#nudge-msg', 'Hi, quick reminder!')
  await press(p, 'Send nudge')
  assert.match(await p.locator('.toast-region').innerText(), /Nudge sent/)
  assert.notEqual(await focusText(p), 'BODY')
})

for (const height of [749, 664]) {
  await test(`Join card fits a ${height} px tall window`, async (p) => {
    await p.goto(`${URL_}/join`)
    assert.ok((await p.evaluate(() => document.documentElement.scrollHeight)) <= height)
  }, { width: height === 749 ? 1224 : 390, height })
}

await browser.close()
await server.close()
console.log(`${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
