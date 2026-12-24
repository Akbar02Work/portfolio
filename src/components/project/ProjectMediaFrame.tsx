import { useI18n } from "@/i18n/useI18n";
import { withBase } from "@/lib/urls";
import { eagerPictureRef } from "@/lib/picture";
import { useState } from "react";
import type { ScreenDevice } from "@/data/projectCatalog";
import { Mic } from "lucide-react";

const sourceFor = (path: string, format: "avif" | "webp") =>
  withBase(path).replace(/\.(png|jpe?g|webp|avif)(?=[?#]|$)/i, `.${format}`);

const DEVICE_ASPECT: Record<ScreenDevice, string> = { desktop: "aspect-[8/5]", phone: "aspect-[1/2]" };

const Screenshot = ({ image, alt, priority }: { image: string; alt: string; priority: boolean }) => {
  const [useOriginal, setUseOriginal] = useState(false);
  // `optimize:images` skips Creative: its screenshots exist only as they are.
  if (/\.svg$/i.test(image) || image.startsWith("/creative/")) {
    return <img loading={priority ? "eager" : "lazy"} src={withBase(image)} alt={alt} decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />;
  }
  return (
    <picture>
      {!useOriginal && <source srcSet={sourceFor(image, "avif")} type="image/avif" />}
      {!useOriginal && <source srcSet={sourceFor(image, "webp")} type="image/webp" />}
      <img loading="lazy" ref={priority ? eagerPictureRef : undefined} src={withBase(image)} onError={() => setUseOriginal(true)} alt={alt} decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
    </picture>
  );
};

const ProjectMediaFrame = ({
  image, alt, device, phoneClassName, priority = false, deferImage = false,
}: {
  image: string; alt: string; device?: ScreenDevice; phoneClassName?: string; priority?: boolean;
  deferImage?: boolean;
}) => {
  const { t } = useI18n();
  const hasImage = Boolean(image && !/placeholder/i.test(image));
  const content = !deferImage && (hasImage ? (
    <Screenshot key={image} image={image} alt={alt} priority={priority} />
  ) : (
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
