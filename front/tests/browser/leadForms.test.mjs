import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../../.output/public/', import.meta.url))
const require = createRequire(new URL('../../../tg_bot/package.json', import.meta.url))
const nodemailer = require('nodemailer')
const mail = []
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }

// This transport is installed before importing the API. Tests cannot contact SMTP.
nodemailer.createTransport = () => ({ sendMail: async message => {
  mail.push(message)
  return { messageId: `test-${mail.length}`, accepted: ['sales@e-systems.su', 'inbox@e-systems.su'], rejected: [] }
} })
process.env.SMTP_USER = 'test@example.test'
process.env.SMTP_PASS = 'test-only'
process.env.EMAIL_TO = 'sales@e-systems.su'
process.env.EMAIL_CC = 'inbox@e-systems.su'

let app
let requestNumber = 0
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname.startsWith('/api/')) {
    // Each test attempt models a distinct visitor, below the production rate limit.
    req.headers['x-forwarded-for'] = `192.0.2.${++requestNumber}`
    return app(req, res)
  }
  try {
    let path = join(root, decodeURIComponent(url.pathname))
    if ((await stat(path)).isDirectory()) path = join(path, 'index.html')
    const data = await readFile(path)
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
})

const campaign = {
  utm_source: 'yandexdirect', utm_medium: 'cpc', utm_campaign: '712977221',
  utm_content: '17786149843', utm_term: 'ГНБ + область & <тест>', yclid: 'test-click-123',
}
async function visitFromCampaign(page, base, destination) {
  // Campaign attribution survives navigation between Nuxt service pages.
  const landing = destination.startsWith('/services/ups') ? '/' : '/services/ups/'
  await page.goto(base + landing + '?' + new URLSearchParams(campaign), { waitUntil: 'networkidle' })
  await page.goto(base + destination, { waitUntil: 'networkidle' })
  // Submission must also work if the address bar no longer contains the tags.
  await page.evaluate(() => history.replaceState(history.state, '', location.pathname))
}
function assertCampaignEmail(message) {
  for (const [key, value] of Object.entries(campaign)) {
    assert.ok(message.text.includes(`${key}: ${value}`), `${key} must reach the text email`)
    assert.ok(message.html.includes(key), `${key} must reach the HTML email`)
  }
  assert.ok(message.html.includes('ГНБ + область &amp; &lt;тест&gt;'))
}

const check = locator => locator.evaluate(element => element.click())
const leadLocation = 'Новосибирск, Новосибирская область <тест> & район'
const leadEmail = 'request+dgu-ups@example.test'
async function selectCallbackPreferences(form, custom = false) {
  assert.equal(await form.locator('[name=allowNonWorkingDays]').isChecked(), false)
  await form.locator('[name=callbackTimeSlot]').selectOption('12:00–15:00')
  if (custom) {
    await form.locator('[name=callbackTimeSlot]').selectOption('custom')
    await form.locator('[name=callbackTimeCustom]').fill('с 10:00 до 18:00')
    await form.locator('[name=allowNonWorkingDays]').check()
  }
}
async function enterContact(form, names) {
  await form.locator(`[name=${names.name}]`).fill('Тестовая заявка')
  await form.locator(`[name=${names.phone}]`).fill('79990000000')
  for (const name of names.consent) await check(form.locator(`[name=${name}]`))
}

async function selectApplicant(form, type) {
  const email = form.locator('[name=email]')
  const applicant = form.locator('[name=applicantType]')
  const inn = form.locator('[name=inn]')
  assert.equal(await email.isVisible(), true)
  assert.equal(await email.getAttribute('type'), 'email')
  assert.equal(await email.getAttribute('maxlength'), '254')
  assert.equal(await email.getAttribute('required'), null)
  assert.equal(await applicant.inputValue(), 'individual')
  assert.equal(await inn.count(), 0)
  await applicant.selectOption(type)
  await inn.waitFor()
  assert.notEqual(await inn.getAttribute('required'), null)
  assert.equal(await inn.getAttribute('maxlength'), type === 'company' ? '10' : '12')
  return type === 'company' ? '0123456789' : '012345678901'
}

