import { LocalizedText } from "@/components/ui/LocalizedText";

// Local 1.0.1 artifacts. Model size is the sum of the four files in LocalModelCatalog.kt.
const sizes = [
  { en: "Unsigned release APK", ru: "Release APK без подписи", bytes: 35_304_117 },
  { en: "Russian Zipformer INT8 · model files", ru: "Русский Zipformer INT8 · файлы модели", bytes: 25_090_964 + 2_093_080 + 259_572 + 6_388 },
];

export const VoiceNotesMeasurements = () => (
  <section className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 pb-12 md:pb-16">
    <div className="border-t border-neutral-200 dark:border-neutral-800 pt-10">
      <h2 className="font-mono text-caption uppercase tracking-[0.14em] text-volt-ink dark:text-volt">
        <LocalizedText>{(_, l) => l === "ru" ? "DEV / Размеры файлов · версия 1.0.1" : "DEV / File sizes · version 1.0.1"}</LocalizedText>
      </h2>
      <dl className="mt-6 grid gap-6 sm:grid-cols-2">
        {sizes.map((item) => (
          <div key={item.en}>
            <dt className="text-body-sm text-gray-600 dark:text-slate-300"><LocalizedText>{(_, l) => item[l]}</LocalizedText></dt>
            <dd className="mt-1 text-heading-2 tabular-nums">
              <LocalizedText>{(_, l) => new Intl.NumberFormat(l, { maximumFractionDigits: 2 }).format(item.bytes / 1_000_000) + (l === "ru" ? " МБ" : " MB")}</LocalizedText>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-body-sm text-gray-600 dark:text-slate-300">
        <LocalizedText>{(_, l) => l === "ru"
          ? "Размер APK взят из локальной сборки, размер модели рассчитан по каталогу. На Samsung ещё предстоит измерить время расшифровки 30 секунд речи и пиковое потребление памяти, а также проверить восстановление связи."
          : "APK size comes from the local build and model size from the catalog. Samsung tests are pending for 30 seconds of speech, peak memory and network recovery."}</LocalizedText>
      </p>
    </div>
  </section>
);
