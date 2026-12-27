import { norm } from './catalog'
import type { ModelHints } from './types'
/** A small supervised prototype classifier, fitted locally from team examples.
 * Character 3–4 grams make the model tolerant of incomplete words and typos.
 * It predicts search tags, never prices, dish IDs, quantities or permissions. */
const samples: Record<string, string> = {
  'cuisine:asian':
    'хочу азиатское|азиатская кухня|что-нибудь по-азиатски|паназиатское|что нибудь из азии|азиат тағамдары|азия тағамынан|шығыс азиядан тамақ|asian food|корейская еда',
  'cuisine:kazakh':
    'национальная кухня|казахская еда|казахское блюдо|қазақтың ұлттық тағамы|қазақша тамақ|ұлттық ас|дәстүрлі тағамдар|казактын тамагы|kazakh food',
  'cuisine:uzbek':
    'по узбекски|узбекская еда|узбекское|өзбек асханасы|вкус ташкента|самаркандская кухня|өзбекше тамақ|uzbek food',
  'cuisine:turkish':
    'традиции стамбула|турецкая еда|турецкое|турецкий фастфуд|түрікше тағам|түркия тағамдары|turkish food',
  'mood:light':
    'что-то легкое|легкий ужин|не тяжелое|хочу сохранить фигуру|сижу на диете|после спортзала|слежу за фигурой|не хочу переедать|без тяжести|асқазанға ауыр болмасын|жеңіл тамақ|майлы емес|калориясы аз|пайдалы ас|low calorie',
  'mood:hearty':
    'плотно поесть|насытиться|очень голоден|урчит живот|волчий аппетит|проголодался|голодная|много энергии|сытно пообедать|сильно проголодались|қатты қарным ашты|тойып алғым келеді|қарын ашты|тойымды тағам|аш отырмын|татымды тұшымды|hungry',
  'mood:snack':
    'на ходу|быстро перекусить|маленький перекус|пожевать чего нибудь|до ужина|жүрек жалғау|жүрек жалғағым келеді|тіске басар|тез жеп алуға|аздап тамақтану|snack',
  'mood:date':
    'романтический вечер|ужин при свечах|первое свидание|на годовщину|девушке сюрприз|вдвоем с любимой|қызбен кездесу|жұбайыммен кездесемін|ерекше кеш|романтика',
  'mood:warm':
    'хочу согреться|замерз на улице|мороз на улице|продрогли|что-то горяченькое|как у мамы дома|согревающее|тоңып қалдым|ыстық бірдеңе|күн суық|жаңбыр жауып тұр|жылынғым келеді|жеңгемнің үйіндегідей',
  'mood:breakfast':
    'поздний завтрак|с утра|ранним утром|позавтракать|к утреннему столу|утренний прием пищи|бранч|таңғы ас|таңертең не жеймін|таңғы тамақ|breakfast',
  'mood:office':
    'коллективный обед|коллегам в офис|заказ для команды|ланч на работу|сотрудникам обед|покормить весь отдел|на совещание|кеңседегі әріптестеріме|әріптестерге түскі ас|командаға түскі ас|office lunch',
  'mood:kids':
    'накормить малышей|для маленького сына|детские блюда|что поесть ребенку|для дочки|балаларға тамақ|балама не алсам болады|балама тағам|бүлдіршіндерге|kids meal',
  'dish:dessert':
    'сладенького|к чаю|хочется сладостей|порадовать сладкоежку|тәтті нәрсе|шайға бірдеңе|десерты|sweet treat',
  'dish:coffee':
    'взбодриться|выпить кофейку|кофейный напиток|сергітетін кофе|кофе ішкім келеді|coffee please',
  'dish:drink':
    'жарко|утолить жажду|прохладного|попить|освежиться|шөлімді қандырғым келеді|салқын сусын|шөлдеп тұрмын|су ішкім келеді|thirsty',
  'dish:doner': 'донеры|дёнер|донар|турецкое мясо в лепешке|донер алғым келеді|doner kebab',
  'dish:besh':
    'бешбармак|бешпармак|бесбармақ|беспармак|ет асу|қазақша ет|асылған ет|бесбармак жегім келеді',
  'dish:plov': 'плов|палау|палауды|среднеазиатский плов|ош палау|плоф|пловчик',
  'dish:ramen': 'рамен|раменчик|рамэн|японская лапша в бульоне|рамен жегім келіп тұр|ramen',
  'dish:pizza': 'пицца|пиццу|пицца на тонком тесте|пиццаны|пиццаға|pizza',
  'dish:sushi': 'роллы|японские роллы|суши|сет роллов|суши мен ролл|ролдарды|сушиге|sushi',
  'dish:manty': 'манты|мантышки|мәнті|мәнтіні|манты беремісің|манты етпен',
  'dish:soup': 'супчик|лапша в бульоне|на первое|супа|сорпа ішкім келеді|ыстық сорпа|көже|soup',
}
function grams(text: string) {
  const out = new Set<string>()
  for (const w of norm(text).split(' ')) {
    if (
      w.length < 3 ||
      /^(хочу|хотим|маган|бизге|керек|один|адамга|адам|человек|тысяч|надо|мен|бирдене|мне|заказ|дайте|что|есть|какой|бар|болсын|нужен|болама|можно|алгым|келеди|пожалуйста|только|тамак|закажи|жегим|нужна|блюдо|еду|чтонибудь|нибудь|как|денег|сегодня|двое|[0-9]+)$/.test(
        w
      )
    )
      continue
    const word = '~' + w + '$'
    for (let n = 3; n <= 4; n++) for (let i = 0; i <= word.length - n; i++) out.add(word.slice(i, i + n))
  }
  return [...out]
}
const labels: string[] = [],
  lengths: number[] = [],
  index = new Map<string, number[]>()
for (const [key, group] of Object.entries(samples))
  for (const text of group.split('|')) {
    const id = labels.length,
      features = grams(text)
    labels.push(key)
    lengths.push(features.length)
    for (const g of features) {
      const ids = index.get(g) || []
      ids.push(id)
      index.set(g, ids)
    }
  }
export const sampleCount = labels.length
export function inferLocal(text: string): ModelHints {
  const g = grams(text)
  if (!g.length) return {}
  const overlap = new Map<number, number>()
  for (const f of g) for (const i of index.get(f) || []) overlap.set(i, (overlap.get(i) || 0) + 1)
  let score = 0,
    tag = ''
  for (const [i, count] of overlap) {
    const sim = count / Math.sqrt(lengths[i] * g.length)
    if (sim > score && count >= 4 && count / lengths[i] >= 0.49) {
      score = sim
      tag = labels[i]
    }
  }
  if (score < 0.44) return {}
  const [key, val] = tag.split(':')
  return { [key]: val }
}
