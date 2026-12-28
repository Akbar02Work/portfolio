import { LOCALES, type Locale } from "@/i18n/locales";
import { useI18n } from "@/i18n/useI18n";
import { withBase } from "@/lib/urls";
import { eagerPictureRef } from "@/lib/picture";
import { useState } from "react";
import type { ScreenDevice } from "@/data/projectCatalog";
import { prefersReducedMotion } from "@/lib/motion";
import { Mic } from "lucide-react";

const sourceFor = (path: string, format: "avif" | "webp") =>
  withBase(path).replace(/\.(png|jpe?g|webp|avif)(?=[?#]|$)/i, `.${format}`);

const DEVICE_ASPECT: Record<ScreenDevice, string> = { desktop: "aspect-[8/5]", phone: "aspect-[1/2]" };

const Screenshot = ({ image, alt, priority, onReady }: { image: string; alt: string; priority: boolean; onReady: () => void }) => {
  const [useOriginal, setUseOriginal] = useState(false);
  const onLoad = ({ currentTarget: img }: { currentTarget: HTMLImageElement }) => {
    void img.decode().catch(() => {}).then(() => {
      // Settle the hidden state first, or a cached picture appears without the transition.
      void img.offsetWidth;
      onReady();
    });
  };
  // `optimize:images` skips Creative: its screenshots exist only as they are.
  if (/\.svg$/i.test(image) || image.startsWith("/creative/")) {
    return <img loading={priority ? "eager" : "lazy"} src={withBase(image)} alt={alt} onLoad={onLoad} decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />;
  }
  return (
    <picture>
      {!useOriginal && <source srcSet={sourceFor(image, "avif")} type="image/avif" />}
      {!useOriginal && <source srcSet={sourceFor(image, "webp")} type="image/webp" />}
      <img loading="lazy" ref={priority ? eagerPictureRef : undefined} src={withBase(image)} onError={() => setUseOriginal(true)} alt={alt} onLoad={onLoad} decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
    </picture>
  );
};

/** Keeps the previous language's picture until the new one has loaded and the wipe between them has ended. */
const useLanguageSwap = (image: string, enabled: boolean) => {
  const { locale } = useI18n();
  const [view, setView] = useState<{ image: string; locale: Locale; from?: { image: string; locale: Locale }; ready: boolean }>({ image, locale, ready: true });
  let current = view;
  if (view.image !== image || view.locale !== locale || (view.from && !enabled)) {
    const swaps = enabled && view.image !== image && view.locale !== locale && !prefersReducedMotion();
    const returning = view.from?.image === image;
    current = {
      image, locale,
      // Switching back before the new picture has loaded: nothing has moved yet.
      from: swaps && !(returning && !view.ready) ? { image: view.image, locale: view.locale } : undefined,
      ready: !swaps || returning,
    };
    setView(current);
  }
  const { from, ready } = current;
  const layers = [{ image, locale }, ...(from ? [from] : [])]
    // A fixed order, English on top, lets a quick switch back reverse the same wipe.
    .sort((a, b) => LOCALES.indexOf(b.locale) - LOCALES.indexOf(a.locale));
  return {
    layers, swapping: Boolean(from), topShown: (layers[layers.length - 1]?.image === image) === ready,
    onReady: (loaded: string) => setView((v) => (v.image === loaded && !v.ready ? { ...v, ready: true } : v)),
    onEnd: () => setView((v) => (v.from && v.ready ? { ...v, from: undefined } : v)),
  };
};

const ProjectMediaFrame = ({
  image, alt, device, phoneClassName, priority = false, deferImage = false,
}: {
  image: string; alt: string; device?: ScreenDevice; phoneClassName?: string; priority?: boolean;
  deferImage?: boolean;
}) => {
  const { t } = useI18n();
  const hasImage = Boolean(image && !/placeholder/i.test(image));
  const { layers, swapping, topShown, onReady, onEnd } = useLanguageSwap(image, hasImage && !deferImage);
  const content = !deferImage && (hasImage ? layers.map((layer, i) => {
    const wipes = swapping && i === layers.length - 1;
    const leaving = layer.image !== image;
    return (
      <div key={layer.image} aria-hidden={leaving || undefined} className={wipes ? "screen-wipe absolute inset-0" : "absolute inset-0"} data-shown={wipes ? topShown : undefined} onTransitionEnd={wipes ? onEnd : undefined}>
        <Screenshot image={layer.image} alt={leaving ? "" : alt} priority={priority} onReady={() => onReady(layer.image)} />
      </div>
    );
  }) : (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 bg-gradient-to-br from-neutral-200 to-neutral-300 dark:from-neutral-800 dark:to-neutral-900">
      <Mic className="h-10 w-10 text-neutral-500 dark:text-neutral-400" strokeWidth={1} aria-hidden="true" />
      <span className="text-center font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
        {t.project.screenshotSoon}
      </span>
    </div>
  ));

  return (
    <div className={`relative mx-auto overflow-hidden rounded-2xl border border-neutral-300 bg-white shadow-xl dark:border-neutral-700 dark:bg-neutral-950 ${device ? DEVICE_ASPECT[device] : "aspect-[9/19]"} ${phoneClassName ?? "w-44 md:w-64"}`}>
      {content}
    </div>
  );
};

export default ProjectMediaFrame;
