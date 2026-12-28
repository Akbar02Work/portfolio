// The app's screens, drawn live. One note goes through them: said, written down, asked about. The search finds another one, by a word that is only in its transcript.
import { $, $$, clamp, span } from "./core.js";
import { lang } from "./lang.js";
import { dress } from "./palette.js";
import { onTheme } from "./theme.js";
import { print } from "./trace.js";
import { current, onTint } from "./tint.js";

/* Words: text, start in the recording (s), kind, form in the note. Kinds: f = hesitation, h = helper word, k = stays in the note.
   A new recording needs new words and times here and a new line in trace.js. */
export const STORY = {
  ru: {
    voice: "audio/speech-ru.mp4", end: 9.1,
    words: [["Так,", 0.1, "f"], ["э-э…", 0.9, "f"], ["По", 1.62, "k"], ["дороге", 1.75, "k"], ["домой", 2.12, "k"], ["ну,", 3.32, "f"], ["купить", 3.92, "k"], ["базилик,", 4.24, "k"], ["короче,", 5.44, "f"], ["два", 5.84, "k"], ["лимона", 6, "k"], ["и", 7.2, "k"], ["а,", 7.78, "f"], ["свежий", 8.3, "k"], ["хлеб.", 8.7, "k"]],
    raw: "Так, э-э… по дороге домой, ну, купить базилик, короче, два лимона и… а, свежий хлеб.",
    title: "Купить по дороге домой", time: "20:34", length: 9, find: "отражения",
    rest: [["Первый выпуск подкаста", "Начать со звуков рынка и спросить Майю, как она нашла первую историю.", "19:16 · 0:09"], ["Фотопрогулка на рассвете", "Встречаемся у старого моста в 6:30. Взять штатив и запасной аккумулятор.", "16:32 · 0:19", "Давайте встретимся в субботу у старого моста в половине седьмого утра, до восхода солнца. Хочу снять отражения домов в реке, пока вода спокойная. Нужно взять маленький штатив и запасной аккумулятор."], ["Уголок для чтения", "Переставить торшер к окну и найти низкую полку для книг.", "07:51 · 0:08"]],
    ask: "Что из этого приготовить?", reply: "Пасту с базиликом и лимоном. А хлеб к ней уже в списке.",
    ui: { notes: "Мои заметки", today: "Сегодня", count: "4 заметки", mode: "Выбрана обработка на устройстве", rec: "Запись", sum: "Кратко", check: "Проверьте краткое содержание по расшифровке.", text: "Расшифровка", hint: "Поиск по заметкам…", chat: "Чат", ask: "Спросите о заметке" },
  },
  en: {
    voice: "audio/speech-en.mp4", end: 6.95,
    words: [["So,", 0.08, "f"], ["um…", 0.9, "f"], ["I", 2.1, "h"], ["need", 2.48, "h"], ["to…", 2.62, "h"], ["uh…", 3.14, "f"], ["get", 3.52, "h"], ["eggs.", 3.68, "k", "Eggs,"], ["And", 4.66, "h"], ["bread…", 4.88, "k", "bread"], ["oh,", 5.82, "f"], ["and", 6.32, "k"], ["milk.", 6.46, "k"]],
    raw: "So, um… I need to… uh… get eggs. And bread… oh, and milk.",
    title: "Groceries", time: "20:34", length: 7, find: "reflections",
    rest: [["The first podcast episode", "Open with street sounds, then ask Maya how she found her first story.", "19:16 · 0:08"], ["Sunrise photo walk", "Meet at the old bridge at 6:30. Bring a tripod and a spare battery.", "16:32 · 0:17", "Let’s meet by the old bridge at six thirty on Saturday, just before sunrise. I want to catch the reflections on the river while the water is still. Bring the small tripod and a spare battery."], ["A quieter reading corner", "Move the lamp to the window and add a low shelf for paperbacks.", "07:51 · 0:06"]],
    ask: "What can I cook with this?", reply: "French toast! You already have eggs, bread and milk on the list.",
    ui: { notes: "My Notes", today: "Today", count: "4 notes", mode: "On-device processing selected", rec: "Record", sum: "Summary", check: "Check the summary against the transcript.", text: "Transcription", hint: "Search notes…", chat: "Chat", ask: "Ask about this note" },
  },
}[lang];

