const test = require('node:test');
const assert = require('node:assert/strict');
const nodemailer = require('nodemailer');

const phone = '+7 (999)-123-45-67';
const common = { name: 'Тест', contact: phone, consent: true, consentVersion: '2026-11-30' };
const service = { ...common, type: 'service', service: 'ГНБ' };
const equipment = { ...common, type: 'equipment', product: 'КТП' };

test('the lead endpoint validates INN by applicant type and adds it to the notification', async () => {
  const originalTransport = nodemailer.createTransport;
  const settings = { SMTP_USER: 'test@example.test', SMTP_PASS: 'test-only', EMAIL_TO: 'test@example.test' };
  const savedEnv = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  const sent = [];
  nodemailer.createTransport = () => ({ sendMail: async message => {
    sent.push(message);
    return { messageId: 'test-only', accepted: ['test@example.test'], rejected: [] };
  } });
  Object.assign(process.env, settings);

  let server;
  let visitor = 0;
  try {
    server = require('../src/server').app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const submit = body => fetch(`http://127.0.0.1:${server.address().port}/api/lead`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `192.0.2.${++visitor}` },
      body: JSON.stringify(body),
    });

    for (const [payload, label] of [
      [{ ...service, applicantType: 'entrepreneur', inn: '012345678901' }, 'Индивидуальный предприниматель'],
      [{ ...equipment, applicantType: 'company', inn: '0123456789', contact: '', email: 'client@example.test' }, 'Юридическое лицо'],
      [{ ...equipment, applicantType: 'individual' }, 'Физическое лицо'],
      [{ ...service, consentVersion: '2026-07-13' }, undefined],
    ]) {
      assert.equal((await submit(payload)).status, 200);
      const message = sent.at(-1);
      assert.ok(message.text.includes(`Версия согласия: ${payload.consentVersion}`));
      if (label) {
        assert.ok(message.text.includes(`Тип заявителя: ${label}`));
        assert.ok(message.html.includes(label));
      } else {
        assert.doesNotMatch(message.text, /Тип заявителя/);
      }
      if (payload.inn) {
        assert.ok(message.text.includes(`ИНН: ${payload.inn}`));
        assert.ok(message.html.includes(payload.inn));
      } else {
        assert.doesNotMatch(message.text, /ИНН/);
      }
      if (payload.email) assert.ok(message.text.includes(`Email для обратной связи: ${payload.email}`));
    }

    const sentCount = sent.length;
    for (const [payload, error] of [
      [{ ...service, applicantType: 'unknown' }, 'invalid_applicant_type'],
      [{ ...service, applicantType: 'entrepreneur' }, 'invalid_inn'],
      [{ ...equipment, applicantType: 'company', inn: '012345678901' }, 'invalid_inn'],
      [{ ...service, applicantType: 'company', inn: '012345678A' }, 'invalid_inn'],
      [{ ...service, applicantType: 'company', inn: 1234567890 }, 'invalid_inn'],
      [{ ...service, applicantType: 'individual', inn: '0123456789' }, 'invalid_inn'],
      [service, 'invalid_applicant_type'],
      [{ ...service, inn: '0123456789', consentVersion: '2026-07-13' }, 'invalid_inn'],
      [{ ...service, applicantType: 'individual', consentVersion: '2026-07-13' }, 'consent_required'],
      [{ ...service, applicantType: 'company', inn: '0123456789', consentVersion: '2026-07-13' }, 'consent_required'],
      [{ ...service, inn: '', consentVersion: '2026-07-13' }, 'consent_required'],
      [{ ...equipment, applicantType: 'individual', contact: '' }, 'invalid_contact'],
      [{ ...equipment, applicantType: 'individual', email: 'invalid' }, 'invalid_email'],
    ]) {
      const response = await submit(payload);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error, error);
    }
    assert.equal(sent.length, sentCount);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    nodemailer.createTransport = originalTransport;
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
