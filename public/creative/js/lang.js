// Site language. The markup is written in Russian; English replaces it by this dictionary before anything else runs.
import { arrive, makeSwitch } from "./switch.js";

const root = document.documentElement;
export const lang = root.lang === "en" ? "en" : "ru";
const EN = {
  // Navigation, contacts, footers
  "Главная": "Main", "Акбар Азизов": "Akbar Azizov", "Проекты": "Projects", "Обо мне": "About", "Связаться": "Contact", "Скачать CV": "Download CV", "Скачивается": "Downloading", "Следующий проект": "Next project", "Контакты": "Contacts",
  "На связи": "Say hello", "Закрыть": "Close", "Почта": "Email", "Телефон": "Phone", "Показать номер": "Show number", "Открыть Telegram": "Open Telegram", "Написать письмо": "Write an email", "Позвонить": "Call", "Открыть LinkedIn": "Open LinkedIn", "Открыть GitHub": "Open GitHub",
  "Скопировать": "Copy", "Скопировано": "Copied", "Не вышло": "No luck", "скопировано": "copied", "не удалось скопировать": "could not copy",
  // Home
  "Akbar, Android-разработчик": "Akbar, Android engineer", "Акбар Азизов, Android-разработчик и основатель Lumingo.": "Akbar Azizov, Android engineer and founder of Lumingo.", "Akbar, Android-разработчик и основатель Lumingo": "Akbar, Android engineer and founder of Lumingo",
  "Следующая обложка": "Next cover", "Люми, прыгни": "Lumi, jump", "Приложения": "Apps I", "довожу до ума": "polish", "придумываю": "dream up", "рисую": "sketch", "пишу": "code", "ломаю": "break", "чиню": "fix",
  "Android-разработчик, основатель Lumingo": "Android engineer, founder of Lumingo", "Говорите как есть, читайте уже заметку": "Say it as it comes, read it as a note", "скоро в Google Play": "soon on Google Play", "Смотреть проект": "View project",
  "Режет лишнее": "Cuts the clutter", "«Э-э» и «короче» до заметки не доходят.": "“Um” and “like” never reach the note.", "Пишет суть": "Gets the point", "Сам ставит заголовок и делает краткое содержание.": "Writes the title and the summary itself.", "Слышит без сети": "Hears offline", "Русскую речь расшифровывает прямо на телефоне.": "Transcribes Russian speech right on the phone.",
  "Новый язык, по одной задаче в день": "A new language, one task a day", "Веб": "Web", "открытая бета": "open beta", "готовится к релизу": "release in the works", "в планах": "planned",
  "Спросит, зачем": "Asks you why", "Переезд, работа или экзамен. От этого зависит план.": "A move, a job or an exam. The plan depends on it.", "Посчитает часы": "Counts the hours", "И честно скажет, успеете ли к сроку.": "And tells you honestly if you will make it.", "Нажмите на Люми": "Press Lumi", "Она знает, как поздороваться.": "She knows how to say hi.", "Обложка": "Cover",
  "так,": "so,", "у старого моста": "at the old bridge", "э-э…": "um…", "в 6:30": "at 6:30", "ну,": "well,", "взять штатив": "bring a tripod", "короче,": "like,",
  "Аудио расшифровывается": "Audio being transcribed", "Идёт запись": "Recording", "Готовая заметка с кратким содержанием": "Finished note with a summary", "Список заметок": "List of notes", "Наговорите мысль как есть, а читать будете уже заметку.": "Say a thought the way it comes. Read it back as a note.",
  "Зачем вам испанский?": "Why Spanish?", "Цель": "Goal", "Переезд": "A move", "Работа": "Work", "Поездка": "A trip", "Экзамен": "An exam", "40 минут в день": "40 minutes a day", "часов": "hours", "за 9 месяцев": "in 9 months", "Для B1 нужно 180": "B1 takes 180", "Реально, но впритык": "Doable, but tight", "Сегодня, 40 минут": "Today, 40 minutes",
  "Заказать еду в кафе": "Order food at a café", "12 новых фраз": "12 new phrases", "Quiero или quisiera": "Quiero or quisiera", "Диалог в кафе": "A chat at the café", "Рассказать о себе команде": "Introduce yourself to a team", "10 новых фраз": "10 new phrases", "Soy или estoy": "Soy or estoy", "Диалог на созвоне": "A chat on a call", "Спросить дорогу": "Ask for directions", "9 новых фраз": "9 new phrases", "Está или hay": "Está or hay", "Диалог на улице": "A chat in the street", "Описать картинку": "Describe a picture", "14 новых фраз": "14 new phrases", "Fue или era": "Fue or era", "Рассказ на минуту": "A one-minute story",
  "Из «хочу выучить язык» получается одна понятная задача на сегодня.": "“I want to learn a language” becomes one clear task for today.",
  "Я Акбар. Пишу": "I’m Akbar. I build", "Android-приложения для касс, ритейла и": "Android apps for checkouts, retail and", "транспорта": "transport", "в Market-R: платежи, авторизация, офлайн-восстановление. Проект под NDA, поэтому экранов здесь нет": "at Market-R (payments, sign-in, offline recovery; it is under NDA, so no screens here)", ", строю": ", run", ", свой продукт для изучения языков: веб в открытой бете, Android готовится к релизу": ", my own language-learning product: the web is in open beta, Android is getting ready for release", "и учусь в": "and study for a", "магистратуре": "master’s at", "БГУИР": "BSUIR", ", а бакалавриат начинал в ТАТУ и закончил тоже в БГУИР": "; I started my bachelor’s at TUIT and finished it at BSUIR too", ". Перед релизом задаю себе": ". Before a release I ask myself", "три": "three", "вопроса": "questions", ". Что будет, если связь пропадёт в момент сохранения? Смогу ли я открыть исходник, если модель ошибётся? Я проверил это на настоящем телефоне?": ". What if the connection drops just as I tap Save? Can I still open the original if the model gets it wrong? Have I tried it on a real phone?",
  "испанский": "Spanish", "французский": "French", "корейский": "Korean", "итальянский": "Italian", "немецкий": "German", "португальский": "Portuguese", "турецкий": "Turkish", "английский": "English", "русский": "Russian", "японский": "Japanese", "узбекский": "Uzbek", "польский": "Polish", "китайский": "Chinese", "белорусский": "Belarusian", "греческий": "Greek", "хинди": "Hindi", "шведский": "Swedish", "грузинский": "Georgian", "арабский": "Arabic", "казахский": "Kazakh", "чешский": "Czech", "вьетнамский": "Vietnamese", "армянский": "Armenian", "финский": "Finnish", "тайский": "Thai", "венгерский": "Hungarian", "иврит": "Hebrew", "суахили": "Swahili",
  // AI Voice Notes
  "AI Voice Notes, проект Акбара Азизова": "AI Voice Notes, a project by Akbar Azizov", "Android-приложение, которое превращает сбивчивую речь в короткую заметку.": "An Android app that turns rambling speech into a short note.",
  "Где обработать запись": "Where to process the recording", "Обработать на телефоне": "Process on the phone", "отправить в облако": "send to the cloud", "После загрузки модели интернет не нужен": "No internet needed once the model is downloaded", "Аудио никуда не уходит": "Audio never leaves the phone", "Подписка не нужна": "No subscription needed",
  "Готовая заметка": "Finished note", "Выбор: обработка на устройстве или в облаке": "Choice: process on the device or in the cloud",
  "AI Voice Notes. Приложение, которое делает из такой речи заметку": "AI Voice Notes. The app that turns talk like this into a note", "Включить запись": "Play the recording", "Говорите как есть": "Say it as it comes", "Приложение убирает «э-э» и «короче», а потом само пишет заголовок и краткое содержание.": "The app drops every “um” and “uh”, then writes the title and the summary for you.", "Код на GitHub": "Code on GitHub",
  "Заметка уже готова": "The note is ready", "Сверху короткий итог. Ниже всё, что вы сказали, вместе с «э-э».": "A short summary on top. Below it, everything you said, every “um” included.", "Хватит одного слова": "One word is enough", "Поиск смотрит и в расшифровку, поэтому вспоминать название не нужно.": "Search looks inside transcripts too, so there is no title to remember.", "Спросите свои заметки": "Ask your notes", "В разработке": "In the works", "Чат ответит по тому, что вы наговорили.": "The chat will answer from what you have said.",
  "Быстрая обработка": "Fast processing", "Нужна подписка Premium": "Needs Premium", "Аудио уходит в облако": "Audio goes to the cloud", "Послушать название": "Hear the name",
  "или": "or", "Интернет нужен один раз": "Internet needed only once", "Аудио не уходит с телефона": "Audio stays on the phone", "Подписка не нужна": "No subscription", "Пауза": "Pause", "Включить сначала": "Play again",
  "Покрасьте страницу": "Paint the page", "В приложении можно сменить акцентный цвет. Здесь тоже.": "The app lets you change its accent colour. So does this page.", "Цвет страницы": "Page colour", "Малиновый": "Raspberry", "Красный": "Red", "Охра": "Ochre", "Зелёный": "Green", "Бирюзовый": "Teal", "Синий": "Blue", "Фиолетовый": "Purple", "Серый": "Grey", "Чёрный": "Black",
  "Что внутри": "What’s inside", "Запись": "Recording", "Аудио лежит в приватной папке приложения. Если обработка сорвалась, заметку можно пересобрать из исходника.": "The audio stays in the app’s private folder. If processing fails, the note can be rebuilt from the original.", "Маршрут": "Route", "Для каждой заметки приложение выбирает, где её обрабатывать. Результат всегда одинаковый: заголовок, краткое содержание, расшифровка.": "For every note the app picks where to process it. The result is always the same: a title, a summary and a transcript.", "Модель": "Model", "Zipformer INT8 через sherpa-onnx. Загрузка продолжается с места обрыва, каждый файл сверяется по SHA-256.": "Zipformer INT8 on sherpa-onnx. A broken download picks up where it stopped, and every file is checked against SHA-256.", "Библиотека": "Library", "Room, поиск и закрепление. Интерфейс на Kotlin и Jetpack Compose.": "Room, search and pinned notes. The interface is Kotlin and Jetpack Compose.",
  "Следующий проект: Lumingo": "Next project: Lumingo",
  // Lumingo
  "Lumingo, проект Акбара Азизова": "Lumingo, a project by Akbar Azizov", "Lumingo превращает желание выучить язык в личный маршрут с задачей на каждый день.": "Lumingo turns the wish to learn a language into a personal route with a task for every day.",
  "Хочу выучить испанский": "I want to learn Spanish", "143 сохранённых видео": "143 saved videos", "ещё один метод": "one more method", "стрик 300 дней": "a 300-day streak", "закладки на потом": "bookmarks for later", "марафон на 30 дней": "a 30-day challenge", "Lumingo. Продукт, который распутывает это желание в маршрут. Я основатель и разработчик.": "Lumingo. A product that untangles this wish into a route. I am its founder and developer.", "Теперь это маршрут": "Now it’s a route",
  "Уровень": "Level", "Сейчас A2": "A2 now", "Срок": "Deadline", "B1 за 9 месяцев": "B1 in 9 months", "Сегодня": "Today", "Люми, проводник Lumingo": "Lumi, the Lumingo guide", "Успеете за девять месяцев?": "Will nine months do?", "Lumingo считает часы и отвечает честно. Подвигайте Люми.": "Lumingo counts the hours and answers honestly. Drag Lumi.", "B1, 180 часов": "B1, 180 hours", "Минут в день": "Minutes a day",
  "Хватит": "Enough", "Реально, при регулярности": "Doable, if you keep it up", "Пока не хватает": "Not enough",
  "Попробовать можно ещё до регистрации": "You can try it before signing up", "Назовите цель": "Name your goal", "Люми спросит, какой язык и зачем.": "Lumi asks which language and why.", "Проверьте уровень": "Check your level", "Вопросы подстраиваются под ответы.": "Questions adapt to your answers.", "Сверьте срок": "Check the deadline", "Сразу видно, хватит ли часов.": "You see at once if the hours add up.", "Возьмите одну задачу": "Take one task", "Ровно на те минуты, что есть сегодня.": "Sized to the minutes you have today.", "Поменяйте маршрут": "Change the route", "Люми предлагает правки, решаете вы.": "Lumi suggests edits, you decide.",
  "Экран выбора цели": "Goal screen", "Экран проверки уровня": "Level check screen", "Экран расчёта срока": "Deadline screen", "Экран задачи на день": "Task of the day screen", "Экран изменения маршрута": "Route change screen",
  "Начали в вебе, продолжили в телефоне": "Start on the web, carry on on the phone", "Открытая бета": "Open beta", "Next.js и React. Запросы к AI проходят проверку на сервере, частоту ограничивает Upstash.": "Next.js and React. AI requests are checked on the server, Upstash limits their rate.", "Открыть Lumingo": "Open Lumingo", "Готовится к релизу": "Release in the works", "Нативный клиент на Kotlin и Compose. Переживает обрывы загрузки и не выполняет одно действие дважды.": "A native Kotlin and Compose client. It survives broken downloads and never runs one action twice.", "В планах": "Planned", "Swift и SwiftUI, после того как стабилизируется Android.": "Swift and SwiftUI, once Android is stable.",
  "Аккаунт и прогресс общие: авторизация через Clerk, данные в Convex. Код и ревью мне помогал делать AI, а путь ученика, архитектура и решения о релизе мои.": "One account and one progress: sign-in through Clerk, data in Convex. AI helped me with code and reviews; the learner’s path, the architecture and the release decisions are mine.", "Следующий проект: AI Voice Notes": "Next project: AI Voice Notes",
};
const miss = new Set();
/** Text of the interface in the chosen language. */
export const tr = (s) => { if (lang === "ru") return s; const k = s.replace(/\s+/g, " ").trim(), v = EN[k]; if (!v) { if (/[а-яё]/i.test(k)) miss.add(k); return s; } return /^\s*/.exec(s)[0] + v + /\s*$/.exec(s)[0]; };
export const missing = () => [...miss];

