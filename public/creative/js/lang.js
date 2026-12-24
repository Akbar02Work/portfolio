// Site language. The markup is written in Russian; English replaces it by this dictionary before anything else runs.
import { arrive, makeSwitch } from "./switch.js";
import { isDark, makeTheme } from "./theme.js";
import { screenURL } from "./screens.js";

const root = document.documentElement;
export const lang = root.lang === "en" ? "en" : "ru";
const EN = {
  "Остановить смену слов": "Pause changing words", "Продолжить смену слов": "Resume changing words",
  "Остановить смену этажей": "Pause floor changes", "Продолжить смену этажей": "Resume floor changes",
  "Пауза записи": "Pause the recording", "Остановить озвучивание названия": "Stop reading the name",
  // Navigation, contacts, footers
  "Главная": "Main", "Проекты": "Projects", "Обо мне": "About", "Скачать CV": "Download CV", "Скачивается": "Downloading", "Наверх": "To top", "Следующий проект": "Next project", "Контакты": "Contact", "Версия сайта": "Site version", "Бизнес": "Business", "Креатив": "Creative", "Меню": "Menu", "Открыть меню": "Open menu", "Закрыть меню": "Close menu", "Выбрать тему": "Select theme", "Светлая": "Light", "Тёмная": "Dark", "Системная": "System",
  "На связи": "Say hello", "Закрыть": "Close", "Почта": "Email", "Телефон": "Phone",
  "Скопировать": "Copy", "Скопировано": "Copied", "Не вышло": "No luck", "скопировано": "copied", "не удалось скопировать": "could not copy",
  // Home
  "Akbar, Android-разработчик": "Akbar, Android engineer", "Акбар Азизов, Android-разработчик и основатель Lumingo.": "Akbar Azizov, Android engineer and founder of Lumingo.", "Akbar, Android-разработчик и основатель Lumingo": "Akbar, Android engineer and founder of Lumingo",
  "Люми, прыгни": "Lumi, jump", "Приложения": "Apps I", "довожу до ума": "polish", "придумываю": "build", "рисую": "sketch", "пишу": "code", "ломаю": "break", "чиню": "fix",
  "Android-разработчик,": "Android engineer,", "основатель Lumingo": "founder of Lumingo", "Скоро": "Soon", "Google Play, скоро": "Google Play, soon", "App Store, скоро": "App Store, soon", "Смотреть проект": "View project",
  "Веб": "Web",
  "Аудио расшифровывается": "Audio being transcribed", "Идёт запись": "Recording", "Готовая заметка с кратким содержанием": "Finished note with a summary", "Список заметок": "List of notes", "Говорите как есть. Получите готовую заметку.": "Say it as it comes. Get a finished note.",
  "Зачем вам испанский?": "Why Spanish?", "Цель": "Goal", "Переезд": "A move", "Работа": "Work", "Поездка": "A trip", "Экзамен": "An exam", "40 минут в день": "40 minutes a day", "часов": "hours", "за 9 месяцев": "in 9 months", "Для B1 нужно 180": "B1 takes 180", "Пример: с A2, 6 дней в неделю": "Example: from A2, 6 days a week", "Не хватает 23 часов.": "23 hours short.", "Занимайтесь по 46 минут, и успеете": "Study 46 minutes a day and you will make it", "Сегодня, 40 минут": "Today, 40 minutes",
  "Заказать еду в кафе": "Order food at a café", "12 новых фраз": "12 new phrases", "Quiero или quisiera": "Quiero or quisiera", "Диалог в кафе": "A chat at the café", "Рассказать о себе команде": "Introduce yourself to a team", "10 новых фраз": "10 new phrases", "Soy или estoy": "Soy or estoy", "Диалог на созвоне": "A chat on a call", "Спросить дорогу": "Ask for directions", "9 новых фраз": "9 new phrases", "Está или hay": "Está or hay", "Диалог на улице": "A chat in the street", "Описать картинку": "Describe a picture", "14 новых фраз": "14 new phrases", "Fue или era": "Fue or era", "Рассказ на минуту": "A one-minute story",
  "Из «хочу выучить язык» получается одна понятная задача на сегодня.": "“I want to learn a language” becomes one clear task for today.",
  "Я Акбар. Пишу": "I’m Akbar. I build", "Android-приложения для касс, ритейла и": "Android apps for checkouts, retail and", "транспорта": "transport", "в Market-R (платежи, авторизация, офлайн-восстановление; проект под NDA, поэтому экранов здесь нет)": "at Market-R (payments, sign-in, offline recovery; it is under NDA, so no screens here)", ", строю": ", run", "(свой продукт для изучения языков: веб в открытой бете, Android готовится к релизу)": "(my own language-learning product: the web is in open beta, Android is getting ready for release)", "и учусь в": "and study for a", "магистратуре": "master’s at", "БГУИР": "BSUIR", ", а бакалавриат начинал в ТУИТ и закончил тоже в БГУИР": "; I started my bachelor’s at TUIT and finished it at BSUIR too", ". Перед релизом задаю себе": ". Before a release I ask myself", "три": "three", "вопроса": "questions", ". Что будет, если связь пропадёт в момент сохранения? Смогу ли я открыть исходник, если модель ошибётся? Я проверил это на настоящем телефоне?": ". What if the connection drops just as I tap Save? Can I still open the original if the model gets it wrong? Have I tried it on a real phone?",
  "испанский": "Spanish", "французский": "French", "корейский": "Korean", "итальянский": "Italian", "немецкий": "German", "португальский": "Portuguese", "турецкий": "Turkish", "английский": "English", "русский": "Russian", "японский": "Japanese", "узбекский": "Uzbek", "польский": "Polish", "китайский": "Chinese", "белорусский": "Belarusian", "греческий": "Greek", "хинди": "Hindi", "шведский": "Swedish", "грузинский": "Georgian", "арабский": "Arabic", "казахский": "Kazakh", "чешский": "Czech", "вьетнамский": "Vietnamese", "армянский": "Armenian", "финский": "Finnish", "тайский": "Thai", "венгерский": "Hungarian", "иврит": "Hebrew", "суахили": "Swahili",
  // AI Voice Notes
  "Заметка": "The note", "Поиск": "Search", "Чат": "Chat", "Обработка": "Processing", "Цвет": "Colour",
  "AI Voice Notes, проект Акбара Азизова": "AI Voice Notes, a project by Akbar Azizov", "Android-приложение, которое превращает сбивчивую речь в короткую заметку.": "An Android app that turns rambling speech into a short note.",
  "Где обработать запись": "Where to process the recording", "Обработать на телефоне": "Process on the phone", "отправить в облако": "send to the cloud",
  "Готовая заметка": "Finished note", "Выбор: обработка на устройстве или в облаке": "Choice: process on the device or in the cloud",
  "AI Voice Notes. Приложение, которое делает из такой речи заметку": "AI Voice Notes. The app that turns talk like this into a note", "Включить запись": "Play the recording", "Говорите как есть": "Say it as it comes", "Приложение само напишет заголовок и краткое содержание. «Э-э» и «короче» туда не попадут.": "The app writes the title and the summary for you. The “um”s and “uh”s stay out of them.", "Код на GitHub": "Code on GitHub",
  "Заметка уже готова": "The note is ready", "Сверху только суть. Ниже расшифровка: всё, что вы сказали, вместе с «э-э».": "Just the point on top. Below it, the transcript: everything you said, every “um” included.", "Хватит одного слова": "One word is enough", "Поиск смотрит и в расшифровку, поэтому вспоминать название не нужно.": "Search looks inside transcripts too, so there is no title to remember.", "Спросите свои заметки": "Ask your notes", "Скоро чат будет отвечать по тому, что вы наговорили.": "Coming soon: ask questions about your recordings.",
  "Быстрая обработка": "Fast processing", "Нужна подписка Premium": "Needs Premium", "Аудио уходит в облако": "Audio goes to the cloud", "Послушать название": "Hear the name",
  "или": "or", "После загрузки модели работает без сети": "Works offline once the model is downloaded", "Аудио не уходит с телефона": "Audio stays on the phone", "Подписка не нужна": "No subscription", "Пауза": "Pause", "Включить сначала": "Play again",
  "В приложении можно сменить акцентный цвет.": "The app lets you change its accent colour.", "Покрасьте страницу": "Paint the page", "В приложении можно сменить акцентный цвет. Здесь тоже.": "The app lets you change its accent colour. So does this page.", "Цвет страницы": "Page colour", "Малиновый": "Raspberry", "Красный": "Red", "Охра": "Ochre", "Зелёный": "Green", "Бирюзовый": "Teal", "Синий": "Blue", "Фиолетовый": "Purple", "Серый": "Grey", "Чёрный": "Black",
  "Что внутри": "What’s inside", "Запись": "Recording", "Аудио лежит в приватной папке приложения. Если обработка сорвалась, заметку можно пересобрать из исходника.": "The audio stays in the app’s private folder. If processing fails, the note can be rebuilt from the original.", "Маршрут": "Route", "Для каждой заметки приложение выбирает, где её обрабатывать. Результат всегда одинаковый: заголовок, краткое содержание, расшифровка.": "For every note the app picks where to process it. The result is always the same: a title, a summary and a transcript.", "Модель": "Model", "Распознавание без сети есть для русского и английского: быстрые модели Zipformer или более точные GigaAM-v3 и Parakeet. Запускаются через sherpa-onnx. Загрузка продолжается с места обрыва, каждый файл сверяется по SHA-256.": "Offline recognition covers Russian and English: fast Zipformer models or the more accurate GigaAM-v3 and Parakeet, all on sherpa-onnx. A broken download picks up where it stopped, and every file is checked against SHA-256.", "Библиотека": "Library", "Room, поиск и закрепление. Интерфейс на Kotlin и Jetpack Compose.": "Room, search and pinned notes. The interface is Kotlin and Jetpack Compose.",
  "Следующий проект: Lumingo": "Next project: Lumingo",
  // Lumingo
  "Город": "The town", "Приложение": "The app", "Где работает": "Where it runs", "Слова": "The words", "Кафе": "The café", "Мост": "The bridge",
  "Lumingo, проект Акбара Азизова": "Lumingo, a project by Akbar Azizov", "Lumingo превращает желание выучить язык в личный маршрут с задачей на каждый день.": "Lumingo turns the wish to learn a language into a personal route with a task for every day.",
  "Хочу выучить испанский": "I want to learn Spanish", "143 сохранённых видео": "143 saved videos", "ещё один метод": "one more method", "стрик 300 дней": "a 300-day streak", "закладки на потом": "bookmarks for later", "марафон на 30 дней": "a 30-day challenge", "Lumingo. Продукт, который распутывает это желание в маршрут. Я основатель и разработчик.": "Lumingo. A product that untangles this wish into a route. I am its founder and developer.", "Теперь это маршрут": "Now it’s a route",
  "Уровень": "Level", "Сейчас A2": "A2 now", "Срок": "Deadline", "B1 за 9 месяцев": "B1 in 9 months", "Сегодня": "Today", "Люми, проводник Lumingo": "Lumi, the Lumingo guide", "Lumingo считает часы и отвечает честно. Подвигайте Люми.": "Lumingo counts the hours and answers honestly. Drag Lumi.", "B1, 180 часов": "B1, 180 hours", "Минут в день": "Minutes a day",
  "Закажите кофе на английском": "Order a coffee in Russian", "Это одна задача из Lumingo, моего продукта для изучения языков. Пройдите её вместе с Люми.": "This is one task from Lumingo, my language-learning product. Walk through it with Lumi.",
  "Привет": "Hello", "Можно мне": "Can I get", "С этих трёх слов удобно начать заказ. Дальше назовите то, что хотите.": "One word starts the order. Say it, then name what you’d like.", "Кофе": "A coffee", "Здесь «a coffee» означает одну чашку кофе. Для двух скажите «two coffees».": "Russian has no articles, so one word is enough.", "Пожалуйста": "Please", "Добавьте это слово в конце, чтобы просьба прозвучала вежливо.": "It makes the request polite, before the coffee or after it.",
  "Hello! Can I get a coffee, please?": "Здравствуйте! Можно кофе, пожалуйста?",
  "Теперь закажите": "Now order", "Заказ принят": "Order taken", "Нажимайте на слова по порядку.": "Tap the words in order.", "Ваш заказ": "Your order", "Собранные слова": "Words you picked up", "Вы заказали кофе. Это и была задача на сегодня, завтра будет следующая.": "You ordered a coffee. That was today’s task, tomorrow brings the next one.", "Почти. Начните с приветствия.": "Almost. Start with a greeting.", "Ваш кофе уже на столе": "Your coffee is on the table", "Вы заказали его в прошлый раз. Следующая задача по плану: спросить про аллергии и состав. Люми ждёт вас в Lumingo.": "You ordered it last time. Next in the plan: asking about allergies and ingredients. Lumi is waiting for you in Lumingo.", "Кофе с прошлого раза. Хотите, закажите ещё один.": "This one is from last time. Order another if you like.", "Заказать ещё раз": "Order again",
  "Гостиница": "Hotel", "Пекарня": "Bakery", "Цветы": "Flowers", "Книжный магазин": "Bookshop", "Мороженое": "Ice cream", "Аптека": "Pharmacy", "Кино": "Cinema", "Кафе «Свет»": "Café Light", "Гавань Света": "Harbour of Light", "Можно жить и работать": "Enough to live and work",

  "План по часам выполнен": "Your hours add up to B1", "Загляните в приложение": "Take a look inside the app", "Тест под ваш уровень": "A test that finds your level", "Ответили верно, и следующее задание сложнее. Ошиблись, и оно проще.": "Get it right and the next task is harder. Miss it and the next one is easier.", "Уровень без загадок": "Your level, explained", "Люми назовёт ваш уровень, на примерах из ответов объяснит, почему он такой, и подскажет, с чего начать.": "Lumi names your level, shows why with examples from your answers and suggests where to start.", "Ритм под вашу неделю": "A pace that fits your week", "Выберите дни и сколько минут готовы заниматься.": "Pick the days and how many minutes you have.", "План на каждый день": "A plan for every day", "Недели складываются из коротких задач, и видно, какая сегодня.": "See what to practise today and how it fits into your week.", "Чат с Люми": "Chat with Lumi", "Спросите, как сказать, и сразу попробуйте сами.": "Ask how to say it, then try it yourself.", "Профиль с прогрессом": "A profile that shows progress", "Дни подряд, часы учёбы и цели собраны в одном месте.": "Days in a row, hours of study and goals in one place.", "Задание теста: прочитать объявление отеля и выбрать ответ": "A test task: read a hotel notice and pick the answer", "Итог теста: стартовый уровень A2+ и лестница уровней": "Test result: starting level A2+ on the ladder of levels", "Выбор темпа, дней недели и минут в день": "Choosing the pace, the weekdays and the minutes a day", "План цели: недели, дни и готовность к поездке": "The goal’s plan: weeks, days and readiness for the trip", "Чат с Люми о том, как заказать кофе с собой": "A chat with Lumi about ordering a coffee to go", "Профиль: фотография, дни подряд, часы учёбы и цели": "The profile: a photo, days in a row, hours of study and goals", "Работает в браузере на компьютере и телефоне, ничего устанавливать не нужно.": "Runs in the browser on a computer or a phone, nothing to install.", "Я архитектор этого дома": "I’m the architect of this house", "Решил, из чего состоит Lumingo, как связаны его части и что будет, если одна из них откажет. Код по этим чертежам писал вместе с AI.": "I decided what Lumingo is made of, how its parts connect and what happens when one of them fails. I wrote the code from these drawings together with AI.", "Экраны": "Screens", "Веб на Next.js и React, Android на Kotlin и Compose. Аккаунт, план и прогресс у них общие.": "Web on Next.js and React, Android on Kotlin and Compose. They share one account, one plan and your progress.", "Вход": "Front door", "Clerk узнаёт, кто пришёл. Свои цели и чаты видит только их владелец.": "Clerk knows who has come in. Goals and chats are visible only to their owner.", "Сервер": "Server", "Проверяет запрос, выбирает модель и сверяет её ответ со схемой. Лимит запросов защищает от перегрузки.": "Checks the request, picks a model and checks its answer against a schema. A rate limit guards against overload.", "Модели": "Models", "Тест, план и чат ведут разные модели AI. Если основная не ответила, запрос уходит запасной.": "Different AI models run the test, the plan and the chat. If the main one doesn’t answer, the server tries a backup model.", "Память": "Memory", "Цели, уроки и чаты хранит Convex. Люми допишет ответ, даже если закрыть вкладку.": "Convex keeps goals, lessons and chats. Lumi finishes the answer even if you close the tab.", "Подойдёт почти везде: с друзьями, в магазине и у стойки кафе.": "The polite greeting for people you don’t know: at a café counter, in a shop, at a bank.",
  "Начали в вебе, продолжили в телефоне": "Start on the web, pick up on your phone", "Открытая бета": "Open beta", "Открыть Lumingo": "Open Lumingo", "Готовится к релизу": "Release in the works", "Нативный клиент на Kotlin и Compose. Переживает обрывы загрузки и не выполняет одно действие дважды.": "A native Kotlin and Compose client. It survives broken downloads and never runs one action twice.", "В планах": "Planned", "Swift и SwiftUI, после того как стабилизируется Android.": "Swift and SwiftUI, once Android is stable.",
  "Следующий проект: AI Voice Notes": "Next project: AI Voice Notes",
};
const miss = new Set();
/** Text of the interface in the chosen language. */
export const tr = (s) => { if (lang === "ru") return s; const k = s.replace(/\s+/g, " ").trim(), v = EN[k]; if (!v) { if (/[а-яё]/i.test(k)) miss.add(k); return s; } return /^\s*/.exec(s)[0] + v + /\s*$/.exec(s)[0]; };
export const missing = () => [...miss];

