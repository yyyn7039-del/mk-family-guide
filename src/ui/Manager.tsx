import { useState } from 'react'
import {
  ArrowLeft,
  LockKeyhole,
  ArrowRight,
  Check,
  ClipboardList,
  UserRoundCheck,
  BarChart3,
  Inbox,
  ReceiptText,
  HandPlatter,
  Banknote,
  MessageCircleMore,
  CircleHelp,
  ChevronDown,
  ArrowUpRight,
} from 'lucide-react'
import { amount, type T, type Snapshot, lexicon, stamp, when } from './client'
import { Lines, StatusTag } from './common'
import type { Order, Status } from '../core/types'
import { nextStatuses } from '../server/status'
type Props = {
  t: T
  data: Snapshot
  back: () => void
  update: (id: string, status: string) => void
  busy: boolean
}
const actions: Record<Status, [string, string]> = {
  new: ['Новый', 'Жаңа'],
  accepted: ['Принять', 'Қабылдау'],
  cooking: ['Готовить', 'Әзірлеу'],
  ready: ['Готов', 'Дайын'],
  courier: ['Передать курьеру', 'Курьерге беру'],
  done: ['Завершить', 'Аяқтау'],
  cancelled: ['Отклонить', 'Қабылдамау'],
}
function TicketOrder({ o, t, busy, update }: { o: Order } & Pick<Props, 't' | 'busy' | 'update'>) {
  const [expanded, setExpanded] = useState(o.status === 'new')
  const [cancel, setCancel] = useState(false)
  return (
    <article className="manageOrder">
      <button className="rowSummary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <span className="orderNo">
          <strong>№{o.id}</strong>
          <small>{when(o.created)}</small>
        </span>
        <span className="orderRest">
          <b>{o.restaurant}</b>
          <small>
            {o.geo.mode === 'delivery' ? t('Доставка', 'Жеткізу') : t('Самовывоз', 'Өзім аламын')} ·{' '}
            {stamp(o.geo.time!)}
          </small>
        </span>
        <strong>{amount(o.subtotal)}</strong>
        <StatusTag t={t} status={o.status} />
        <ChevronDown size={16} />
      </button>
      {expanded && (
        <div className="orderBody">
          <div>
            <Lines lines={o.lines} t={t} />
          </div>
          <div className="orderFacts">
            <span>
              {o.geo.mode === 'delivery'
                ? o.geo.address
                : t('Самовывоз', 'Өзім аламын') +
                  ' · ' +
                  (o.geo.branch === 1
                    ? '52а'
                    : o.restaurant === "Traveler's Coffee"
                      ? '67'
                      : o.restaurant)}
            </span>
            <span>
              {t('Оплата', 'Төлем')} ·{' '}
              {o.geo.pay === 'card'
                ? t('Картой', 'Картамен')
                : o.geo.pay === 'kaspi'
                  ? 'Kaspi'
                  : t('Наличные', 'Қолма-қол')}{' '}
              ({t('имитация', 'сынақ')})
            </span>
            {o.geo.mode === 'delivery' && (
              <span>
                {o.geo.zone === 'city' ? t('Город', 'Қала') : t('За город', 'Қала сырты')} ·{' '}
                {o.free
                  ? t('Бесплатно', 'Тегін')
                  : t('Доставка от ', 'Жеткізу ') + amount(o.deliveryFloor) + t(', уточнить', ' бастап')}
              </span>
            )}
            {o.note && <span className="warn">{o.note}</span>}
          </div>
          {nextStatuses(o).length > 0 && (
            <div className="actions">
              {nextStatuses(o).map((n) => (
                <button
                  key={n}
                  disabled={busy}
                  className={n === 'cancelled' ? 'chip danger' : 'filled'}
                  onClick={() => {
                    if (n === 'cancelled' && !cancel) {
                      setCancel(true)
                      return
                    }
                    setCancel(false)
                    update(o.id, n)
                  }}
                >
                  {n === 'cancelled' && cancel
                    ? t('Точно отклонить?', 'Бас тартасыз ба?')
                    : t(...actions[n])}
                  {n !== 'cancelled' && <ArrowRight size={15} />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  )
}
function Bars({ title, entries, empty }: { title: string; entries: [string, number][]; empty: string }) {
  const sorted = entries
    .filter((e) => e[1] > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
  return (
    <section className="chart">
      <h3>{title}</h3>
      {!sorted.length ? (
        <p className="caption">{empty}</p>
      ) : (
        sorted.map(([k, n]) => (
          <div key={k} className="bars">
            <div className="spread">
              <span>{lexicon[k] || k}</span>
              <strong>{n}</strong>
            </div>
            <div className="track">
              <div style={{ width: (100 * n) / sorted[0][1] + '%' }} />
            </div>
          </div>
        ))
      )}
    </section>
  )
}
export function Manager(props: Props) {
  const { t, back } = props
  const [open, setOpen] = useState(false)
  const [wrong, setWrong] = useState(false)
  if (open) return <Dashboard {...props} />
  return (
    <form
      className="managerGate"
      onSubmit={(event) => {
        event.preventDefault()
        const input = event.currentTarget.elements.namedItem('access') as HTMLInputElement
        if (input.value === 'TEST') return setOpen(true)
        setWrong(true)
        input.focus()
        input.select()
      }}
    >
      <LockKeyhole size={26} aria-hidden="true" />
      <h1>{t('Панель менеджера', 'Менеджер панелі')}</h1>
      <label htmlFor="access">
        {t('Код доступа', 'Кіру коды')}
        <span>{t('Тестовый код "TEST"', 'Сынақ коды "TEST"')}</span>
      </label>
      <input
        id="access"
        name="access"
        type="password"
        autoFocus
        autoComplete="off"
        required
        aria-invalid={wrong}
        aria-describedby={wrong ? 'accessError' : undefined}
        onChange={() => setWrong(false)}
      />
      {wrong && (
        <small id="accessError" role="alert">
          {t('Неверный код. Попробуйте ещё раз.', 'Код қате. Қайталап көріңіз.')}
        </small>
      )}
      <button className="filled" type="submit">
        {t('Войти', 'Кіру')}
        <ArrowRight size={17} />
      </button>
      <button className="linkButton" type="button" onClick={back}>
        <ArrowLeft size={16} />
        {t('Вернуться в чат', 'Чатқа оралу')}
      </button>
    </form>
  )
}
function Dashboard({ t, data, back, update, busy }: Props) {
  const [tab, setTab] = useState(0),
    [filter, setFilter] = useState('all')
  const orders = data.orders.filter((o) => o.status !== 'cancelled')
  const total = orders.reduce((s, o) => s + o.subtotal, 0)
  const avg = orders.length ? Math.round(total / orders.length) : 0
  const fresh = orders.filter((o) => o.status === 'new').length
  const open = data.tickets.filter((o) => o.status === 'open').length
  const dishes = new Map<string, number>(),
    restaurants = new Map<string, number>()
  for (const o of orders) {
    restaurants.set(o.restaurant, (restaurants.get(o.restaurant) || 0) + 1)
    for (const f of o.lines) dishes.set(f.name, (dishes.get(f.name) || 0) + f.qty)
  }
  const visible = data.orders.filter(
    (o) =>
      filter === 'all' ||
      (filter === 'active' ? !['done', 'cancelled'].includes(o.status) : o.status === filter)
  )
  const metrics = [
    { icon: ReceiptText, label: t('Заказов', 'Тапсырыс'), value: orders.length },
    { icon: Banknote, label: t('Сумма блюд', 'Тағамдар сомасы'), value: amount(total) },
    { icon: HandPlatter, label: t('Средний чек', 'Орташа чек'), value: amount(avg) },
    { icon: CircleHelp, label: t('Вопросов в работе', 'Ашық сұрақтар'), value: open },
  ]
  return (
    <div className="manager">
      <button className="linkButton" onClick={back}>
        <ArrowLeft size={17} />
        {t('Вернуться в чат', 'Чатқа оралу')}
      </button>
      <div className="managerHeader">
        <div>
          <h1>{t('Панель менеджера', 'Менеджер панелі')}</h1>
          <p>
            {t(
              'Тестовые заказы этого браузера. Суммы без доставки и отмен.',
              'Осы браузердегі сынақ тапсырыстары. Жеткізу және бас тартылғандар есепке алынбайды.'
            )}
          </p>
        </div>
        <div className="live">
          <i />
          {t('Демо', 'Демо')}
        </div>
      </div>
      <div className="stats">
        {metrics.map((m) => (
          <div key={m.label}>
            <m.icon size={20} />
            <small>{m.label}</small>
            <strong>{m.value}</strong>
          </div>
        ))}
      </div>
      <nav className="tabs">
        {[<ClipboardList />, <MessageCircleMore />, <BarChart3 />].map((icon, i) => (
          <button key={i} onClick={() => setTab(i)} aria-pressed={i === tab}>
            {icon}
            {[t('Заказы', 'Тапсырыстар'), t('Вопросы', 'Сұрақтар'), t('Аналитика', 'Талдау')][i]}
            {(i === 0 ? fresh : i === 1 ? open : 0) > 0 && <span>{i === 0 ? fresh : open}</span>}
          </button>
        ))}
      </nav>
      {tab === 0 ? (
        <>
          <div className="spread tableHead">
            <h3>
              {t('Заказы', 'Тапсырыстар')} · {visible.length}
            </h3>
            <select
              aria-label={t('Статус', 'Күй')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">{t('Все статусы', 'Барлығы')}</option>
              <option value="active">{t('В работе', 'Өңделуде')}</option>
              <option value="new">{t('Новые', 'Жаңа')}</option>
              <option value="done">{t('Завершённые', 'Аяқталды')}</option>
              <option value="cancelled">{t('Отменённые', 'Бас тартылды')}</option>
            </select>
          </div>
          {visible.length ? (
            visible.map((o) => <TicketOrder key={o.id} o={o} t={t} update={update} busy={busy} />)
          ) : (
            <div className="empty panel">
              <Inbox />
              <h3>{t('Здесь появятся заказы', 'Тапсырыстар осында көрінеді')}</h3>
              <p>
                {t(
                  'Соберите корзину в чате и подтвердите тестовый заказ.',
                  'Чатта себет жинап, сынақ тапсырысын растаңыз.'
                )}
              </p>
              <button className="filled" onClick={back}>
                {t('Перейти в чат', 'Чатқа өту')}
                <ArrowUpRight size={16} />
              </button>
            </div>
          )}
        </>
      ) : tab === 1 ? (
        data.tickets.length ? (
          data.tickets.map((h) => (
            <article className="ticket panel" key={h.id}>
              <div>
                <small>
                  №{h.id} · {when(h.created)}
                </small>
                <h3>{h.reason}</h3>
                <p>{[h.restaurant, h.items.join(' · ')].filter(Boolean).join(' · ')}</p>
              </div>
              {h.status === 'open' ? (
                <button disabled={busy} className="chip" onClick={() => update(h.id, 'resolved')}>
                  <Check size={15} />
                  {t('Закрыть вопрос', 'Сұрақты жабу')}
                </button>
              ) : (
                <span className="status">
                  <UserRoundCheck size={15} />
                  {t('Закрыт', 'Жабық')}
                </span>
              )}
            </article>
          ))
        ) : (
          <div className="empty panel">
            <MessageCircleMore />
            <h3>{t('Обращений пока нет', 'Сұрақтар жоқ')}</h3>
            <p>
              {t(
                'Здесь появятся запросы о составе, аллергенах и помощи оператора.',
                'Құрам, аллергендер және көмек туралы сұрақтар осында түседі.'
              )}
            </p>
          </div>
        )
      ) : (
        <div className="charts">
          <Bars
            title={t('Популярные запросы', 'Жиі сұралғандар')}
            entries={data.topics.map((a) => [a.topic, a.count])}
            empty={t('Начните разговор с гидом.', 'Гидке жазыңыз.')}
          />
          <Bars
            title={t('Что не удалось подобрать', 'Табылмаған сұраулар')}
            entries={data.topics.map((a) => [a.topic, a.missing])}
            empty={t('Нет запросов без точного совпадения.', 'Орындалмаған сұрау жоқ.')}
          />
          <Bars
            title={t('Блюда по количеству', 'Тағамдар саны')}
            entries={[...dishes]}
            empty={t('Пока нет заказов.', 'Тапсырыс жоқ.')}
          />
          <Bars
            title={t('Заказы по ресторанам', 'Мейрамханалар бойынша')}
            entries={[...restaurants]}
            empty={t('Пока нет заказов.', 'Тапсырыс жоқ.')}
          />
        </div>
      )}
    </div>
  )
}
