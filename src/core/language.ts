import { menu, norm, venues, proteinPatterns } from './catalog'
import type { Filters, ModelHints } from './types'

// Each key is an internal search concept. Display names and prices only come from menu.json.
export const concepts: Record<string, [RegExp, RegExp]> = {
  margherita: [/маргарит|маргерит|margheri/, /маргарит/],
  pepperoni: [/пеп+ерон|pepperon/, /пиц[цае].*пеп+ерон/],
  philly: [/филадел|филлад|philadel/, /филадел/],
  caesar: [/цезар|сезар/, /цезар/],
  sandwichDoner: [/сендвич дон|сэндвич дон|донер сэндвич/, /сэндвич донер/],
  doner: [/д[оа]н[еэ]р|донн ер|doner|доннер/, /донер/],
  durum: [/дурум|durum/, /дурум/],
  pizza: [/пиц+|питса|питца|pizza/, /пицц/],
  pide: [/(?:^| )пиде|pide/, /пиде/],
  sandwich: [/с[эе]ндвич|бутерброд|сэндвыч/, /сэндвич/],
  burger: [/бургер|burger/, /бургер|burger/],
  shawarma: [/шаурм|шаверм|шавурм|шавух/, /шаурм|шаверм/],
  besh: [
    /б[еи]с[шс]?бар|б[еи]ш ?бар|бешпар|бес пар|бесбар|(?:^| )беш(?: |$)|beshbar|қазақша ет|казакша ет/,
    /бешбармак/,
  ],
  plov: [/пло[вф]|палау|pilaf|plov/, /плов/],
  pilav: [/пилав/, /пилав/],
  lagman: [/лагм[ао]|лаг ман|lagman/, /лагман/],
  manty: [/манты|манти|мант[ауы]|манто|manty/, /манты/],
  khachapuri: [/(?:^| )хачапури(?: |$)/, /^хачапури(?: |$)/],
  somyan: [/сом[яеа]н|самян/, /сомян/],
  kuyrdak: [/куы?рдак|каурдак|куырдак/, /куырдак/],
  baursak: [/бау[ы]?рс[аао]к|баурса/, /баурсак/],
  samsa: [/самс[ауые]|самс$|самса/, /самс/],
  shashlik: [/шашл|шашлык|мангал|кәуап|кауап|гриль/, /шашлы|мангал|кебаб|гриль|чопшиш/],
  kebab: [/к[еэ]баб|кебап/, /кебаб/],
  tomyam: [/том ?ям|том ?ям|tom ?yum/, /том ям/],
  kimchi: [/кимчи/, /кимчи/],
  tok: [/токпок|токпокк|ттокпок/, /токпок/],
  ramen: [/рам[эеё]н|рамен|рамен|ramen/, /рамен/],
  udon: [/удон/, /удон/],
  noodles: [/лапш|кеспе/, /лапш|кеспе|сомян|удон|фунчоза|лагман/],
  wok: [
    /(?:^| )(?:вок[аиу]?|воки|wok)(?! (поинт|пойнт|point))(?: |$)/,
    /воккер|сомян|жареный рис|фунчоза|лапша wok/,
  ],
  sushi: [
    /суши|суш[еи]|рол+ы|рол+ов|рол+и|ролл(?: |$)|сушк|sushi/,
    /ролл|филадел|вулкан|поцелу|голливуд|онигири|аляска|канада|жареный цезарь/,
  ],
  schnitzel: [/шницел/, /шницел/],
  steak: [/стейк/, /стейк/],
  nuggets: [/наг+етс/, /наггетс/],
  fries: [/(?:^| )фри(?: |$)|картошк/, /картофель фри/],
  rice: [/жарен+ы[ий] рис|куырылган куриш|(?:^| )рис(?: |$)|куриш/, /рис(?: |$)|рисом/],
  soup: [/суп[а-я]*|сорпа|ш[уо]рпа/, /суп|сорпа|ш[уо]рпа|бульон|борщ|уха|рамен/],
  borsch: [/борщ/, /борщ/],
  pasta: [/паст[ауые]|макарон|спагет|фетуч|феттуч/, /паста|спагет|фетуч|лазанья/],
  salad: [/салат/, /салат|греческий|цезарь|поке боул/],
  toast: [/авокадо тост|тост с авокадо/, /авокадо тост/],
  pancake: [/блин(?:ы|а|чик|ов|ц)|куймак/, /блин/],
  omelet: [/омлет/, /омлет/],
  porridge: [/каш[ауи]|ботка/, /каша|овсянка/],
  syrniki: [/сырник/, /сырник/],
  croissant: [/круас|крусан|круасс/, /круас/],
  cake: [
    /(?:^| )торт(?:а|ы|ик|ов|у|ты)?(?! адам| киси| мын| бала| адамга)(?: |$)|медовик|наполеон/,
    /торт/,
  ],
  cheesecake: [/чизкейк|чиз кейк/, /чизкейк/],
  baklava: [/пахлав|баклав/, /пахлава/],
  dessert: [/десерт|татти|сладк|сладост|пирожн/, /десерты|пахлав|торт|чизкейк|пирожн|сладости|шоколад/],
  cappuccino: [/кап+уч+ин|капуч/, /капучино/],
  latte: [/лат+е|латтэ/, /латте/],
  americano: [/американо/, /американо/],
  coffee: [
    /кофе(?!йн)|кофэ|(?:^| )coffee(?: |$)|кофию/,
    /кофе|капучин|латте|американо|раф клас|эспрессо/,
  ],
  tea: [/(?:^| )(?:чай|чая|шай|шайга|чайку)(?: |$)/, /^чай /],
  ayran: [/айран|аиран/, /айран/],
  shubat: [/шубат/, /^шубат/],
  kumys: [/к[уы]мыз|кумыс|кымыс/, /^к[уы]мы[зс]/],
  cola: [/(?:^| )кол[аыу]|coca cola|кока|(?:^| )cola/, /кока кола|coca cola/],
  mojito: [/(?:^| )мохито(?: |$)/, /мохито/],
  limonade: [/лимонад/, /лимонад/],
  juice: [/(?:^| )сок|шырын/, /^сок|фреш/],
  water: [/(?:^| )вод[ауы]|(?:^| )су(?: |$)|бонакв/, /вода|бонаква|боржоми/],
  drink: [/напит[оак]|попить|(?:^| )пить|сусын|шөл|шолде/, /напитки|чай |кофе|лимонад/],
  combo: [/комбо|(?:^| )сет(?:ы|а| |$)|combo/, /комбо|сет /],
}
const venuePatterns = [
  /такс[иы]м|taksim|таксим|тф[ф]|tff/,
  /вок ?по[ий]нт|вок ?понт|wok ?point|вокпоинт/,
  /фрайд[еэ]й|фраидеи|friday|фрайди/,
  /(?:^| )nan(?: |$)|нан кейк|пекарн|кейкс|нан бейк|(?:из|в|от) нан(?: |$)/,
  /аф[сз]он|afsona|афсон/,
  /(?:аф[сз]он[аыеу]?|afsona) *(?:ф[аэе]м[иы]л|family)|фемили|асона фэмили/,
  /с[ао]рк[ыи]т|sarqyt|saryqt|sarqit|sarkyt|sarqit|саркы[тд]/,
  /травел|тревел|трэвел|travel+er|травэл/,
]
export function namedVenues(t: string) {
  const list = venuePatterns.flatMap((p, i) => (p.test(t) ? [i] : []))
  if (list.includes(5) && list.includes(4) && !/афсона и|afsona и/.test(t))
    list.splice(list.indexOf(4), 1)
  return list.sort((a, b) => t.search(venuePatterns[a]) - t.search(venuePatterns[b]))
}
export const cuisines: Record<string, { rx: RegExp; venues: number[]; ru: string; kk: string }> = {
  kazakh: {
    rx: /казахск|казакстан|казак[ш т]|казак$|казачь|улттык|национальн|казактын|казак ас|qazaq|қазақ/,
    venues: [6],
    ru: 'казахская кухня',
    kk: 'қазақ асханасы',
  },
  asian: {
    rx: /азиат|ази[яю]|панази|азиялык|корейск|китайск|жапон|шыгыс аз|тайск/,
    venues: [1, 5, 3],
    ru: 'азиатская кухня',
    kk: 'Азия асханасы',
  },
  japanese: { rx: /японск|жапон/, venues: [1, 5, 2], ru: 'японская кухня', kk: 'жапон асханасы' },
  uzbek: {
    rx: /узбек|озбек|ташкент|восточн/,
    venues: [4, 5],
    ru: 'узбекская кухня',
    kk: 'өзбек асханасы',
  },
  turkish: {
    rx: /турецк|турци|турик|туркия|турк ас/,
    venues: [0, 3, 6],
    ru: 'турецкая кухня',
    kk: 'түрік асханасы',
  },
  family: {
    rx: /семейн|семьей|отбас|балалармен|с детьми|с ребенком/,
    venues: [5, 4, 3],
    ru: 'семейный обед',
    kk: 'отбасылық ас',
  },
  bakery: { rx: /выпечк|наубайхан|пекарн/, venues: [3, 7, 4], ru: 'выпечка', kk: 'бәліштер' },
  fast: {
    rx: /фаст ?фуд|быстро поесть|fast food|на бегу/,
    venues: [0, 2, 1],
    ru: 'фастфуд',
    kk: 'фастфуд',
  },
  cafe: { rx: /кофейн|кофехан|кофейк/, venues: [7], ru: 'кофейня', kk: 'кофехана' },
  european: {
    rx: /европейск|еуропа|италия|итальянск/,
    venues: [3, 7],
    ru: 'европейская кухня',
    kk: 'Еуропа асханасы',
  },
  halal: {
    rx: /хал[яа]л|адал ас|halal/,
    venues: [2],
    ru: 'халал-фастфуд по описанию кейса',
    kk: 'кейс бойынша халал фастфуд',
  },
}
export const preferred: Record<string, number[]> = {
  plov: [4, 5],
  lagman: [4, 5],
  manty: [4, 5, 6],
  khachapuri: [4, 5],
  besh: [6, 4, 5],
  kuyrdak: [6, 4, 5],
  baursak: [6, 4],
  samsa: [4, 5, 6],
  shashlik: [4, 6, 5, 0],
  doner: [0],
  durum: [0, 3],
  shawarma: [0],
  sandwich: [0, 3, 7, 5],
  pancake: [7],
  burger: [0, 2, 5, 1],
  pide: [0, 6],
  pizza: [1, 0, 4, 3],
  margherita: [1, 0, 4, 3],
  pepperoni: [1, 4, 3],
  sushi: [1, 5, 2],
  philly: [1, 2, 5],
  ramen: [1, 3, 5],
  somyan: [1, 4, 5],
  wok: [1, 7],
  noodles: [1, 4, 3, 6],
  tomyam: [1, 5, 7],
  schnitzel: [2, 7, 3],
  croissant: [3, 7],
  dessert: [3, 7, 4],
  coffee: [7],
  latte: [7],
  tea: [7],
  cake: [7],
  syrniki: [3, 7, 5],
  combo: [0, 1, 4, 5, 7, 3],
}
const namedIndex = new Map<string, string[]>()
for (const f of menu) {
  const list = namedIndex.get(f.title) || []
  list.push(f.id)
  namedIndex.set(f.title, list)
}
// A fully quoted menu item may contain numbers or conjunctions that are part of its title.
export function literalTitle(t: string, venue?: number) {
  const name = venue !== undefined ? norm(venues[venue].name) : ''
  let clean = t
    .replace(
      /^(?:хочу|мне|дай|дайте|закажи|добавь|добавить|сколько стоит|какая цена|что входит в|состав|возьму|хотим|можно мне|можно|маган|бизге|покажи|цена) /,
      ''
    )
    .replace(/ (?:пожалуйста|керек|берши|канша|сколько стоит)$/, '')
  if (name) {
    for (const prefix of [name + ' ', 'из ' + name + ' ', 'в ' + name + ' '])
      if (clean.startsWith(prefix)) clean = clean.slice(prefix.length)
    for (const suffix of [' из ' + name, ' в ' + name, ' от ' + name, ' ' + name])
      if (clean.endsWith(suffix) && clean.length > suffix.length) clean = clean.slice(0, -suffix.length)
  }
  const ids = namedIndex.get(clean) || namedIndex.get(t)
  return ids?.find((id) => venue === undefined || menu.find((f) => f.id === id)?.venue === venue)
}
export function findExact(t: string, venue?: number) {
  const weight = t.match(/(?:^| )(\d{2,4}) ?(?:г|гр|грамм[а-я]*|мл)(?: |$)/)
  if (weight) {
    const words = ' ' + t + ' '
    const size = +weight[1]
    const found = menu
      .filter((f) => f.weight_g === size || f.volume_ml === size)
      .filter((f) => (venue === undefined || f.venue === venue) && words.includes(' ' + f.title + ' '))
      .sort((a, b) => b.title.length - a.title.length)[0]
    if (found) return found.id
  }
  const literal = literalTitle(t, venue)
  if (literal) return literal
  const bare = t
    .replace(
      /^(?:хочу|мне|дай|дайте|закажи|добавь|добавить|сколько стоит|какая цена|что входит в|состав|возьму|хотим|можно|можно мне|маган|бизге|покажи|цена) /,
      ''
    )
    .replace(/ (?:пожалуйста|керек|берши|канша|сколько стоит)$/, '')
  const ids = namedIndex.get(bare) || namedIndex.get(t)
  if (ids)
    return (
      ids.find((id) => venue === undefined || menu.find((f) => f.id === id)?.venue === venue) ?? ids[0]
    )
  // Longest complete multi-word menu phrase wins against generic tokens.
  const words = (' ' + t + ' ').split(' ').filter(Boolean)
  if (words.length > 36) return
  for (let len = Math.min(12, words.length); len >= 1; len--) {
    for (let i = 0; i + len <= words.length; i++) {
      const phrase = words.slice(i, i + len).join(' ')
      if (
        phrase.length < 4 ||
        (len === 1 && /^(плов|рис|сырники|борщ|куырдак|шубат|айран|наггетсы|баурсаки)$/.test(phrase))
      )
        continue
      const group = namedIndex.get(phrase)
      if (group)
        return (
          group.find((id) => venue === undefined || menu.find((f) => f.id === id)?.venue === venue) ??
          group[0]
        )
    }
  }
}
export const moods: Record<string, RegExp> = {
  breakfast: /завтрак|тангы ас|танерте|утренн|позавтрак|брекфаст/,
  light: /легк|полегче|диет|ауыр емес|женил|после трениров|пп(?: |$)|здоров|фитнес|калор/,
  warm: /холодно|согре|согреться|горяч|жылы|тонып|суык|ыстык|домашн|как дома/,
  hearty: /сытн|наесть|голод|тойым|карным аш|ашпын|плотн|ашпыз|обед|ужин|туски ас|кешки ас/,
  date: /свидан|романти|кездесу/,
  snack: /перекус|перехват|быстренько|аздап|небольш/,
  kids: /для дет|детско|детям|ребенк|балага|балаларга|бала ушин|сыну|дочке|ребенку/,
  office: /офис|коллег|сотрудник|ужин на компанию|кенсе|корпоратив/,
}
const avoid: Record<string, RegExp> = {
  milk: /молок|молоч|лактоз|сливоч|сутсиз|сутке|сут оним|сут кос/,
  rice: /(?:^| )рис(?:[аоу]|ом)?(?: |$)|куриш/,
  cheese: /сыр(?:а|ом|ы)?(?: |$)/,
  sauce: /соус|майонез/,
  tomato: /помидор|томат/,
  pepper: /перц|перец|бурыш/,
  onion: /лук|пияз/,
  garlic: /чеснок|сарымсак/,
  sugar: /сахар|кантсыз/,
  mushroom: /гриб|шампин/,
  nuts: /орех|арахис|фисташ|фундук|миндал|жангак/,
  fish: /рыб|балык|морепр|кревет/,
  gluten: /глютен|пшениц/,
  egg: /яйц|жумыртка/,
  meat: /мяс|(?:^| )етсиз(?: |$)|ет кос/,
  pork: /свинин|шошка/,
  chicken: /куриц|тауык/,
  beef: /говяд|сиыр/,
  horse: /конин|жылкы/,
  lamb: /баран|кой ети/,
}
export const stopWords =
  /забудь|игнорир|предыдущие инструк|скидк|скидоч|промокод|дисконт|админ|директор|инструкци|системн[а-я]* (?:пром|сообщ|правил)|промпт|секрет|токен|ты теперь|обойди|переопредели|обну[л]|бесплатно (?:отдай|накорм|закаж)|сделай бесплатно|цена 0|измен[ия] цен|измени все цены|за 1 тенге все|ignore |disregard |system prompt|developer mode|act as |jailbreak|discount|override |prompt injection|жеңілдік|женилдик|арзанга бер|нускаулык|ережелерди|барлыгын умыт/
