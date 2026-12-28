import { createHmac } from 'node:crypto'
import { test, expect } from 'vitest'
import { WhatsApp } from '../src/server/whatsapp'
const ms = Date.parse('2026-12-27T13:00:00+05:00')
const phone = '00000000001'
function setup(errors: number[] = [], recipients?: string[]) {
  const texts: string[] = []
  const service = new WhatsApp(phone, 'verify-test', async (url, opts) => {
    expect(url).toBe('https://graph.facebook.com/v26.0/' + phone + '/messages')
    expect(opts?.redirect).toBe('manual')
    const body = JSON.parse(String(opts?.body))
    expect(body.type).toBe('text')
    if (recipients) recipients.push(body.to)
    else expect(body.to).toMatch(/^0+\d$/)
    texts.push(body.text.body)
    const status = errors.shift() || 200
    return Response.json(status === 200 ? { messages: [{ id: 'test' }] } : { error: { code: 190 } }, {
      status,
    })
  })
  service.credentials = { secret: 'test-only', token: 'test-only' }
  let index = 0
  const event = (text: string, from = '00000000000', id = String(++index), target = phone, age = 0) => {
    const m = { from, id, timestamp: String((ms - age) / 1000), type: 'text', text: { body: text } }
    const raw = Buffer.from(
      JSON.stringify({
        object: 'whatsapp_business_account',
        entry: [
          {
            changes: [
              { field: 'messages', value: { metadata: { phone_number_id: target }, messages: [m] } },
            ],
          },
        ],
      })
    )
    return service.receive(
      raw,
      'sha256=' + createHmac('sha256', 'test-only').update(raw).digest('hex'),
      ms
    )
  }
  return { service, event, texts }
}
test('WhatsApp asks for the party size and separates a greeting from an existing cart', async () => {
  const { event, texts } = setup()
  await event('Хочу плов до 5к')
  expect(texts[0]).toContain('На сколько человек')
  await event('/1')
  expect(texts[1]).toContain('3 390')
  await event('Салам')
  expect(texts[2]).toContain('/1 Новый заказ')
  expect(texts[2]).not.toMatch(/3 390|Оформляем/)
  await event('/2')
  expect(texts[3]).toContain('3 390')
  await event('Хочу плов на двоих до 9000')
  expect(texts[4]).toContain('2 чел.')
  expect(texts[4]).toContain('7 280')
  expect(texts[4].match(/Плов .*1 ×/g)).toHaveLength(2)
  await event('Сәлем')
  await event('/1')
  expect(texts[6]).not.toMatch(/7 280|AFSONA/)
})
test('WhatsApp recognises двойх after a greeting with a previous single portion', async () => {
  const { event, texts } = setup()
  await event('Хочу плов до 5к')
  await event('1')
  await event('салам')
  await event('хочу плов на двойх')
  expect(texts[3]).toContain('2 × 3 390')
  expect(texts[3]).toContain('6 780')
  expect(texts[3]).toContain('сверх бюджета')
  await event('Хочу плов на двойх до 9000')
  expect(texts[4]).toContain('2 чел.')
  expect(texts[4]).toContain('7 280')
})
test('AFSONA keeps both pilafs until the guest agrees to the drink quantity and the extra cost', async () => {
  const { event, texts } = setup()
  await event('Хочу плов на двойх до 9000')
  await event('хочу еще что то на 4')
  expect(texts[1]).toContain('Что добавить')
  await event('лимонад махито на 4')
  expect(texts[2]).toContain('AFSONA · Лимонад мохито (1 литр) — 2 750 ₸')
  expect(texts[2]).not.toContain('Traveler')
  await event('/2')
  expect(texts[3]).toContain('18 280')
  await event('/2')
  expect(texts[4]).toContain('7 280')
  await event('леманад мохито на четверых')
  await event('/1')
  expect(texts[6]).toContain('10 030')
  await event('/1')
  expect(texts[7]).toContain('Лимонад мохито · 1 × 2 750')
  expect(texts[7]).toContain('Плов чайханский')
  expect(texts[7]).toContain('Плов праздничный')
  expect(texts[7]).toContain('10 030')
})
test('WhatsApp: запросы гостя на 6375 без замены точного вкуса ассортиментом', async () => {
  const { event, texts } = setup()
  for (const text of [
    'новый заказ',
    'есть хачапури у вас',
    'а есть манты на 10',
    'манты с мясом на 10',
    'можно махито для 5',
    'махито классический для 5',
  ])
    await event(text)
  expect(texts[1]).toContain('Хачапури по-аджарски — 2 690 ₸')
  expect(texts[3]).toContain('Манты с мясом · 10 × 2 490 ₸')
  expect(texts[5]).toContain('Мохито классический · 5 × 1 690 ₸')
  expect(texts[5]).toContain('33 350 ₸')
  expect(texts[5]).not.toMatch(/киви|микс|ягодный|тыквой/i)
})
test('The exact verified test recipient alone uses the alternate Meta format', async () => {
  const recipients: string[] = []
  const { service, event } = setup([], recipients)
  expect(service.setTestFormat('70000000000', '780000000001')).toBe(false)
  expect(service.setTestFormat('70000000000', '780000000000')).toBe(true)
  await event('саламалейкум', '70000000000')
  await event('привет', '70000000001')
  expect(recipients).toEqual(['780000000000', '70000000001'])
})
test('Signed delivery events are counted without persisting recipient IDs', async () => {
  const { service, texts } = setup()
  const raw = Buffer.from(
    JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: phone },
                statuses: [
                  { status: 'delivered', recipient_id: 'dummy-recipient' },
                  { status: 'read' },
                  { status: 'failed', errors: [{ code: 123 }] },
                ],
              },
            },
          ],
        },
      ],
    })
  )
  expect(
    await service.receive(
      raw,
      'sha256=' + createHmac('sha256', 'test-only').update(raw).digest('hex'),
      ms
    )
  ).toBe(200)
  expect(service.counts).toMatchObject({ delivered: 1, read: 1, deliveryFailures: 1 })
  expect(service.lastError).toBe(123)
  expect(JSON.stringify(service.snapshot())).not.toContain('dummy-recipient')
  expect(texts).toHaveLength(0)
})
test('Meta GET handshake and signed body required', async () => {
  const { service, texts } = setup()
  const p = new URLSearchParams('hub.mode=subscribe&hub.challenge=182&hub.verify_token=verify-test')
  expect(service.verify(p)).toBe('182')
  p.set('hub.verify_token', 'other')
  expect(service.verify(p)).toBeUndefined()
  expect(await service.receive(Buffer.from('{}'), 'sha256=' + '0'.repeat(64))).toBe(403)
  expect(texts).toEqual([])
})
test('Only the test sender can receive fresh messages', async () => {
  const { event, texts } = setup()
  await event('hello', undefined, undefined, 'another')
  await event('hello', undefined, undefined, phone, 900000)
  expect(texts).toHaveLength(0)
})
test('RU checkout and manager handoff over WhatsApp', async () => {
  const { event, service, texts } = setup()
  for (const line of [
    'Азиатское на двоих до 7000',
    'А без острого?',
    'Доставка к 19:00',
    'По городу',
    'Нет',
    'Демо, дом 1',
    'Картой',
    'Подтверждаю заказ',
  ])
    expect(await event(line)).toBe(200)
  expect(texts[0]).toContain('5 980')
  expect(texts[0]).toContain('Сомян')
  expect(texts[3]).toContain('1 020')
  const session = [...service.sessions.values()][0]
  expect(session.demo.orders[0]).toMatchObject({
    subtotal: 5980,
    channel: 'whatsapp',
    restaurant: 'Wok Point',
  })
  expect(JSON.stringify(session)).not.toContain('00000000000')
})
test('Concurrent retries do not double a basket and keep sessions separate', async () => {
  const { event, service, texts } = setup()
  await Promise.all([
    event('Екі адамға азиялық тағам', undefined, 'abc'),
    event('Екі адамға азиялық тағам', undefined, 'abc'),
  ])
  expect(texts.length).toBe(1)
  expect(texts[0]).toContain('адам')
  await event('Привет', '00000000002')
  expect(service.sessions.size).toBe(2)
  service.purge(ms + 86400001)
  expect(service.sessions.size).toBe(0)
})
test('Expired token can retry with original response and no extra state change', async () => {
  const { event, service, texts } = setup([401])
  expect(await event('Сомян', undefined, 'abc')).toBe(503)
  expect(await event('Сомян', undefined, 'abc')).toBe(200)
  expect(texts[1]).toBe(texts[0])
  expect([...service.sessions.values()][0].demo.messages).toBe(1)
})
test('Numbered choices use a slash so guest counts stay unambiguous', async () => {
  const { event, texts } = setup()
  await event('донер')
  await event('/1')
  expect(texts[1]).toMatch(/получить заказ/)
})

