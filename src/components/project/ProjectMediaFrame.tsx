import type { ProjectStyle } from "@/constants/projectStyles";
import type { ProjectMediaType } from "@/data/projectCatalog";
import { useI18n } from "@/i18n/useI18n";
import { withBase } from "@/lib/urls";
import { eagerPictureRef } from "@/lib/picture";
import { useState } from "react";

const sourceFor = (path: string, format: "avif" | "webp") =>
  withBase(path).replace(/\.(png|jpe?g|webp|avif)(?=[?#]|$)/i, `.${format}`);

const Screenshot = ({ image, alt, priority }: { image: string; alt: string; priority: boolean }) => {
  const [useOriginal, setUseOriginal] = useState(false);
  if (/\.svg$/i.test(image)) {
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
  image, alt, style, phoneClassName, priority = false, deferImage = false, mediaType = "phone", browserChrome = true,
}: {
  image: string; alt: string; style: ProjectStyle; phoneClassName?: string; priority?: boolean;
  deferImage?: boolean; mediaType?: ProjectMediaType; browserChrome?: boolean;
}) => {
  const { t } = useI18n();
  const hasImage = Boolean(image && !/placeholder/i.test(image));
  const Icon = style.icon;
  const content = !deferImage && (hasImage ? (
    <Screenshot key={image} image={image} alt={alt} priority={priority} />
  ) : (
    <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 ${style.gradient}`}>
      <Icon className="h-10 w-10 text-neutral-500 dark:text-neutral-400" strokeWidth={1} aria-hidden="true" />
      <span className="text-center font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
        {mediaType === "browser" ? t.project.webPreviewSoon : t.project.screenshotSoon}
      </span>
    </div>
  ));

  if (mediaType === "browser" && browserChrome) {
    return (
      <div className={`relative mx-auto ${phoneClassName ?? "w-full max-w-xl"}`}>
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-neutral-300 bg-white shadow-[0_18px_45px_rgba(0,0,0,0.24)] dark:border-neutral-700 dark:bg-neutral-950">
          <div className="absolute inset-x-0 top-0 z-[1] flex h-[8%] items-center gap-1.5 border-b border-neutral-200 bg-neutral-100 px-3 dark:border-neutral-700 dark:bg-neutral-900" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-neutral-400" /><span className="h-1.5 w-1.5 rounded-full bg-neutral-400" /><span className="h-1.5 w-1.5 rounded-full bg-neutral-400" />
          </div>
          <div className="absolute inset-x-0 bottom-0 top-[8%] overflow-hidden">{content}</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative mx-auto overflow-hidden rounded-2xl border border-neutral-300 bg-white shadow-xl dark:border-neutral-700 dark:bg-neutral-950 ${
      mediaType === "browser" ? `aspect-[16/10] ${phoneClassName ?? "w-full max-w-3xl"}` : `aspect-[9/19] ${phoneClassName ?? "w-44 md:w-64"}`
    }`}>
      {content}
    </div>
  );
};

export default ProjectMediaFrame;