const cases = [
  { name: 'ГНБ: форма в контактах', path: '/services/hdd', form: '[data-contact-form]', button: '.contacts__submit', error: '[data-submit-error]', success: '[data-contact-done]', names: { name: 'ctname', phone: 'ctphone', consent: ['ctconsent', 'ctprivacy'] } },
  { name: 'ГНБ: обратный звонок', path: '/services/hdd', opener: '[data-callback-open]', form: '[data-callback-form]', button: '.modal__submit', error: '[data-submit-error]', success: '[data-callback-done]', names: { name: 'cbname', phone: 'cbphone', consent: ['cbconsent', 'cbprivacy'] } },
  { name: 'ГНБ: опрос', path: '/services/hdd', form: '[data-quiz] form', quiz: 'hdd', button: '[data-next]', error: '[data-msg-out]', success: '[data-result].is-active', names: { name: 'name', phone: 'phone', consent: ['consent', 'privacy'] } },
  { name: 'ИБП: форма в контактах', path: '/services/ups', form: '[data-contact-form]', button: '.contacts__submit', error: '[data-contact-error]', success: '[data-contact-done]', names: { name: 'ctname', phone: 'ctphone', consent: ['ctconsent', 'ctprivacy'] } },
  { name: 'ИБП: обратный звонок', path: '/services/ups', opener: '[data-callback-open]', form: '[data-modal-form]', button: '[data-modal-submit]', error: '[data-modal-error]', success: '[data-modal-form].is-sent', names: { name: 'name', phone: 'phone', consent: ['consent', 'policy'] } },
  { name: 'ИБП: опрос', path: '/services/ups', form: '[data-quiz-form]', quiz: 'ups', button: '[data-quiz-next]', error: '[data-quiz-error]', success: '[data-quiz-done]', names: { name: 'name', phone: 'phone', consent: ['consent', 'policy'] } },
  { name: 'ДГУ: форма в контактах', path: '/services/dgu', form: '[data-contact-form]', button: '.contacts__submit', error: '[data-contact-error]', success: '[data-contact-done]', names: { name: 'ctname', phone: 'ctphone', consent: ['ctconsent', 'ctprivacy'] } },
  { name: 'ДГУ: обратный звонок', path: '/services/dgu', opener: '[data-callback-open]', form: '[data-modal-form]', button: '[data-modal-submit]', error: '[data-modal-error]', success: '[data-modal-form].is-sent', names: { name: 'name', phone: 'phone', consent: ['consent', 'policy'] } },
  { name: 'ДГУ: опрос', path: '/services/dgu', form: '[data-quiz-form]', quiz: 'dgu', questions: 5, button: '[data-quiz-next]', error: '[data-quiz-error]', success: '[data-quiz-done]', names: { name: 'name', phone: 'phone', consent: ['consent', 'policy'] } },
]