if (lang === "en") {
  document.title = tr(document.title);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode; if (/[а-яё]/i.test(n.data) && !n.parentElement.closest(".transcript")) n.data = tr(n.data); }
  const example = document.querySelector(".town .example");
  if (example) { example.textContent = tr(example.textContent); example.lang = "ru"; }
  for (const name of ["aria-label", "alt", "content", "data-chapter"]) for (const el of document.querySelectorAll(`[${name}]`)) el.setAttribute(name, tr(el.getAttribute(name)));
  for (const a of document.querySelectorAll('a[href*="_RU.pdf"]')) a.href = a.getAttribute("href").replace("_RU.pdf", "_EN.pdf");
  for (const a of document.querySelectorAll('a[href$="lumingo.me/ru"]')) a.href = "https://www.lumingo.me/en";
}
document.body.removeAttribute("lang");
// The lazy Russian src works without JS. Keep English screens hidden until the URL is selected.
for (const img of document.querySelectorAll("img[data-screen]")) {
  const url = screenURL(img.dataset.screen, lang, isDark());
  if (img.getAttribute("src") !== url) img.src = url;
  if (!img.closest(".reel")) img.loading = "eager";
}
root.classList.remove("wait");

/* The switch: remembers the choice, reopens the page in the other language and returns to the same place. */
const next = lang === "ru" ? "en" : "ru", KEY = "studio-scroll";
const remember = () => {
  const url = new URL(location.href);
  url.pathname = url.pathname.replace(/\/en$/, "").replace(/\/creative$/, "/creative/");
  if (next === "en") url.pathname = url.pathname.replace(/\/?$/, "/en");
  url.searchParams.delete("lang");
  history.replaceState(history.state, "", url);
  try { localStorage.setItem("locale", next); } catch { window.name = `locale=${next};y=${scrollY / innerHeight}`; }
  try { sessionStorage.setItem(KEY, String(scrollY / innerHeight)); } catch { /* opens at the top */ }
};
/** The language and the theme for `box`; `business` is the link to the other version beside them. */
export const settings = (box, business) => {
  box.append(makeSwitch(lang, remember), makeTheme(tr, box.matches(".tools")));
  if (lang === "en") business.href = business.getAttribute("href").replace(/^\.\.\/ru\/?/, "../");
  // Business follows the stored choice, so it opens in the language of this page.
  business.addEventListener("click", () => { try { localStorage.setItem("locale", lang); } catch { /* the address alone decides */ } });
};
settings(document.querySelector(".nav div"), document.querySelector(".nav .vs a"));
arrive();
{
  let y = null;
  try { y = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { y = /;y=([\d.]+)/.exec(window.name)?.[1] ?? null; window.name = window.name.replace(/;y=[\d.]+/, ""); }
  const ratio = Number(y);
  if (!location.hash && y?.trim() && Number.isFinite(ratio) && ratio >= 0) {
    history.scrollRestoration = "manual";
    addEventListener("load", () => {
      const top = ratio * innerHeight;
      if (top <= document.documentElement.scrollHeight) scrollTo({ top, behavior: "instant" });
      history.scrollRestoration = "auto";
    }, { once: true });
  }
}