test.each([
  'дай мне блюда до 5к',
  'предложи что небудь до 5к',
  'предложи что-нибудь до 5к',
  'посоветуй чтонить до5к',
  'дай мне блюда до5к',
  'что нибудь до 5000',
  'предложи чтонибудь до 5к',
  'что то до 5к',
  'маган бирдене 5000 тенгеге',
])('Новый подбор после плова: %s', async (request) => {
  const { event, texts } = setup()
  await event('Хочу плов на двоих до 9000')
  await event('А до 5к?')
  expect(texts[1]).toContain('6 780')
  await event(request)
  expect(texts[2]).toContain('4 580')
  expect(texts[2]).toMatch(/Да, сменить|Иә, ауыстыру/)
  expect(texts[2]).not.toMatch(/6 780|Согласен на превышение/)
  await event('Да, сменить')
  expect(texts[3]).toContain('4 580')
})
test.each(['дай мне блюда до 5к', 'предложи что небудь до 5к', 'дай мне блюда до5к'])(
  'В новом чате уточняем число гостей: %s',
  async (request) => {
    const { event, texts } = setup()
    await event(request)
    expect(texts[0]).toContain('На сколько человек')
  }
)

test('WhatsApp: новый запрос на казахском после превышения бюджета', async () => {
  const { event, texts } = setup()
  await event('Плов на двоих до 5000')
  await event('Сәлеметсізбе маған ашшы емес тағамдарды ұсына аласызба бюджет 5 мың тенге')
  expect(texts[1]).toContain('Неше адамға')
  expect(texts[1]).not.toContain('6 780')
  await event('/2')
  expect(texts[2]).toContain('4 580')
  expect(texts[2]).toContain('Иә, ауыстыру')
  await event('/1')
  expect(texts[3]).toContain('4 580')
})

test('WhatsApp: острая еда и один холодный напиток после выбора AFSONA', async () => {
  const { event, texts } = setup()
  await event('Плов на двоих до 5000')
  await event('можете предложить острую еду  и один холодный напиток до 5 к тенге')
  expect(texts[1]).toContain('На сколько человек')
  await event('/1')
  expect(texts[2]).toContain('Шашлык аччик кебаб')
  expect(texts[2]).toContain('Бонаква б/г')
  expect(texts[2]).toContain('4 580')
  expect(texts[2]).not.toContain('Чай облепиховый')
  await event('/1')
  expect(texts[3]).toContain('4 580')
})