if (lang === "en") {
  document.title = tr(document.title);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode; if (/[а-яё]/i.test(n.data)) n.data = tr(n.data); }
  for (const name of ["aria-label", "alt", "content"]) for (const el of document.querySelectorAll(`[${name}]`)) el.setAttribute(name, tr(el.getAttribute(name)));
  for (const a of document.querySelectorAll('a[href*="_RU.pdf"]')) a.href = a.getAttribute("href").replace("_RU.pdf", "_EN.pdf");
  for (const a of document.querySelectorAll('a[href$="lumingo.me/ru"]')) a.href = "https://www.lumingo.me/en";
}
// The lazy Russian src works without JS. Keep English screens hidden until the URL is selected.
for (const img of document.querySelectorAll("img[data-screen]")) {
  if (lang === "en") img.src = img.dataset.screen;
  if (!img.closest(".reel")) img.loading = "eager";
}
root.classList.remove("wait");

/* The switch: remembers the choice, reopens the page in the other language and returns to the same place. */
const next = lang === "ru" ? "en" : "ru", KEY = "studio-scroll";
const remember = () => {
  try { localStorage.setItem("locale", next); } catch { window.name = `locale=${next};y=${scrollY / innerHeight}`; }
  try { sessionStorage.setItem(KEY, String(scrollY / innerHeight)); if (location.hash) history.replaceState(null, "", location.pathname + location.search); } catch { /* opens at the top */ }
};
for (const box of document.querySelectorAll(".nav div, [data-lang]")) {
  const b = makeSwitch(lang, remember);
  if (box.dataset.lang !== undefined) box.append(b); else box.insertBefore(b, box.querySelector(".btn"));
}
arrive();
{
  let y = null;
  try { y = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { y = /;y=([\d.]+)/.exec(window.name)?.[1] ?? null; window.name = window.name.replace(/;y=[\d.]+/, ""); }
  if (y !== null) { history.scrollRestoration = "manual"; addEventListener("load", () => { scrollTo({ top: +y * innerHeight, behavior: "instant" }); history.scrollRestoration = "auto"; }); }
}
