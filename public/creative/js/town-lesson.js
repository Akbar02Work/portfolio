// The town speaks the language the visitor is learning. The interface explains it in their own.
import { lang } from "./lang.js";
import { C } from "./town-kit.js";

export const target = lang === "ru" ? "en" : "ru";
const english = target === "en";
export const WORDS = [
  { id: "hola", label: english ? "Hello!" : "Здравствуйте!", x: english ? 6 : 5.4, w: english ? 6.6 : 9.4, face: C.orange, side: "#a83f00" },
  { id: "quisiera", label: english ? "Can I get" : "Можно", x: 20.5, w: english ? 9.4 : 7.6, face: C.pink, side: "#bf6bb2" },
  { id: "cafe", label: english ? "a coffee" : "кофе", x: 33, w: english ? 7 : 5.6, face: C.yellow, side: "#c98a1c" },
  { id: "favor", label: english ? "please" : "пожалуйста", x: 43.85, w: 6.6, face: C.white, side: "#cdb9a4" },
];

export const orders = english ? {
  "hola quisiera cafe favor": "Hello! Can I get a coffee, please?",
} : {
  "hola quisiera cafe favor": "Здравствуйте! Можно кофе, пожалуйста?",
  "hola favor quisiera cafe": "Здравствуйте! Пожалуйста, можно кофе?",
  "hola quisiera favor cafe": "Здравствуйте! Можно, пожалуйста, кофе?",
};
/** How many words from the start are in place, and the word that may come next. */
export const progress = (said) => {
  let best = [0, "hola"];
  for (const key of Object.keys(orders)) { const way = key.split(" "); let n = 0; while (n < said.length && said[n] === way[n]) n++; if (n > best[0]) best = [n, way[n]]; }
  return best;
};
export const reply = english ? "Here you go!" : "Готово!";

// Keys come from the town geometry, shared by both languages and built in a worker.
const signs = {
  HOTEL: ["Отель", "Hotel"], "PANADERÍA": ["Пекарня", "Bakery"], FLORES: ["Цветы", "Flowers"],
  "LIBRERÍA": ["Книги", "Books"], CORREOS: ["Почта", "Post office"], HELADOS: ["Мороженое", "Ice cream"],
  FARMACIA: ["Аптека", "Pharmacy"], CINE: ["Кино", "Cinema"], "CAFÉ LUZ": ["Кафе «Свет»", "Café Light"],
  "PUERTO DE LA LUZ": ["Гавань Света", "Harbour of Light"],
  ABIERTO: ["Открыто", "Open"], CERRADO: ["Закрыто", "Closed"], "CALLE DE": ["Улица", "Light"], "LA LUZ": ["Света", "Street"],
  "EL GATO": ["Кот", "The cat"], "QUE VOLVIÓ": ["вернулся", "came back"], "LA LUNA": ["Луна", "The moon"],
  "MENÚ": ["Меню", "Menu"], "LUMI 15": ["Люми 15", "Lumi 15"], BUENOS: ["Доброе", "Good"],
  "DÍAS": ["Утро", "Morning"], "CAFÉ": ["Кофе", "Coffee"],
};
export const lettering = (key) => signs[key]?.[english ? 1 : 0].toUpperCase() ?? key;
export const meaning = (key) => signs[key]?.[english ? 0 : 1];
