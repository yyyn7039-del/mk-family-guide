import {
  ArrowUpRight,
  CircleCheck,
  ShieldCheck,
  ShoppingBag,
  RotateCcw,
  ChefHat,
  ArrowRight,
} from 'lucide-react'
import { useRef, useEffect } from 'react'
import { Guide, Plate } from './Art'
import { type Entry, type Snapshot, type Send, type T, amount } from './client'
import { Lines, StatusTag } from './common'
import { Composer } from './Composer'
const glued = (s: string) => s.replace(/\d[\d ]* ₸/g, (m) => m.replaceAll(' ', '\u00a0'))
type Props = {
  t: T
  send: Send
  data: Snapshot
  entries: Entry[]
  busy: boolean
  menu: () => void
  cart: () => void
  manager: () => void
  voice: boolean
  retry: () => void
  fail: string
}
export function Chat({ t, data, entries, send, busy, menu, cart, manager, voice, retry, fail }: Props) {
  const scroll = useRef<HTMLDivElement>(null),
    intro = entries.length === 0 && !data.state.lines.length
  const s = data.state
  useEffect(() => {
    const el = scroll.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'instant' })
  }, [entries, busy, fail])
  const samples = [
    {
      title: t('Азия на двоих', 'Екеуге азиялық ас'),
      sub: t('До 7 000 ₸', '7 000 ₸ дейін'),
      msg: t('Хочу азиатское на двоих до 7 000 ₸', 'Екі адамға азиялық тағам, 7 000 ₸ дейін'),
    },
    {
      title: t('На компанию', 'Көпшілікке'),
      sub: t('Обед для 12 человек', '12 адамға түскі ас'),
      msg: t('Нас 12, офисный обед до 40 000 ₸', 'Біз 12 адамбыз, кеңсеге түскі ас, 40 000 ₸ дейін'),
    },
    {
      title: t('Кофе и десерт', 'Кофе мен десерт'),
      sub: t('Для одного', 'Бір адамға'),
      msg: t('Хочу кофе и десерт на одного до 5 000 ₸', 'Бір адамға кофе мен десерт, 5 000 ₸ дейін'),
    },
  ]
  const placeholder =
    s.step === 'people'
      ? t('Сколько вас будет?', 'Неше адам боласыздар?')
      : s.step === 'address'
        ? t('Выберите тестовый адрес выше', 'Жоғарыдан сынақ мекенжайын таңдаңыз')
        : s.step === 'time'
          ? t('Например, к 19:00', 'Мысалы, 19:00-ге')
          : intro
            ? t('Например, без острого до 5 000 ₸', 'Мысалы, 5 000 ₸ дейін ащы емес тамақ керек')
            : t('Ваше сообщение…', 'Хабарламаңыз…')
  const composer = (
    <Composer
      t={t}
      send={(v) => void send(v)}
      busy={busy}
      menu={menu}
      voice={voice}
      intro={intro}
      placeholder={placeholder}
    />
  )
  const warning = (
    <div className="fineprint">
      <ShieldCheck size={14} />
      {t(
        'Учебное демо без оплаты. Только вымышленные данные.',
        'Төлемсіз оқу демосы. Ойдан шығарылған деректерді қолданыңыз.'
      )}
    </div>
  )
  const error = fail && (
    <div className="error" role="alert">
      {fail}
      <button onClick={retry}>
        <RotateCcw size={15} />
        {t('Повторить', 'Қайталау')}
      </button>
    </div>
  )
  if (intro)
    return (
      <div className="introScroll">
        <div className="hero">
          <Guide />
          <h1>
            {t('Что вам ', 'Бүгін не ')}
            <em>{t('по вкусу?', 'жейміз?')}</em>
          </h1>
          <p>
            {t(
              'Подберу блюда из 8 ресторанов MK Family под ваш вкус и бюджет.',
              'MK Family желісінің 8 мейрамханасынан талғамыңыз бен бюджетіңізге сай тағам ұсынамын.'
            )}
          </p>
          {composer}
          {error}
          {data.orders.some((o) => o.status !== 'cancelled') && (
            <div className="historyRow">
              {[
                t('Как в прошлый раз', 'Өткен жолғыдай'),
                t('Подобрать по истории', 'Тарих бойынша'),
              ].map((text, i) => (
                <button className="chip" key={text} disabled={busy} onClick={() => send(text)}>
                  {i ? <ChefHat size={15} /> : <RotateCcw size={15} />}
                  {text}
                </button>
              ))}
            </div>
          )}
          <div className="samples">
            {samples.map((f, i) => (
              <button
                key={i}
                className={'sample sample' + i}
                disabled={busy}
                onClick={() => send(f.msg)}
              >
                <ArrowUpRight size={17} />
                <Plate kind={i} />
                <b>{f.title}</b>
                <small>{f.sub}</small>
              </button>
            ))}
          </div>
        </div>
        {warning}
      </div>
    )
  return (
    <div className="chat">
      <div className="scrollChat" ref={scroll}>
        <div className="thread" aria-live="polite">
          {entries.map(({ user, bot }, i) =>
            user ? (
              <div className="fromUser" key={i}>
                {glued(user)}
              </div>
            ) : bot ? (
              <article key={i} className="answer">
                <div className="avatar">
                  <Guide small />
                </div>
                <div className="answerBody">
                  <div className="author">{t('Гид MK Family', 'MK Family гиді')}</div>
                  {bot.cards?.length ? (
                    <>
                      <div className="replyText">
                        {glued(bot.text.split('\n').slice(0, -1).join('\n'))}
                      </div>
                      <div className="basketCard">
                        <div className="spread">
                          <h3>
                            {bot.comparison && t('Вариант 1 · ', '1-нұсқа · ')}
                            <ChefHat size={19} />
                            {bot.restaurant}
                          </h3>
                          <small>
                            {bot.cards.reduce((a, f) => a + f.qty, 0)} {t('шт.', 'дана')}
                          </small>
                        </div>
                        <Lines lines={bot.cards} t={t} />
                        <div className="spread">
                          <strong>{t('Итого', 'Барлығы')}</strong>
                          <strong className="sum">{amount(bot.subtotal!)}</strong>
                        </div>
                      </div>
                      {bot.comparison && <div className="comparisonCard">{glued(bot.comparison)}</div>}
                      <div className="replyText">{bot.text.split('\n').at(-1)}</div>
                    </>
                  ) : (
                    <div className={'replyText' + (bot.receipt ? ' success' : '')}>
                      {bot.receipt && <CircleCheck size={19} />}
                      {bot.text.startsWith('https://yyyn7039-del.github.io/mk-family-guide/#menu\n') ? (
                        <>
                          <a href="#menu">{bot.text.split('\n')[0]}</a>
                          <br />
                          {glued(bot.text.slice(bot.text.indexOf('\n') + 1))}
                        </>
                      ) : (
                        glued(bot.text)
                      )}
                    </div>
                  )}
                  {bot.receipt && (
                    <div className="receiptBar">
                      <StatusTag
                        t={t}
                        status={data.orders.find((o) => o.id === bot.receipt!.id)?.status || 'new'}
                      />
                      <button className="linkButton" onClick={manager}>
                        {t('Открыть в панели', 'Панельде ашу')}
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  )}
                  {bot.ticket && (
                    <button className="linkButton" onClick={manager}>
                      {t('Вопросы оператору', 'Операторға сұрақтар')}
                      <ArrowRight size={14} />
                    </button>
                  )}
                  {i === entries.length - 1 && !busy && (
                    <div className="choices">
                      {bot.choices.map((choice) => (
                        <button className="chip" key={choice} onClick={() => send(choice)}>
                          {choice}
                        </button>
                      ))}
                      {bot.cards && (
                        <button
                          className="iconBtn"
                          onClick={cart}
                          aria-label={t('Состав корзины', 'Себет құрамы')}
                        >
                          <ShoppingBag size={18} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ) : null
          )}
          {busy && (
            <div role="status" aria-label={t('Подбираю', 'Таңдаудамын')} className="dots">
              <i />
              <i />
              <i />
            </div>
          )}
          {error}
        </div>
      </div>
      <div className="bottomChat">
        {composer}
        {warning}
      </div>
    </div>
  )
}
