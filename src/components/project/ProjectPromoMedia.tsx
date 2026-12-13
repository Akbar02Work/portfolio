import type { ProjectPromo } from "@/data/projectCatalog";
import { useTheme } from "@/hooks/useTheme";
import { useHydrated } from "@/lib/hydration";
import { withBase } from "@/lib/urls";
import { lazy, Suspense } from "react";

const PromoPlayer = lazy(() => import("./PromoPlayer"));

type ProjectPromoMediaProps = {
    promo: ProjectPromo;
    playable?: boolean;
    className?: string;
};

/** The card and inactive carousel copies stay still and never mount a player. */
export const ProjectPromoMedia = ({ promo, playable = false, className = "w-44 md:w-64" }: ProjectPromoMediaProps) => {
    const { theme } = useTheme();
    const media = promo[theme];

    // A prerendered card doesn't know the visitor's theme. Reserve its space
    // and request only the matching poster once the theme has been resolved.
    const hydrated = useHydrated();
    const poster = hydrated && (
        <img
            src={withBase(media.poster)}
            alt={promo.alt}
            width={720}
            height={1520}
            loading={playable ? "eager" : "lazy"}
            {...(playable ? { fetchpriority: "high" } : {})}
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover"
        />
    );

    return (
        <div className={`relative mx-auto aspect-[9/19] overflow-hidden rounded-2xl border border-neutral-300 bg-[#edf5f5] shadow-xl dark:border-neutral-700 dark:bg-[#071b1f] ${className}`}>
            {playable ? (
                <Suspense fallback={poster}>
                    <PromoPlayer video={media.video} poster={media.poster} captions={promo.captions} />
                </Suspense>
            ) : poster}
        </div>
    );
};
