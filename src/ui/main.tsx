import { portable, memory } from './memory'
import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef } from 'react'
import {
  MessagesSquare,
  MapPin,
  ShoppingBag,
  LayoutDashboard,
  ArrowUpRight,
  Menu as MenuIcon,
  Plus,
  BookOpen,
  ChevronRight,
  LoaderCircle,
  X,
  RotateCcw,
  CircleHelp,
  AlertCircle,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import '@fontsource-variable/lora'
import '@fontsource-variable/lora/wght-italic.css'
import './style.css'
import './panels.css'
import './mobile.css'
import { Brand } from './Art'
import {
  type Feature,
  type Snapshot,
  type T,
  type Catalog,
  amount,
  when,
  call,
  type Entry,
  type Send,
  ApiError,
} from './client'
import { Cart, Drawer } from './common'
import { Menu, Restaurants } from './Menu'
import { Manager } from './Manager'
import { Chat } from './Chat'
type Panel = 'none' | 'cart' | 'menu' | 'side' | 'reset' | 'about' | 'erase'
function App() {
  const [lang, setLang] = useState(memory.getItem('mk-language') === 'kk' ? 'kk' : 'ru')
  const t: T = (ru, kk) => (lang === 'ru' ? ru : kk)
  const [manager, setManager] = useState(location.hash === '#manager'),
    [panel, setPanel] = useState<Panel>(location.hash === '#menu' ? 'menu' : 'none'),
    [v, setV] = useState(-1)
  const [data, setData] = useState<Snapshot>(),
    [catalog, setCatalog] = useState<Catalog>(),
    [features, setFeatures] = useState<Feature>()
  const [history, setHistory] = useState<Entry[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [fatal, setFatal] = useState(false)
  const [clock, setClock] = useState(Date.now()),
    [net, setNet] = useState(navigator.onLine)
  const lock = useRef(false),
    last = useRef<() => void>(() => location.reload())
  const rev = useRef(0)
  function adopt(x: Snapshot) {
    rev.current = x.revision
    setData(x)
  }
  function sync(x: Snapshot) {
    adopt(x)
    setHistory(x.message ? [{ bot: x.message }] : [])
  }
  useEffect(() => {
    Promise.all([call<Feature>('health'), call<Snapshot>('state'), call<Catalog>('menu')])
      .then(([f, s, c]) => {
        setClock(f.serverTime)
        setFeatures(f)
        sync(s)
        setCatalog(c)
      })
      .catch(() => setFatal(true))
    function change() {
      setPanel(location.hash === '#menu' ? 'menu' : 'none')
      setManager(location.hash === '#manager')
    }
    function status() {
      setNet(navigator.onLine)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('online', status)
    window.addEventListener('offline', status)
    const interval = setInterval(() => setClock(Date.now()), 15000)
    return () => {
      clearInterval(interval)
      window.removeEventListener('hashchange', change)
      window.removeEventListener('online', status)
      window.removeEventListener('offline', status)
    }
  }, [])
  useEffect(() => {
    if (!data) return
    const refresh = async () => {
      if (lock.current || document.hidden) return
      try {
        const fresh = await call<Snapshot>('state')
        if (!lock.current && fresh.revision > rev.current) {
          if (fresh.messages !== data.messages || fresh.message?.text !== data.message?.text) sync(fresh)
          else adopt(fresh)
        }
      } catch {}
    }
    const timer =
      manager || data.state.step === 'done' || data.tickets.some((t) => t.status === 'open')
        ? setInterval(refresh, 9000)
        : undefined
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      clearInterval(timer)
    }
  }, [data, manager])
  useEffect(() => {
    document.documentElement.lang = lang
    memory.setItem('mk-language', lang)
  }, [lang])
  function close() {
    if (location.hash === '#menu')
      window.history.replaceState(null, '', location.pathname + location.search)
    setPanel('none')
  }
  function showMenu(i = -1) {
    setV(i)
    setPanel('menu')
  }
  function route(m: boolean) {
    close()
    location.hash = m ? 'manager' : 'guide'
    setManager(m)
  }
  async function run(path: string, body: object, success: (r: Snapshot) => void) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    last.current = () => void run(path, body, success)
    try {
      const r = await call<Snapshot>(path, body)
      success(r)
    } catch (err) {
      if (err instanceof ApiError && err.current) {
        sync(err.current)
        setError(t('Диалог уже изменился. Сверьте корзину.', 'Диалог жаңарды. Себетті тексеріңіз.'))
        last.current = () => setError('')
      } else
        setError(
          err instanceof ApiError && err.status === 429
            ? t('Слишком много запросов. Подождите минуту.', 'Сұрау көп. Бір минут күтіңіз.')
            : t('Нет связи с сервером. Повторить запрос?', 'Сервер жауап бермеді. Қайталап көрейік пе?')
        )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const send: Send = async (value, label) => {
    if (lock.current) return
    const text = typeof value === 'string' ? value : label || ''
    const privateLine = /\+?\d[\s()-]*(?:\d[\s()-]*){8,}|@/.test(text)
    setHistory((old) =>
      [
        ...old,
        { user: privateLine ? t('Контактные данные скрыты', 'Жеке деректер жасырылды') : text },
      ].slice(-80)
    )
    const input =
      typeof value === 'string'
        ? { text: value, ...(lang === 'kk' && !/[а-яәғқңөұүі]/i.test(value) ? { lang: 'kk' } : {}) }
        : { action: value, lang }
    if (panel !== 'cart' || typeof value === 'string') close()
    await run('chat', { ...input, nonce: crypto.randomUUID(), revision: rev.current }, (r) => {
      adopt(r)
      setHistory((h) => [...h, { bot: r.message }])
      if (r.message?.ticket || r.state.alternative || r.state.waitingApproval || !r.state.lines.length)
        close()
    })
  }
  function restart() {
    if (lock.current) return
    close()
    route(false)
    void run('reset', { revision: rev.current }, (r) => {
      sync(r)
      setHistory([])
    })
  }
  function freshChat() {
    if (history.length && data?.state.lines.length) setPanel('reset')
    else restart()
  }
  function erase() {
    if (lock.current) return
    close()
    void run('erase', { revision: rev.current }, () => {
      memory.removeItem('mk-demo-id-v1')
      location.hash = 'guide'
      location.reload()
    })
  }
  function update(id: string, status: string) {
    void run('status', { revision: rev.current, id, status }, adopt)
  }
  if (fatal)
    return (
      <div className="boot">
        <AlertCircle />
        <p>
          {t(
            'Не удалось загрузить меню. Проверьте соединение.',
            'Мәзір жүктелмеді. Байланысты тексеріңіз.'
          )}
        </p>
        <button className="filled" onClick={() => location.reload()}>
          <RotateCcw size={16} />
          {t('Повторить', 'Қайталау')}
        </button>
      </div>
    )
  if (!data || !features || !catalog)
    return (
      <div className="boot">
        <Brand />
        <LoaderCircle size={24} className="spin" />
      </div>
    )
  const s = data.state,
    quantity = s.lines.reduce((n, f) => n + f.qty, 0)
  const side = (
    <>
      <div className="brandLine">
        <Brand />
        <button className="iconBtn sideClose" aria-label="Закрыть" onClick={close}>
          <X size={20} />
        </button>
      </div>
      <button className="newChat" disabled={busy} onClick={freshChat}>
        <Plus size={18} />
        {t('Новый чат', 'Жаңа чат')}
      </button>
      <div className="sideNav">
        <button className={!manager ? 'isActive' : ''} onClick={() => route(false)}>
          <MessagesSquare size={18} />
          {t('Чат с гидом', 'Гидпен чат')}
        </button>
        <button onClick={() => showMenu()}>
          <BookOpen size={18} />
          {t('Всё меню', 'Барлық мәзір')}
          <span>{features.items}</span>
        </button>
      </div>
      <div className="restHeader">
        {t('Рестораны', 'Мейрамханалар')}
        <span>8</span>
      </div>
      <Restaurants venues={catalog.venues} t={t} open={showMenu} />
      <div className="sideBottom">
        <button className={'managerBtn' + (manager ? ' isActive' : '')} onClick={() => route(true)}>
          <LayoutDashboard size={18} />
          {t('Панель менеджера', 'Менеджер панелі')}
          <ArrowUpRight size={15} />
        </button>
      </div>
    </>
  )
  return (
    <div className="app">
      <aside className="sidebar">{side}</aside>
      <main>
        <header className="toolbar">
          <button
            className="iconBtn hamburger"
            onClick={() => setPanel('side')}
            aria-label={t('Навигация', 'Бөлімдер')}
          >
            <MenuIcon size={21} />
          </button>
          <button
            className="mobileBrand"
            onClick={() => setPanel('about')}
            aria-label={t('О сервисе', 'Сервис туралы')}
          >
            <Brand mini />
          </button>
          <div className="location">
            <MapPin size={17} />
            {t('Актобе', 'Ақтөбе')}
            <i />
            {when(clock)}
          </div>
          <div className="rightTools">
            <button
              className="iconBtn info"
              onClick={() => setPanel('about')}
              aria-label={t('О сервисе', 'Сервис туралы')}
            >
              <CircleHelp size={19} />
            </button>
            <div className="lang" role="group" aria-label="Язык / Тіл">
              {['ru', 'kk'].map((x) => (
                <button key={x} aria-pressed={lang === x} onClick={() => setLang(x)}>
                  {x === 'ru' ? 'RU' : 'ҚАЗ'}
                </button>
              ))}
            </div>
            <button
              className="cartBtn"
              aria-label={t('Корзина', 'Себет')}
              onClick={() => setPanel('cart')}
            >
              <ShoppingBag size={18} />
              <span>{quantity ? amount(s.total) : t('Корзина', 'Себет')}</span>
              <small>{quantity}</small>
            </button>
          </div>
        </header>
        {!net && !portable && (
          <div className="offline">
            {t('Нет сети. Сообщения не отправляются.', 'Байланыс жоқ. Хабарлама жіберілмейді.')}
          </div>
        )}
        {manager ? (
          <div className="managerScroll">
            {error && (
              <div className="error">
                {error}
                <button onClick={() => last.current()}>{t('Обновить', 'Жаңарту')}</button>
              </div>
            )}
            <Manager t={t} data={data} busy={busy} update={update} back={() => route(false)} />
          </div>
        ) : (
          <Chat
            t={t}
            data={data}
            entries={history}
            send={send}
            busy={busy}
            menu={() => showMenu(s.venue)}
            cart={() => setPanel('cart')}
            manager={() => route(true)}
            voice={features.voice}
            fail={error}
            retry={() => last.current()}
          />
        )}
      </main>
      {panel === 'side' && (
        <Drawer title={t('Навигация', 'Бөлімдер')} close={close}>
          <div className="mobileSide">{side}</div>
        </Drawer>
      )}
      {panel === 'menu' && (
        <Menu
          t={t}
          venues={catalog.venues}
          initial={v}
          close={close}
          send={send}
          current={quantity ? s.venue : undefined}
          busy={busy}
        />
      )}
      {panel === 'cart' && (
        <Cart
          t={t}
          data={data}
          send={send}
          close={close}
          openMenu={() => showMenu(s.venue)}
          busy={busy}
        />
      )}
      {panel === 'reset' && (
        <Drawer title={t('Новый чат', 'Жаңа чат')} close={close}>
          <div className="drawerScroll about">
            <p>
              {t(
                'Текущая корзина очистится. Переданные оператору заказы останутся в панели.',
                'Себет тазартылады. Бұрын расталған тапсырыстар панельде қалады.'
              )}
            </p>
            <button className="filled" disabled={busy} onClick={restart}>
              {t('Начать заново', 'Қайта бастау')}
            </button>{' '}
            <button className="chip" onClick={close}>
              {t('Назад', 'Артқа')}
            </button>
          </div>
        </Drawer>
      )}
      {panel === 'erase' && (
        <Drawer title={t('Очистить историю', 'Тарихты өшіру')} close={close}>
          <div className="drawerScroll about">
            <p>
              {t(
                'Удалить все тестовые заказы, запросы, статистику и текущую корзину в этом браузере? Вернуть их не получится.',
                'Осы браузердегі сынақ тапсырыстарын, сұрауларды, статистика мен себетті өшірейік пе? Оларды қайтару мүмкін емес.'
              )}
            </p>
            <button className="chip" onClick={close}>
              {t('Назад', 'Артқа')}
            </button>{' '}
            <button className="chip danger" onClick={erase} disabled={busy}>
              {t('Удалить данные', 'Деректерді жою')}
            </button>
          </div>
        </Drawer>
      )}
      {panel === 'about' && (
        <Drawer title={t('О сервисе', 'Сервис туралы')} close={close}>
          <div className="drawerScroll about">
            <Brand />
            <h3>{t('Прототип для QUATATHON', 'QUATATHON прототипі')}</h3>
            <p>
              {t(
                'Учебное демо команды HAHYRYHSTAN. Это не официальный сервис MK Family.',
                'HAHYRYHSTAN командасының оқу демосы. Бұл MK Family ресми сервисі емес.'
              )}
            </p>
            <p>
              {t(
                'Тестовые заказы видны в панели этого браузера. Сообщения не отправляются реальным ресторанам. Не вводите личные данные.',
                'Сынақ тапсырыстары осы браузердің панелінде көрінеді. Олар мейрамханаға жіберілмейді. Жеке дерек енгізбеңіз.'
              )}
            </p>
            <p>
              {t(
                'Источник — база MK Family от 27 декабря 2026 года. В меню нет полного состава, отметки об остроте предварительные. Цену и состав уточняет оператор.',
                'Дереккөз — MK Family мәзірі, 27 желтоқсан 2026. Толық құрамы белгісіз, ащылығы алдын ала белгіленген. Бағасы мен құрамын оператор нақтылайды.'
              )}
            </p>
            <p>
              {t(
                'Доставка ежедневно с 10:00 до 24:00. По городу бесплатно от 7 000 ₸, за городом от 15 000 ₸. Иначе от 600 ₸. Минимум 60 минут.',
                'Күн сайын 10:00–24:00. Қала ішінде 7 000 ₸, қала сыртында 15 000 ₸ бастап тегін. Әйтпесе 600 ₸ бастап. Кемінде 60 минут.'
              )}
            </p>
            <p>
              {features.ai
                ? t(
                    'Сложные запросы помогает разбирать Qwen.',
                    'Күрделі сұрақтарды талдауға Qwen көмектеседі.'
                  )
                : t(
                    'Подбор работает на локальной модели и правилах меню.',
                    'Іздеу жергілікті модель мен мәзір ережелерін қолданады.'
                  )}
            </p>
            <p>
              {t(
                'Для повтора напишите «Как в прошлый раз». История демо сбрасывается при следующем входе после семи дней без изменений.',
                '«Өткен жолғыдай» деп жазыңыз. Жеті күн өзгеріс болмаса, келесі кіргенде демо тарихы тазартылады.'
              )}
            </p>
            <button className="linkButton" onClick={() => route(true)}>
              {t('Панель менеджера', 'Менеджер панелі')}
              <ChevronRight size={15} />
            </button>
            <p>
              <button className="chip danger" disabled={busy} onClick={() => setPanel('erase')}>
                {t('Очистить историю', 'Тарихты өшіру')}
              </button>
            </p>
          </div>
        </Drawer>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
