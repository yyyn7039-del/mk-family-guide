import { useState, useEffect, useRef } from 'react'
import {
  Search,
  Plus,
  MapPin,
  Flame,
  Clock,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react'
import { Drawer, Mark } from './common'
import {
  type Catalog,
  type T,
  type Send,
  type Venue,
  type FoodView,
  amount,
  call,
  ruCuisines,
  kkCuisines,
} from './client'
export function Restaurants({ venues, t, open }: { venues: Venue[]; t: T; open: (v: number) => void }) {
  return (
    <div className="restList">
      {venues.map((v, i) => (
        <button key={v.name} onClick={() => open(i)} className="rest">
          <Mark v={i} />
          <span>
            <strong>{v.name}</strong>
            <small>{t(ruCuisines[i], kkCuisines[i])}</small>
          </span>
          <ChevronRight size={15} />
        </button>
      ))}
    </div>
  )
}
type Props = {
  venues: Venue[]
  initial: number
  close: () => void
  send: Send
  t: T
  busy: boolean
  current?: number
}
export function Menu({ venues, initial, close, send, t, busy, current }: Props) {
  const [venue, setVenue] = useState(initial),
    [term, setTerm] = useState(''),
    [cat, setCat] = useState(''),
    [mild, setMild] = useState(false),
    [offset, setOffset] = useState(0),
    [result, setResult] = useState<Catalog>(),
    [expanded, setExpanded] = useState(''),
    [waiting, setWaiting] = useState(true),
    [failed, setFailed] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const ctrl = new AbortController()
    setWaiting(true)
    setFailed(false)
    const timer = setTimeout(
      async () => {
        try {
          const params = new URLSearchParams({
            q: term,
            v: String(venue),
            category: cat,
            mild: mild ? '1' : '0',
            offset: String(offset),
          })
          const r = await call<Catalog>('menu?' + params, undefined, ctrl.signal)
          if (!ctrl.signal.aborted) {
            setResult((old) => (offset > 0 && old ? { ...r, items: [...old.items, ...r.items] } : r))
            setWaiting(false)
          }
        } catch {
          if (!ctrl.signal.aborted) {
            setFailed(true)
            setWaiting(false)
          }
        }
      },
      term ? 160 : 0
    )
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [venue, term, cat, mild, offset])
  const v = venues[venue]
  function top() {
    setOffset(0)
    setExpanded('')
    list.current?.scrollTo(0, 0)
  }
  function change(i: number) {
    setVenue(i)
    setCat('')
    setTerm('')
    top()
  }
  function choose(f: FoodView) {
    close()
    void send({ id: f.id, type: 'add' }, t('Добавить', 'Қосу') + ' · ' + f.name)
  }
  const rows = result?.items || []
  return (
    <Drawer wide title={t('Меню', 'Мәзір')} close={close}>
      <div className="menuTools">
        {v ? (
          <>
            <button className="linkButton" onClick={() => change(-1)}>
              <ArrowLeft size={16} />
              {t('Все рестораны', 'Барлық мейрамхана')}
            </button>
            <div className="vhead">
              <Mark v={venue} />
              <h2>{v.name}</h2>
              <small className={v.open ? 'open' : 'warn'}>
                {v.open ? t('Открыто', 'Ашық') : t('Закрыто', 'Жабық')}
              </small>
            </div>
            {v.branches.map((b) => (
              <div key={b.address} className="branch">
                <span>
                  <MapPin size={14} />
                  {b.address}
                </span>
                <span>
                  <Clock size={14} />
                  {b.opens}–{b.closes}
                </span>
              </div>
            ))}
          </>
        ) : (
          <select
            aria-label={t('Ресторан', 'Мейрамхана')}
            onChange={(e) => change(Number(e.target.value))}
            value={venue}
          >
            <option value="-1">{t('Все 8 ресторанов', 'Барлық 8 мейрамхана')}</option>
            {venues.map((v, i) => (
              <option value={i} key={i}>
                {v.name}
              </option>
            ))}
          </select>
        )}
        <label className="search">
          <Search size={19} />
          <input
            type="search"
            placeholder={t('Найти блюдо или категорию', 'Тағамды не санатты іздеу')}
            value={term}
            onChange={(e) => {
              setTerm(e.target.value)
              setCat('')
              top()
            }}
          />
        </label>
        <div className="filters">
          <select
            aria-label={t('Категория', 'Санат')}
            value={cat}
            onChange={(e) => {
              setCat(e.target.value)
              top()
            }}
          >
            <option value="">{t('Все категории', 'Барлық санат')}</option>
            {result?.categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button
            className={'chip' + (mild ? ' active' : '')}
            aria-pressed={mild}
            onClick={() => {
              setMild(!mild)
              setCat('')
              top()
            }}
          >
            {t('Без острого', 'Ащы емес')}
          </button>
        </div>
        {!!v && (
          <button
            className="askMenu"
            onClick={() => {
              close()
              void send(t('Подбери мне блюда из ', 'Маған тамақ керек ') + v.name)
            }}
          >
            {t('Подобрать блюда в чате', 'Чатта тағам таңдау')}
            <ChevronRight size={17} />
          </button>
        )}
      </div>
      <div className="drawerScroll menuScroll" ref={list} aria-busy={waiting}>
        {failed ? (
          <p role="alert">
            {t('Не удалось загрузить меню. Повторите позже.', 'Мәзір жүктелмеді. Кейінірек қайталаңыз.')}
          </p>
        ) : !waiting && !rows.length ? (
          <div className="empty">
            <Search />
            <h3>{t('Совпадений нет', 'Ештеңе табылмады')}</h3>
            <button
              className="chip"
              onClick={() => {
                change(-1)
                setMild(false)
              }}
            >
              {t('Сбросить фильтры', 'Сүзгіні тазарту')}
            </button>
          </div>
        ) : (
          <>
            <div className="subhead">
              {t('Позиций', 'Тағамдар')} · {result?.count ?? '…'}
            </div>
            {rows.map((f) => (
              <div className="foodRow" key={f.id}>
                <div className="foodTop">
                  <button
                    className="foodText"
                    aria-expanded={expanded === f.id}
                    onClick={() => setExpanded(expanded === f.id ? '' : f.id)}
                  >
                    <b>
                      {f.name} {f.hot && <Flame className="red" size={15} />} <ChevronDown size={13} />
                    </b>
                    <small>
                      {!v && venues[f.venue]?.name + ' · '}
                      {f.category}
                      {f.portion && ' · ' + f.portion}
                    </small>
                  </button>
                  <strong>{amount(f.price)}</strong>
                  <button
                    className="iconBtn add"
                    disabled={busy || waiting}
                    aria-label={t('Добавить ', 'Қосу ') + f.name}
                    onClick={() => choose(f)}
                  >
                    <Plus size={18} />
                  </button>
                </div>
                {expanded === f.id && (
                  <div className="details">
                    <p>
                      {f.conflict
                        ? t(
                            'Название расходится с описанием. Нужна проверка оператора.',
                            'Атауы мен сипаттамасы сәйкес емес. Оператор тексеруі қажет.'
                          )
                        : f.description || t('Описание отсутствует.', 'Сипаттамасы жоқ.')}
                    </p>
                    {f.note && <p className="warn">{f.note}</p>}
                    <small>
                      <AlertCircle size={14} />{' '}
                      {t(
                        'Неполный состав. При аллергии уточните у оператора.',
                        'Толық құрам емес. Аллергия болса, оператордан сұраңыз.'
                      )}
                    </small>
                  </div>
                )}
              </div>
            ))}
            {result && rows.length < result.count && (
              <button disabled={waiting} className="chip full" onClick={() => setOffset(rows.length)}>
                {t('Показать ещё', 'Тағы көрсету')}
              </button>
            )}
          </>
        )}
      </div>
      {current !== undefined && venue !== current && (
        <footer className="caption">
          {t('Сейчас в корзине', 'Себетте')} {venues[current]?.name}.{' '}
          {t('Один ресторан на заказ.', 'Бір тапсырысқа бір мейрамхана.')}
        </footer>
      )}
    </Drawer>
  )
}
