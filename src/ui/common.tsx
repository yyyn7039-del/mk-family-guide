import { Photo, DishInfo } from './Dish'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import {
  X,
  Flame,
  Minus,
  Plus,
  Trash2,
  Check,
  ShoppingBag,
  ArrowRight,
  Utensils,
  Soup,
  Coffee,
  Drumstick,
  CakeSlice,
  Beef,
  Wheat,
  CookingPot,
  Sandwich,
} from 'lucide-react'
import { type Card, type Order } from '../core/types'
import { amount, knownStatus, stamp, type Send, type Snapshot, type T } from './client'

const icons = [Sandwich, Soup, Drumstick, CakeSlice, CookingPot, Wheat, Beef, Coffee]
export function Mark({ v }: { v: number }) {
  const Icon = icons[v] || Utensils
  return (
    <span className={'mark mark' + v}>
      <Icon aria-hidden size={19} strokeWidth={1.9} />
    </span>
  )
}
export function Drawer({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'drawer' + (wide ? ' wide' : '')}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section className="inDrawer">
        <header>
          <h2>{title}</h2>
          <button className="iconBtn" aria-label="Закрыть" onClick={close}>
            <X size={21} />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  )
}
export function Qty({ card, send, t, disabled }: { card: Card; send: Send; t: T; disabled?: boolean }) {
  return (
    <div className="qty">
      <button
        aria-label={t('Уменьшить', 'Азайту') + ' ' + card.name}
        disabled={disabled}
        onClick={() => send({ type: 'less', id: card.id }, '− ' + card.name)}
      >
        {card.qty === 1 ? <Trash2 size={14} /> : <Minus size={14} />}
      </button>
      <b>{card.qty}</b>
      <button
        disabled={disabled}
        aria-label={t('Увеличить', 'Көбейту') + ' ' + card.name}
        onClick={() => send({ type: 'more', id: card.id }, '+ ' + card.name)}
      >
        <Plus size={14} />
      </button>
    </div>
  )
}
export function Lines({
  lines,
  t,
  send,
  disabled,
}: {
  lines: Card[]
  t: T
  send?: Send
  disabled?: boolean
}) {
  const [expanded, setExpanded] = useState('')
  return (
    <div className="lines">
      {lines.map((f) => (
        <div className="line dishLine" key={f.id}>
          <button
            className="dishToggle"
            aria-expanded={expanded === f.id}
            onClick={() => setExpanded(expanded === f.id ? '' : f.id)}
          >
            <Photo f={f} />
            <span>
              <b>
                {f.name} {f.spicy && <Flame size={14} className="red" />}
              </b>
              <small>
                {f.portion && f.portion + ' · '}
                {f.qty} × {amount(f.price)}
              </small>
              <small className="seeInfo">
                {expanded === f.id ? t('Свернуть', 'Жабу') : t('Состав и подача', 'Құрамы мен ұсынылуы')}
              </small>
              {f.note && <small className="warn">{f.note}</small>}
            </span>
          </button>
          <div className="price">
            <strong>{amount(f.qty * f.price)}</strong>
            {send && <Qty disabled={disabled} t={t} card={f} send={send} />}
          </div>
          {expanded === f.id && <DishInfo f={f} t={t} />}
        </div>
      ))}
    </div>
  )
}
export function StatusTag({ status, t }: { status: string; t: T }) {
  return <span className={'status ' + status}>{t(...knownStatus[status])}</span>
}
export function OrderCard({ order, t }: { order: Order; t: T }) {
  const mode = order.geo.mode === 'delivery'
  return (
    <article className="orderCard">
      <div className="spread">
        <b>№{order.id}</b>
        <StatusTag t={t} status={order.status} />
      </div>
      <h3>{order.restaurant}</h3>
      <div className="caption">
        {mode ? t('Доставка', 'Жеткізу') : t('Самовывоз', 'Өзім аламын')} · {stamp(order.geo.time!)}
      </div>
      <Lines lines={order.lines} t={t} />
      <div className="spread">
        <b>{t('Блюда', 'Тағамдар')}</b>
        <strong>{amount(order.subtotal)}</strong>
      </div>
      {mode && (
        <p className="caption">
          {order.free
            ? t('Доставка бесплатно', 'Жеткізу тегін')
            : t('Курьер от ', 'Курьер ') +
              amount(order.deliveryFloor) +
              t(', цену уточнит оператор', ', бағасын оператор нақтылайды')}
        </p>
      )}
    </article>
  )
}
export function Cart({
  data,
  send,
  close,
  t,
  busy,
  openMenu,
}: {
  data: Snapshot
  send: Send
  close: () => void
  t: T
  busy: boolean
  openMenu: () => void
}) {
  const s = data.state
  return (
    <Drawer title={t('Корзина', 'Себет')} close={close}>
      <div className="drawerScroll">
        {s.lines.length ? (
          <>
            <h3>{s.restaurant}</h3>
            <Lines lines={s.lines} t={t} send={send} disabled={busy} />
            {s.budget !== undefined && (
              <div className="budget">
                <div className="spread">
                  <span>{t('Бюджет', 'Бюджет')}</span>
                  {amount(s.budget)}
                </div>
                <div className="track">
                  <div
                    className={s.total > s.budget ? 'over' : ''}
                    style={{ width: Math.min(100, (100 * s.total) / Math.max(s.budget, 1)) + '%' }}
                  />
                </div>
                {s.total > s.budget && (
                  <small>
                    {t('Сверх бюджета', 'Бюджеттен артық')} · {amount(s.total - s.budget)}
                  </small>
                )}
              </div>
            )}
            <button className="linkButton" onClick={openMenu}>
              <Plus size={17} />
              {t('Добавить из меню', 'Мәзірден қосу')}
            </button>
          </>
        ) : (
          <div className="empty">
            <ShoppingBag />
            <h3>{t('В корзине пока пусто', 'Себет әзірге бос')}</h3>
            <button className="filled" onClick={openMenu}>
              {t('Открыть меню', 'Мәзірді ашу')}
            </button>
          </div>
        )}
        {data.orders.length > 0 && (
          <>
            <h3>{t('Мои заказы', 'Тапсырыстарым')}</h3>
            {data.orders.map((o) => (
              <OrderCard key={o.id} order={o} t={t} />
            ))}
          </>
        )}
      </div>
      {!!s.lines.length && (
        <footer>
          <div className="spread">
            <b>{t('За блюда', 'Тағамдар')}</b>
            <strong>{amount(s.total)}</strong>
          </div>
          <p className="caption">
            {t('Условия доставки уточним в чате.', 'Жеткізу шарттары чатта нақтыланады.')}
          </p>
          <button
            className="filled full"
            disabled={busy}
            onClick={() => {
              close()
              if (s.step === 'offer' && !s.alternative) void send(t('Оформить', 'Рәсімдеу'))
            }}
          >
            {s.step === 'offer' && !s.alternative
              ? t('Оформить', 'Рәсімдеу')
              : t('Продолжить в чате', 'Чатқа оралу')}
            <ArrowRight size={18} />
          </button>
        </footer>
      )}
    </Drawer>
  )
}
export function Alert({ text }: { text: string }) {
  return (
    <div className="toast" role="status">
      <Check size={16} />
      {text}
    </div>
  )
}
