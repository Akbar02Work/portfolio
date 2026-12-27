import type { ProjectPromo } from "@/data/projectCatalog";
import { useTheme } from "@/hooks/useTheme";
import { useHydrated } from "@/lib/hydration";
import { businessAsset, previewSrcSet } from "@/lib/businessAssets";
import { lazy, Suspense, type CSSProperties } from "react";

const PromoPlayer = lazy(() => import("./PromoPlayer"));

export const ProjectPromoMedia = ({ promo, playable = false, deferImage, sizes, className }: {
  promo: ProjectPromo; playable?: boolean; deferImage?: boolean; sizes?: string; className: string;
}) => {
  const { theme } = useTheme();
  const media = promo[theme];
  const hydrated = useHydrated();
  const poster = !deferImage && hydrated && (
    <img src={businessAsset(media.poster)} srcSet={sizes ? previewSrcSet(media.poster) : undefined} sizes={sizes}
      alt={promo.alt} width={720} height={1520} loading={playable ? "eager" : "lazy"} {...(playable ? { fetchpriority: "high" } : {})} decoding="async" draggable={false} className="h-full w-full object-cover" />
  );
  return (
    <div className={`relative mx-auto aspect-[9/19] overflow-hidden rounded-2xl border border-neutral-300 bg-[#fff9f3] shadow-xl dark:border-neutral-700 dark:bg-[#1a1217] ${className}`}>
      {!playable ? poster : hydrated ? (
        <Suspense fallback={poster}><PromoPlayer video={media.video} poster={media.poster} captions={promo.captions} /></Suspense>
      ) : (
        <div role="img" aria-label={promo.alt} className="h-full bg-cover [background-image:var(--poster)] dark:[background-image:var(--poster-dark)]"
          style={{ "--poster": `url("${businessAsset(promo.light.poster)}")`, "--poster-dark": `url("${businessAsset(promo.dark.poster)}")` } as CSSProperties} />
      )}
    </div>
  );
};