test('landing forms send validated leads and never report an unacknowledged submission as successful', async t => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  process.env.ALLOWED_ORIGINS = base
  app = require('./src/server.js').app
  let browser
  try {
    browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, headless: true })
    for (const item of cases) {
      await t.test(item.name, async () => {
        const context = await browser.newContext({ reducedMotion: 'reduce' })
        const page = await context.newPage()
        const errors = []
        page.on('pageerror', error => errors.push(error.message))
        let mode = 'error'
        const payloads = []
        await context.route('**/*', async route => {
          const url = new URL(route.request().url())
          if (url.origin !== base) return route.fulfill({ status: 200, body: '' })
          if (url.pathname === '/api/lead') {
            payloads.push(route.request().postDataJSON())
            if (mode === 'error') return route.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false,"error":"email_send_failed"}' })
            if (mode === 'unacknowledged') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false}' })
          }
          return route.continue()
        })
        try {
          await visitFromCampaign(page, base, item.path)
          assert.equal(await page.locator(item.success).isVisible(), false, 'success must start hidden')
          if (item.opener) await page.locator(item.opener).first().click()
          const form = page.locator(item.form)
          if (item.quiz) {
            for (let i = 0; i < (item.questions || 4); i++) {
              const step = item.quiz === 'hdd' ? page.locator('[data-step].is-active') : page.locator('.qstep:visible')
              await check(step.locator('label:visible').locator('input[type=radio], input[type=checkbox]').first())
              await page.locator(item.button).click()
            }
          }
          await enterContact(form, item.names)
          await selectCallbackPreferences(form, Boolean(item.quiz))
          const isDguOrUps = /\/services\/(dgu|ups)$/.test(item.path)
          if (isDguOrUps) {
            const location = form.locator('[name=location]')
            assert.equal(await location.isVisible(), true)
            assert.equal(await location.getAttribute('required'), null)
            assert.equal(await location.getAttribute('maxlength'), '200')
            await location.fill('  ' + leadLocation + '  ')
          }
          if (item.quiz === 'hdd') await form.locator('[name=address]').fill('Тестовый адрес объекта')
          const button = page.locator(item.button)
          const error = item.quiz ? page.locator(item.error) : form.locator(item.error)
          const email = form.locator('input[name=email]')
          const includeEmail = isDguOrUps && !item.quiz
          const applicantType = item.quiz ? 'entrepreneur' : 'company'
          const inn = await selectApplicant(form, applicantType)
          await button.click()
          await error.filter({ hasText: 'Укажите ИНН' }).waitFor()
          assert.equal(payloads.length, 0, 'an application with a missing INN must stay in the browser')
          await form.locator('[name=inn]').fill(inn)
          await email.fill('request@example')
          await button.click()
          await error.filter({ hasText: 'Проверьте адрес электронной почты' }).waitFor()
          assert.equal(payloads.length, 0, 'a nonempty invalid email must block submission')
          await email.fill(includeEmail ? '  ' + leadEmail + '  ' : '')
          await button.click()
          await error.filter({ hasText: /Не (получилось|удалось)/ }).waitFor()
          assert.equal(payloads.length, 1)
          assert.equal(await page.locator(item.success).isVisible(), false)
          assert.equal(await button.isEnabled(), true)
          assert.equal(await form.locator(`[name=${item.names.name}]`).inputValue(), 'Тестовая заявка')
          if (isDguOrUps) {
            assert.equal(await form.locator('[name=location]').inputValue(), leadLocation)
          }
          assert.equal(await email.inputValue(), includeEmail ? leadEmail : '')

          mode = 'unacknowledged'
          // An empty optional location must still reach the submission handler.
          if (isDguOrUps) await form.locator('[name=location]').fill('')
          await button.click()
          await page.waitForFunction(selector => !document.querySelector(selector).disabled, item.button)
          assert.equal(payloads.length, 2)
          assert.equal(await page.locator(item.success).isVisible(), false)
          if (isDguOrUps) assert.equal(payloads.at(-1).location, '')

          mode = 'success'
          if (isDguOrUps) await form.locator('[name=location]').fill(leadLocation)
          const before = mail.length
          await button.click()
          await page.locator(item.success).waitFor({ state: 'visible' })
          assert.equal(payloads.length, 3)
          assert.equal(mail.length, before + 1)
          assert.equal(mail.at(-1).to, 'sales@e-systems.su')
          assertCampaignEmail(mail.at(-1))
          assert.ok(mail.at(-1).text.includes('Тестовая заявка'))
          const payload = payloads.at(-1)
          assert.deepEqual(payload.attribution, campaign)
          assert.equal(payload.consent, true)
          assert.equal(payload.consentVersion, '2026-11-30')
          assert.equal(payload.contact, '+7 (999)-000-00-00')
          assert.equal(payload.applicantType, applicantType)
          assert.equal(payload.inn, inn)
          assert.ok(mail.at(-1).text.includes(inn))
          if (isDguOrUps) {
            assert.equal(payload.location, leadLocation)
            assert.ok(mail.at(-1).text.includes('Город и регион: ' + leadLocation))
            assert.ok(mail.at(-1).html.includes('Новосибирск, Новосибирская область &lt;тест&gt; &amp; район'))
          }
          assert.equal(payload.email, includeEmail ? leadEmail : undefined)
          if (includeEmail) {
            assert.ok(mail.at(-1).text.includes('Email для обратной связи: ' + leadEmail))
            assert.ok(mail.at(-1).html.includes(leadEmail))
          }
          assert.deepEqual(payload.callbackPreferences, { time: item.quiz ? 'с 10:00 до 18:00' : '12:00–15:00', allowNonWorkingDays: Boolean(item.quiz) })
          assert.ok(mail.at(-1).text.includes(payload.callbackPreferences.time))
          assert.ok(mail.at(-1).text.includes(item.quiz ? 'Разрешены клиентом' : 'Не звонить — только рабочие дни'))
          if (item.quiz) assert.ok(payload.answers.length >= 4)
          if (item.quiz === 'dgu') {
            assert.equal(payload.service, 'Опрос по ДГУ')
            assert.deepEqual(payload.answers.map(answer => answer.label), [
              'Направление', 'Объект', 'Нагрузки', 'Мощность',
              'Категория надёжности', 'Способ связи', 'Срок установки',
            ])
            assert.equal(payload.answers[0].value, 'Для бизнеса')
            assert.equal(payload.answers[1].value, 'Торговый центр')
          }
          assert.deepEqual(errors, [])
        } finally {
          await context.close()
        }
      })
    }
    for (const kind of ['service', 'equipment']) {
      await t.test(kind === 'service' ? 'Главная: заявка на услугу' : 'Каталог: заявка на оборудование', async () => {
        const context = await browser.newContext({ reducedMotion: 'reduce' })
        const page = await context.newPage()
        let acknowledged = false
        await context.route('**/*', route => {
          const url = new URL(route.request().url())
          if (url.origin !== base) return route.fulfill({ status: 200, body: '' })
          if (url.pathname === '/api/lead' && !acknowledged) {
            return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false}' })
          }
          return route.continue()
        })
        page.on('dialog', dialog => dialog.accept())
        try {
          await visitFromCampaign(page, base, kind === 'service' ? '/' : '/equipment/mtp')
          let form
          if (kind === 'service') {
            await page.locator('.request-button').click()
            form = page.locator('.contact-form')
            await form.locator('#name').fill('Тестовая заявка')
            await form.locator('#phone').fill('79990000000')
            await form.locator('select#service').selectOption('hdd')
            await check(form.locator('.consent-check input'))
            await selectCallbackPreferences(form, true)
            await form.locator('[name=inn]').fill(await selectApplicant(form, 'company'))
            const dialog = page.waitForEvent('dialog')
            await form.locator('[type=submit]').click()
            assert.match((await dialog).message(), /ошибка/)
            assert.equal(await form.isVisible(), true)
          } else {
            form = page.locator('.request-form')
            await form.locator('[name=name]').fill('Тестовая заявка')
            await form.locator('[name=email]').fill('test@example.test')
            assert.equal(await form.locator('.callback-preferences').count(), 0)
            await form.locator('[name=phone]').fill('79990000000')
            await selectCallbackPreferences(form, true)
            await form.locator('[name=phone]').fill('')
            assert.equal(await form.locator('.callback-preferences').count(), 0)
            await form.locator('[name=location]').fill('Тестовый город')
            await form.locator('[name=comment]').fill('Тестовая задача')
            await check(form.locator('[name=consent]'))
            await form.locator('[name=inn]').fill(await selectApplicant(form, 'entrepreneur'))
            await form.locator('[type=submit]').click()
            await form.locator('.form-error').waitFor()
            assert.equal(await page.locator('.success-state').isVisible(), false)
          }
          acknowledged = true
          const before = mail.length
          const dialog = kind === 'service' ? page.waitForEvent('dialog') : null
          await form.locator('[type=submit]').click()
          if (dialog) {
            assert.match((await dialog).message(), /Спасибо/)
            await form.waitFor({ state: 'hidden' })
          } else {
            await page.locator('.success-state').waitFor()
          }
          assert.equal(mail.length, before + 1)
          assert.equal(mail.at(-1).to, 'sales@e-systems.su')
          assertCampaignEmail(mail.at(-1))
          if (kind === 'service') {
            assert.ok(mail.at(-1).text.includes('с 10:00 до 18:00'))
            assert.ok(mail.at(-1).text.includes('Разрешены клиентом'))
            assert.ok(mail.at(-1).text.includes('0123456789'))
          } else {
            assert.ok(mail.at(-1).text.includes('012345678901'))
            assert.doesNotMatch(mail.at(-1).text, /Удобное время звонка/)
          }
        } finally {
          await context.close()
        }
      })
    }
  } finally {
    await browser?.close()
    await new Promise(resolve => server.close(resolve))
  }
})
