import { LocalizedText } from "@/components/ui/LocalizedText";
import { ArrowUpRight, Download, User } from "lucide-react";
import { lazy, Suspense, useRef, useState } from "react";
import { withBase } from "@/lib/urls";
import { rememberLocale, useI18n } from "@/i18n/useI18n";
import { HERO_PORTRAIT_SIZES, heroPortraitSrcSet } from "@/data/heroPortrait";
import { eagerPictureRef } from "@/lib/picture";
import { getCreativeUrl } from "@/constants/siteVersions";

const loadContactDialog = () => import("@/components/contact/ContactDialog").then((m) => ({ default: m.ContactDialog }));
const LazyContactDialog = lazy(loadContactDialog);
const CTA = "touch-no-ring select-none h-[3.25rem] px-6 lg:px-8 rounded-full text-[0.9375rem] font-medium flex items-center justify-center gap-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt-ink dark:focus-visible:outline-volt";

export const Hero = () => {
  const { locale, t } = useI18n();
  const cvLang = locale.toUpperCase();
  const [imageError, setImageError] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMounted, setContactMounted] = useState(false);
  const contactBtnRef = useRef<HTMLButtonElement>(null);

  return (
    <section id="home" data-chapter={t.nav.home} className="hero-section relative overflow-hidden dark:bg-background">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background pointer-events-none" />
      <div className="hero-content w-full max-w-[86rem] mx-auto px-6 sm:px-8 lg:px-12 relative z-10 py-20 md:py-0">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 md:gap-12">
          <div className="flex-1 space-y-7 text-center md:text-left">
            <div className="hero-reveal" style={{ animationDelay: "0ms" }}>
              <h1 className="text-gray-900 dark:text-white">
                <span className="text-display-hero relative inline-block">
                  Akbar
                  <svg className="pointer-events-none absolute -bottom-2 left-0 h-3 w-full overflow-visible" viewBox="0 0 200 12" fill="none" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M2 8.5C20 4 40 9 60 6C80 3 100 8 120 5.5C140 3 160 7.5 180 5C190 4 198 6 198 6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength={1} className="hero-stroke-path text-volt-ink/70 dark:text-volt/70" style={{ strokeDasharray: 1, strokeDashoffset: 1, opacity: 0 }} />
                  </svg>
                </span>
                <span className="text-display-role block mt-5 md:mt-6">
                  <LocalizedText>{(c) => <>
                    {c.hero.roleLine1}
                    <span className="block mt-1 text-[0.84em] text-neutral-600 dark:text-neutral-400">{c.hero.founderOf} Lumingo.</span>
                  </>}</LocalizedText>
                </span>
              </h1>
            </div>
            <div className="hero-reveal" style={{ animationDelay: "120ms" }}>
              <p className="text-body-lg text-gray-600 dark:text-slate-300 max-w-md mx-auto md:mx-0"><LocalizedText>{(c) => c.hero.description}</LocalizedText></p>
            </div>
            <div className="hero-reveal" style={{ animationDelay: "200ms" }}>
              <div className="flex flex-wrap justify-center md:justify-start gap-3 pt-2">
                <button
                  ref={contactBtnRef} type="button" aria-haspopup="dialog"
                  onPointerEnter={() => void loadContactDialog()} onFocus={() => void loadContactDialog()}
                  onClick={() => { setContactMounted(true); setContactOpen(true); }}
                  className={`${CTA} bg-gray-900 text-white dark:bg-white dark:text-gray-900 hover:bg-volt-ink dark:hover:bg-volt`}
                >
                  <LocalizedText>{(c) => c.hero.contact}</LocalizedText>
                  <ArrowUpRight className="w-[1.125rem] h-[1.125rem]" strokeWidth={2} aria-hidden="true" />
                </button>
                <a
                  href={withBase(`/CV_Akbar_Azizov_Kotlin&Compose_${cvLang}.pdf`)} download={`Akbar_Azizov_CV_${cvLang}.pdf`}
                  className={`${CTA} border border-gray-300 dark:border-slate-600 text-gray-900 dark:text-slate-200 hover:border-volt-ink dark:hover:border-volt hover:text-volt-ink dark:hover:text-volt`}
                >
                  <LocalizedText>{(c) => c.hero.downloadCv}</LocalizedText>
                  <Download className="w-[1.125rem] h-[1.125rem]" strokeWidth={2} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex-1 flex justify-center md:justify-end relative">
            <div className="hero-portrait relative">
              <div data-door-arch aria-hidden="true" className="absolute inset-x-0 top-16 bottom-0 rounded-t-full bg-gradient-to-b from-volt/25 via-volt/10 to-transparent dark:from-white/[0.07] dark:via-white/[0.03] pointer-events-none" />
              {/* public/door: the arch turns yellow and opens Creative */}
              <div aria-hidden="true" className="door-glow" />
              {imageError ? (
                <div className="relative w-full aspect-[586/934] rounded-t-full flex items-center justify-center pointer-events-none select-none"><User className="w-16 h-16 text-neutral-400 dark:text-neutral-600" strokeWidth={1} /></div>
              ) : (
                <picture data-door-man>
                  <source srcSet={heroPortraitSrcSet("webp", import.meta.env.BASE_URL)} sizes={HERO_PORTRAIT_SIZES} type="image/webp" />
                  <img loading="lazy" ref={eagerPictureRef} sizes={HERO_PORTRAIT_SIZES} srcSet={heroPortraitSrcSet("png", import.meta.env.BASE_URL)} src={withBase("/avatar.png")} alt={t.hero.portraitAlt} width={586} height={934} {...{ fetchpriority: "high" }} decoding="async" draggable={false} onError={() => setImageError(true)} className="relative z-10 w-full h-auto object-contain pointer-events-none select-none" />
                </picture>
              )}
              <a href={getCreativeUrl("/", locale)} onClick={() => rememberLocale(locale)} aria-label={`${t.version.label}: ${t.version.creative}`} className="door-link">
                <span aria-hidden="true" className="door-label text-gray-900 dark:text-white">{t.version.creative}<ArrowUpRight strokeWidth={2} /></span>
              </a>
            </div>
          </div>
        </div>
      </div>
      {contactMounted && <Suspense fallback={null}><LazyContactDialog open={contactOpen} onOpenChange={setContactOpen} returnFocusRef={contactBtnRef} /></Suspense>}
    </section>
  );
};