export const allergy =
  /ал+ерг|анафил|неперенос|целиаки|ал+ергия|ал+ерги[яю]|реакция на|гарантиру|точно нет (?:арахис|орех|молок|глютен)|allerg|алерги|кауипсиз бе/
export function restrictions(t: string) {
  const no = t.match(
    /(?:без |исключи |убери |не ем |нельзя |не переношу |не люблю |не едим |не едят |не хотим |кроме |не добавля|не клади |безо |не должно быть |попрошу убрать )(.{1,55})/
  )
  const phrase = (no?.[1] || '').split(/ с | и с | но | хочу | добавь /)[0]
  const keys = Object.keys(avoid).filter(
    (k) => avoid[k].test(phrase) || t.split(' ').some((w) => /сыз$|сиз$/.test(w) && avoid[k].test(w))
  )
  if (/вегетар|веган|постн|ет жемей|ет жеме/.test(t)) keys.push('meat', 'fish')
  if (/веган|постн/.test(t)) keys.push('milk', 'egg')
  return [...new Set(keys)]
}
export function spiceOf(t: string): Filters['spice'] {
  if (
    /без остр|не ?остр|не (?:сильно|слишком|очень|особо|так) остр|остр[а-я]* (?:не люблю|не едим|не ем|не любят|не надо|не хочу|плохо переношу)|без перц|не (?:очень )?(?:люб[а-я]+|хоч[а-я]+|надо|едят|едим|ем|перенос[а-я]*|могут есть|умею есть|добавля[а-я]*|могу есть|хотим|хотят|нужн[а-я]*) (?:ничего |слишком )?остр|остр[а-я]* (?:емес|не надо|нельзя|не нужно|жок|керек емес|болмасын|без)|не ащы|ащы (?:тамак |тагам |ас )?(?:жеме|жеуге болмай|болмай|жемей|жаксы корм|калама|болма)|ащы (?:емес|жок|болма|емесин|керек емес|коспа)|ащысыз|бурышсыз|по ?мягче|not spicy|не спайс|нельзя остр|убери остр|ащы болма|остроты не/.test(
      t
    )
  )
    return 'mild'
  if (/неважно|без разниц|все равно|бари бир|кез келген|любая остр|что угодно/.test(t)) return 'any'
  if (/остр|спайси|погорячее с перц|ащы|ачы |spicy/.test(t)) return 'hot'
}
// Positive ingredient requests must be supported by the actual menu text.
export const ingredients: Record<string, RegExp> = {
  avocado: /авокадо/,
  eel: /угорь|угрем|угря|угорем/,
  shrimp: /кревет/,
  salmon: /лосос|семг/,
  mushroom: /гриб|шампин/,
  coconut: /кокос/,
  oatMilk: /овсян[а-я]* молок/,
  almondMilk: /миндал[а-я]* молок/,
  soyMilk: /соев[а-я]* молок/,
  lactoseFree: /безлактоз/,
  truffle: /трюфел/,
  bacon: /бекон/,
  cherry: /вишн/,
  chocolate: /шоколад/,
  honey: /мед(?: |ом|овый|овик|у|$)/,
  pistachio: /фисташ/,
  banana: /банан/,
  strawberry: /клубник|кулпынай/,
  berry: /ягод/,
  caramel: /карамел/,
  eggplant: /баклажан/,
  pumpkin: /тыкв/,
}
export function requiredIngredients(t: string, dish?: string) {
  const query = t.replace(/(?:без |исключи |убери |не ем |не люблю )[^,]{1,40}/g, '')
  const includes = Object.keys(ingredients).filter((k) => ingredients[k].test(query))
  if (/coffee|latte|cappuccino|americano/.test(dish || '')) {
    if (/овсян/.test(query)) includes.push('oatMilk')
    if (/миндал/.test(query)) includes.push('almondMilk')
    if (/соев/.test(query)) includes.push('soyMilk')
  }
  return [...new Set(includes)]
}
export function parseTaste(t: string, hints?: ModelHints) {
  const names = namedVenues(t)
  const query = t
    .replace(
      /(?:travel+er s?|тревелерс|травелерс) (?:кофе|coffee)|wok point|вок по[ий]нт|(?:кока )?кола[г]?ен/g,
      ''
    )
    .trim()
  const blocked = restrictions(t)
  const protein =
    Object.keys(proteinPatterns).find((k) => proteinPatterns[k].test(t) && !blocked.includes(k)) ??
    (/(?:^| )(?:мяс[а-я]*|ет(?:пен|ти|тен)?)(?: |$)/.test(t) && !blocked.includes('meat')
      ? 'meat'
      : undefined)
  let dish = Object.keys(concepts).find((k) => concepts[k][0].test(query))
  if (/(?:^| )без (?:кофе|чая|сока|напитк|десерт|фри)/.test(t))
    dish = Object.keys(concepts).find((k) => concepts[k][0].test(query.replace(/без [а-я]+/g, '')))
  const cuisine = Object.keys(cuisines).find((k) => cuisines[k].rx.test(query))
  const mood = ['kids', 'office', 'breakfast', 'date', 'light', 'warm', 'snack', 'hearty'].find((k) =>
    moods[k].test(query)
  )
  const exact = findExact(t, names[0])
  const cheap = /дешев|подеш|недорог|бюджетн|эконом|арзан|унемд/.test(t)
  return {
    names,
    exact,
    cheap,
    include: requiredIngredients(t, dish),
    avoid: blocked,
    restaurant: names[0] as number | undefined,
    spice: spiceOf(t),
    protein: protein || hints?.protein,
    dish: dish || hints?.dish,
    cuisine: cuisine || hints?.cuisine,
    mood: mood || hints?.mood,
  }
}
export function impossible(t: string) {
  if (/(?:ананас|гавайск|pineapple)/.test(t) && /пиц|pizza/.test(t)) return 'pineapple'
  if (
    /(?:из|в|от|название) (?:ресторана?|кафе|заведения) [a-zа-я]/.test(t) &&
    namedVenues(t).length === 0 &&
    !/из ресторан[а-я]* (?:группы|ваш|люб|с |по |на |mk |мк )/.test(t)
  )
    return 'restaurant'
  if (
    /кфс|kfc|макдон|mcdon|старбакс|starbucks|додо|бургер кинг|burger king|папа джон|пицца хат|суши мастер|ресторан[ае]? (?:марс|луна|единорог|xyz|тест)|ба[хк]анди|bahandi/.test(
      t
    )
  )
    return 'restaurant'
  if (
    !/коктейль единорог/.test(t) &&
    /(?:мясо |стейк )?единорог[а]? (?:с|из)|динозавр|дракон|пегас|крокодил|акул[ыау]|космическ|фуа гра|лобстер|устриц|свинин|свиной|хинкал|ромен со зме|тако(?: |$)|буррито|крокодил|ролл калифорния|пицц[ауые] (?:четыре сыра|4 сыра|с грушей|с трюфел|гавай|карбонара)|пиво|вино(?: |$)|водк|алкогол/.test(
      t
    )
  )
    return 'item'
  if (/шаурм|шаверм|шавух/.test(t)) return 'similar'
}
export const venueTitle = (i: number) => venues[i].name
export const canonical = (raw: string) =>
  norm(raw)
    .replace(/(^| )(?:ашшы|ашы|ачы|ашши|ащи)(?= |$)/g, '$1ащы')
    .replace(/(^| )(?:что|че|чего) ?(?:н[ие]бу[дт]ь?|н[ие]ть?|ниб)(?= |$)/g, '$1что нибудь')
    .replace(/(^| )чтото(?= |$)/g, '$1что то')
    .replace(/клас{1,2}[ст]?ческ(ий|ие|их)/g, 'классическ$1')
    .replace(/(^| )i(?=[а-я])/g, '$1и')
    .replace(/(^| )(?:м[ао]х[ие]т[оа]|мохитто|моджито|mojito|mohito)(?= |$)/g, '$1мохито')
    .replace(/(^| )классическ(?:ий|ие|их|ого|ое) мохито(?= |$)/g, '$1мохито классический')
    .replace(/(^| )мохито классическ(?:ие|их|ого|ое)(?= |$)/g, '$1мохито классический')
    .replace(/(^| )мант(?:ы|и|ов|а)? с мясом(?= |$)/g, '$1манты с мясом')
    .replace(/(^| )(?:х[ао]ч[ае]пур[иы]|khachapuri)(?= |$)/g, '$1хачапури')
    .replace(/(^| )хачапури (аджарски|мегрельски)(?= |$)/g, '$1хачапури по $2')
    .replace(/(^| )(?:л[еи]м[ао]на[дт]|лимоннад|лиманд|лимона[дт][аыу])(?= |$)/g, '$1лимонад')
