// The town speaks the language the visitor is learning. The interface explains it in their own.
import { lang } from "./lang.js";
import { C } from "./town-kit.js";

export const target = lang === "ru" ? "en" : "ru";
const english = target === "en";
export const WORDS = [
  { id: "hola", label: english ? "Hello!" : "Привет!", x: 6, w: english ? 6.6 : 7.6, face: C.orange, side: "#a83f00" },
  { id: "quisiera", label: english ? "Can I get" : "Можно", x: 20.5, w: english ? 9.4 : 7.6, face: C.pink, side: "#bf6bb2" },
  { id: "cafe", label: english ? "a coffee" : "кофе", x: 33, w: english ? 7 : 5.6, face: C.yellow, side: "#c98a1c" },
  { id: "favor", label: english ? "please" : "пожалуйста", x: 43.85, w: 6.6, face: C.white, side: "#cdb9a4" },
];

export const orders = english ? {
  "hola quisiera cafe favor": "Hello! Can I get a coffee, please?",
} : {
  "hola quisiera cafe favor": "Привет! Можно кофе, пожалуйста?",
  "hola favor quisiera cafe": "Привет! Пожалуйста, можно кофе?",
  "hola quisiera favor cafe": "Привет! Можно, пожалуйста, кофе?",
};
export const reply = english ? "Here you go!" : "Готово!";

// Keys come from the town geometry, shared by both languages and built in a worker.
const signs = {
  HOTEL: ["Отель", "Hotel"], "PANADERÍA": ["Пекарня", "Bakery"], FLORES: ["Цветы", "Flowers"],
  "LIBRERÍA": ["Книги", "Books"], CORREOS: ["Почта", "Post office"], HELADOS: ["Мороженое", "Ice cream"],
  FARMACIA: ["Аптека", "Pharmacy"], CINE: ["Кино", "Cinema"], "CAFÉ LUZ": ["Кафе «Свет»", "Café Light"],
  "PUERTO DE LA LUZ": ["Гавань Света", "Harbour of Light"],
  ABIERTO: ["Открыто", "Open"], "CALLE DE": ["Улица", "Light"], "LA LUZ": ["Света", "Street"],
  "EL GATO": ["Кот", "The cat"], "QUE VOLVIÓ": ["вернулся", "came back"], "LA LUNA": ["Луна", "The moon"],
  "MENÚ": ["Меню", "Menu"], "LUMI 15": ["Люми 15", "Lumi 15"], BUENOS: ["Доброе", "Good"],
  "DÍAS": ["Утро", "Morning"], "CAFÉ": ["Кофе", "Coffee"],
};
export const lettering = (key) => signs[key]?.[english ? 1 : 0].toUpperCase() ?? key;
export const meaning = (key) => signs[key]?.[english ? 0 : 1];