export function createApp(signal) {
  const X = STORY, U = X.ui, mm = (t) => `0:${String(Math.floor(t)).padStart(2, "0")}`;
  const kept = X.words.filter((w) => w[2] === "k").map((w) => w[3] ?? w[0]), text = kept.join(" "), meta = `${X.time} · ${mm(X.length)}`;
  const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    find: ico('<circle cx="10" cy="10" r="6"/><path d="m14.500 14.500 5.500 5.500"/>'), dots: ico('<path d="M12 5.500h.01M12 12h.01M12 18.500h.01" stroke-width="4"/>'), back: ico('<path d="M20 12H4.500M11 5l-7 7 7 7"/>'),
    mic: ico('<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'), copy: ico('<rect x="8" y="7" width="11" height="14" rx="2"/><path d="M5 16V5a2 2 0 0 1 2-2h9"/>'),
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>', star: ico('<path d="M10 4c.9 5 2.600 6.800 7.500 7.700C12.600 12.600 10.900 14.400 10 19.400 9.100 14.400 7.400 12.600 2.500 11.700 7.400 10.800 9.100 9 10 4zM19 3v4M17 5h4M19 17v4M17 19h4"/>'), lines: ico('<path d="M4 7h16M4 12h16M4 17h10"/>'), send: ico('<path d="M12 19V5M6 11l6-6 6 6" stroke-width="2.600"/>'),
  };
  // The keyboard, laid out like the ones people type on: letters, shift and erase, then symbols, comma, space, full stop and enter. The key being typed goes down.
  const KEYS = { ru: ["йцукенгшщзх", "фывапролджэ", "ячсмитьбю"], en: ["qwertyuiop", "asdfghjkl", "zxcvbnm"] }[lang];
  const cap = (c) => `<b data-k="${c}">${c}</b>`, SHIFT = ico('<path d="M12 4 4 12.500h4V19h8v-6.500h4z"/>'), ERASE = ico('<path d="M8.500 5.500H21v13H8.500L3 12zM12 9.500l5 5M17 9.500l-5 5"/>'), ENTER = ico('<path d="M20 6v4a3 3 0 0 1-3 3H4.500M9 8l-5 5 5 5"/>');
  const keyboard = `<div class="kb">${KEYS.map((row, i) => { const caps = [...row].map(cap).join(""); return `<div>${i === 2 ? `<u class="sh">${SHIFT}</u>${caps}<u class="er">${ERASE}</u>` : caps}</div>`; }).join("")}<div><u class="sy">#1?</u>${cap(",")}<b class="sp" data-k=" "><span>${{ ru: "Русский", en: "English" }[lang]}</span></b>${cap(".")}<u class="en">${ENTER}</u></div></div>`;
  const press = (root, c) => { const k = c?.toLowerCase(); for (const b of $$(".kb b", root)) b.classList.toggle("dn", b.dataset.k === k); };
  const card = (title, body, small, cls = "") => `<div class="cd ${cls}"><b>${title}</b><p>${body}</p><small>${small}</small><i>${I.play}</i></div>`;
  const BARS = 46, wave = print(lang, BARS);

  const host = $(".fr"), view = (name, html) => { const d = document.createElement("div"); d.className = `app ${name}`; d.setAttribute("aria-hidden", "true"); d.innerHTML = html; host.prepend(d); return d; };
  const chat = view("chat", `<div class="top">${I.back}<span>${U.chat}</span></div><div class="chip"><i>${I.mic}</i><b>${X.title}</b><span>${mm(X.length)}</span></div>
    <div class="me">${X.ask}</div><div class="ai"><i>${I.star}</i><div><em><u></u><u></u><u></u></em><p>${X.reply.split(" ").map((w) => `<span>${w}</span>`).join(" ")}</p></div></div>
    <div class="ed"><span></span><i>${I.send}</i></div>${keyboard}`);
  const find = view("find", `<div class="top">${I.back}<div class="q">${I.find}<span></span></div></div><div class="cds">${[...X.rest, [X.title, text, meta]].map(([a, b, c], i) => card(a, b, c, i === 3 ? "mine" : "")).join("")}</div>${keyboard}`);
  const note = view("note", `<div class="top">${I.back}<span>${U.today}, ${X.time}</span><em>${I.dots}</em></div><h4>${X.title}</h4>
    <div class="pr"><i>${I.play}</i><div><div class="wv">${wave.map((h) => `<u style="--h:${h.toFixed(2)}"></u>`).join("")}</div><small><span></span><span>0${mm(X.length)}</span></small></div></div>
    <div class="hd4">${I.star}<b>${U.sum}</b><i>${I.copy}</i></div><p class="sum">${text}</p><small class="ck">${U.check}</small><div class="hd4">${I.lines}<b>${U.text}</b><i>${I.copy}</i></div><p class="raw">${X.raw}</p>`);
  const list = view("list on", `<div class="top"><em>${I.find}${I.dots}</em></div><h4>${U.notes}</h4><div class="day"><b>${U.today}</b><span>${U.count}</span></div>
    <div class="cds">${card(X.title, kept.map((w) => `<span>${w}</span>`).join(" "), meta, "mine")}${X.rest.map(([a, b, c]) => card(a, b, c)).join("")}</div><div class="ft"><small>${U.mode}</small><div>${I.mic}<b>${U.rec}</b></div></div>`);

  const screens = [list, note, find, chat, $(".fr > img")];
  const mine = { words: $$(".mine p span", list), title: $(".mine b", list), list };

  /* ---------- What each screen does while the page scrolls past it, v = 0..1 ---------- */
  const played = $$(".wv u", note), clock = $("small span", note);
  const readNote = (v) => {
    const t = span(v, 0.05, 1) * 0.86, bars = Math.ceil(t * BARS), time = `0${mm(t * X.length)}`;
    if (bars !== readNote.bars) {
      readNote.bars = bars;
      played.forEach((b, i) => b.classList.toggle("on", i < bars));
    }
    if (clock.textContent !== time) clock.textContent = time;
  };

  const field = $(".q span", find), rows = $$(".cd", find).map((el) => ({ el, b: $("b", el), p: $("p", el), at: [$("b", el).textContent, $("p", el).textContent] }));
  X.rest.forEach((note, i) => { rows[i].raw = note[3]; });
  let typed = -1;
  const mark = (s, q) => { const i = q ? s.toLowerCase().indexOf(q) : -1; return i < 0 ? s : `${s.slice(0, i)}<mark>${s.slice(i, i + q.length)}</mark>${s.slice(i + q.length)}`; };
  /** As in the app: a word that is missing from the summary shows its place in the transcript. */
  const excerpt = ({ at: [, sum], raw = "" }, q) => {
    const i = raw.toLowerCase().indexOf(q);
    if (!q || i < 0 || sum.toLowerCase().includes(q)) return sum;
    const from = raw.lastIndexOf(" ", Math.max(0, i - 12)) + 1;
    return `${from ? "…" : ""}${raw.slice(from)}`;
  };
  const search = (v) => {
    find.classList.toggle("dn", v > 0.66);
    const n = Math.round(span(v, 0.12, 0.5) * X.find.length);
    const key = v < 0.56 && n ? X.find[n - 1] : "";
    if (key !== search.key) { search.key = key; press(find, key); }
    if (n === typed) return;
    typed = n;
    const q = X.find.slice(0, n); field.textContent = q || U.hint; field.classList.toggle("no", !q);
    let k = 0;
    for (const r of rows) { // the app looks through titles, summaries and transcripts
      const hit = !q || [...r.at, r.raw ?? ""].some((s) => s.toLowerCase().includes(q));
      r.el.classList.toggle("out", !hit); if (hit) r.el.style.setProperty("--i", k++);
      r.b.innerHTML = mark(r.at[0], q); r.p.innerHTML = mark(excerpt(r, q), q);
    }
  };

  const edit = $(".ed span", chat), said = $$(".ai p span", chat);
  const talkTo = (v) => {
    const sent = v > 0.4, n = sent ? 0 : Math.round(span(v, 0.08, 0.36) * X.ask.length);
    if (n !== talkTo.typed) {
      talkTo.typed = n;
      edit.textContent = n ? X.ask.slice(0, n) : U.ask;
      edit.classList.toggle("no", !n); chat.classList.toggle("ty", n > 0); press(chat, X.ask[n - 1]);
    }
    chat.classList.toggle("dn", sent);
    chat.classList.toggle("sent", sent); chat.classList.toggle("wait", v > 0.47 && v < 0.6);
    const m = Math.round(clamp((v - 0.6) / 0.28) * said.length); chat.classList.toggle("told", m > 0); said.forEach((w, i) => w.classList.toggle("on", i < m));
  };
  const play = [null, readNote, search, talkTo];
  play.forEach((fn) => fn?.(0));

  const body = $(".ph"); dress(body, current()); onTint((i) => dress(body, i), signal); onTheme(() => dress(body, current()), signal);
  return { mine, play, screens };
}
