import { AlertCircle, Flame } from 'lucide-react'
import type { T } from './client'
import index from './dish-index.json'
import './dish.css'

type Dish = {
  id: string
  name: string
  description?: string
  composition?: string
  conflict?: boolean
  hot?: boolean
  spicy?: boolean
  note?: string
}

export function Photo({ f }: { f: Dish }) {
  const tile = (index as Record<string, number>)[f.id]
  if (!Number.isInteger(tile)) return null
  return (
    <span
      aria-hidden="true"
      className={'dishPhoto sheet' + Math.floor(tile / 36)}
      style={{ backgroundPosition: (tile % 6) * 20 + '% ' + Math.floor((tile % 36) / 6) * 20 + '%' }}
    />
  )
}

export function DishInfo({ f, t }: { f: Dish; t: T }) {
  const hot = f.spicy ?? f.hot
  return (
    <div className="details dishInfo">
      <figure>
        <Photo f={f} />
        <figcaption>{t('Пример подачи · ИИ', 'Ұсыну үлгісі · ЖИ')}</figcaption>
      </figure>
      <div className="dishCopy">
        <strong>
          {f.composition
            ? t('Состав набора', 'Жиынтық құрамы')
            : t('Описание и состав', 'Сипаттама және құрамы')}
        </strong>
        <p lang={f.conflict || !(f.composition || f.description) ? undefined : 'ru'}>
          {f.conflict
            ? t(
                'Название расходится с описанием. Нужна проверка оператора.',
                'Атауы мен сипаттамасы сәйкес емес. Оператор тексеруі қажет.'
              )
            : f.composition ||
              f.description ||
              t(
                'Состав в меню не указан. Уточните у оператора.',
                'Мәзірде құрамы көрсетілмеген. Оператордан сұраңыз.'
              )}
        </p>
        {hot !== undefined && (
          <span className={'heatTag' + (hot ? ' spicyTag' : '')}>
            {hot && <Flame size={13} />}
            {hot
              ? t('Острое по меню', 'Мәзір бойынша ащы')
              : t('По меню неострое', 'Мәзір бойынша ащы емес')}
          </span>
        )}
        {f.note && (
          <p className="warn" lang="ru">
            {f.note}
          </p>
        )}
      </div>
      <small>
        <AlertCircle size={15} />
        {t(
          'Состав может быть неполным. При аллергии уточните у оператора.',
          'Құрамы толық болмауы мүмкін. Аллергия болса, оператордан сұраңыз.'
        )}
      </small>
    </div>
  )
}
