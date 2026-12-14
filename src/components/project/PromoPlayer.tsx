import { useI18n } from "@/i18n/useI18n";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";
import { withBase } from "@/lib/urls";
import { Captions, CaptionsOff, Maximize2, Minimize2, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from "react";

type Playback = { time: number; playing: boolean };
type WebkitDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type WebkitEl = HTMLElement & { webkitRequestFullscreen?: () => void };
type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const HIDE_AFTER_MS = 2200;
const SEEK_STEP = 5;
const ICON = "h-[18px] w-[18px]";

// eslint-disable-next-line react-refresh/only-export-components
export const formatTime = (seconds: number): string => {
  const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

// eslint-disable-next-line react-refresh/only-export-components
export const clampSeekTime = (time: number, duration: number): number | null =>
  Number.isFinite(duration) && duration >= 0 && Number.isFinite(time) ? Math.min(duration, Math.max(0, time)) : null;

const fsEl = () => document.fullscreenElement ?? (document as WebkitDoc).webkitFullscreenElement ?? null;

const ControlButton = ({ label, onClick, children, buttonRef }: { label: string; onClick: () => void; children: ReactNode; buttonRef?: Ref<HTMLButtonElement> }) => (
  <button ref={buttonRef} type="button" aria-label={label} title={label} onClick={onClick} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-volt">
    {children}
  </button>
);

const PromoPlayer = ({ video, poster, captions }: { video: string; poster: string; captions: string }) => {
  const { t } = useI18n();
  const labels = t.project.player;
  const rootRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLVideoElement>(null);
  const overlayPlayRef = useRef<HTMLButtonElement>(null);
  const playbackBtnRef = useRef<HTMLButtonElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const durationRef = useRef<HTMLSpanElement>(null);
  const uiRef = useRef({ transferFocus: false, trackRect: null as DOMRect | null, hideTimer: 0, lastReveal: 0, lastPointer: "mouse", seeking: false });

  const [source, setSource] = useState<{ video: string; resume?: Playback }>({ video });
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  useIsomorphicLayoutEffect(() => {
    if (source.video === video) return;
    const p = playerRef.current;
    const resume = p && (p.currentTime > 0 || !p.paused) ? { time: p.currentTime, playing: !p.paused } : source.resume;
    setSource({ video, resume });
  }, [video, source]);

  useEffect(() => {
    const p = playerRef.current, ui = uiRef.current;
    return () => {
      p?.pause();
      window.clearTimeout(ui.hideTimer);
      if (p && !p.isConnected) { p.removeAttribute("src"); p.load(); }
    };
  }, []);

  const paint = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    const dur = Number.isFinite(p.duration) ? p.duration : 0;
    const ratio = dur > 0 ? Math.min(1, Math.max(0, p.currentTime / dur)) : 0;
    if (fillRef.current) fillRef.current.style.transform = `scaleX(${ratio})`;
    if (thumbRef.current) thumbRef.current.style.transform = `translateX(${ratio * 100}%)`;
    const time = formatTime(p.currentTime), total = formatTime(dur);
    if (timeRef.current && timeRef.current.textContent !== time) timeRef.current.textContent = time;
    if (durationRef.current && durationRef.current.textContent !== ` / ${total}`) durationRef.current.textContent = ` / ${total}`;
    const track = trackRef.current, val = `${time} / ${total}`;
    if (track && track.getAttribute("aria-valuetext") !== val) {
      track.setAttribute("aria-valuemax", String(Math.floor(dur)));
      track.setAttribute("aria-valuenow", String(Math.floor(p.currentTime)));
      track.setAttribute("aria-valuetext", val);
    }
  }, []);

  useEffect(() => { if (started) paint(); }, [started, paint]);
  useIsomorphicLayoutEffect(() => {
    if (!playing || !uiRef.current.transferFocus) return;
    uiRef.current.transferFocus = false;
    playbackBtnRef.current?.focus({ preventScroll: true });
  }, [playing]);

  useEffect(() => {
    const p = playerRef.current;
    const sync = () => setFullscreen(fsEl() === rootRef.current);
    const enter = () => setFullscreen(true), exit = () => setFullscreen(false);
    document.addEventListener("fullscreenchange", sync); document.addEventListener("webkitfullscreenchange", sync);
    p?.addEventListener("webkitbeginfullscreen", enter); p?.addEventListener("webkitendfullscreen", exit);
    return () => {
      document.removeEventListener("fullscreenchange", sync); document.removeEventListener("webkitfullscreenchange", sync);
      p?.removeEventListener("webkitbeginfullscreen", enter); p?.removeEventListener("webkitendfullscreen", exit);
    };
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    window.clearTimeout(uiRef.current.hideTimer);
    const p = playerRef.current;
    if (!p || p.paused) return;
    uiRef.current.hideTimer = window.setTimeout(() => {
      const kbdInside = uiRef.current.lastPointer === "keyboard" && rootRef.current?.contains(document.activeElement);
      if (!uiRef.current.seeking && !kbdInside) setControlsVisible(false);
    }, HIDE_AFTER_MS);
  }, []);

  useEffect(() => {
    if (playing) revealControls();
    else { window.clearTimeout(uiRef.current.hideTimer); setControlsVisible(true); }
  }, [playing, revealControls]);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p) return;
    if (p.paused) void p.play().catch(() => {});
    else { if (source.resume) setSource({ video: source.video }); p.pause(); }
  };

  const toggleFullscreen = () => {
    const root = rootRef.current as WebkitEl | null, p = playerRef.current as WebkitVideo | null;
    if (!root || !p) return;
    if (fsEl()) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else (document as WebkitDoc).webkitExitFullscreen?.();
    } else if (root.requestFullscreen) void root.requestFullscreen().catch(() => p.webkitEnterFullscreen?.());
    else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
    else p.webkitEnterFullscreen?.();
  };

  const seekTo = (time: number) => {
    const p = playerRef.current, clamped = p ? clampSeekTime(time, p.duration) : null;
    if (!p || clamped === null) return;
    p.currentTime = clamped;
    paint();
  };

  const seekFromPointer = (clientX: number) => {
    const rect = uiRef.current.trackRect ?? trackRef.current?.getBoundingClientRect(), p = playerRef.current;
    if (rect?.width && p && Number.isFinite(p.duration)) seekTo(((clientX - rect.left) / rect.width) * p.duration);
  };

  const endSeek = () => {
    if (!uiRef.current.seeking) return;
    uiRef.current.seeking = false; uiRef.current.trackRect = null; revealControls();
  };

  const hidden = started && playing && !controlsVisible;
  const hasCaptions = Boolean(captions.trim());

  return (
    <div
      ref={rootRef} data-no-drag="" data-controls={hidden ? "hidden" : "visible"}
      onPointerMove={(e) => {
        if (e.pointerType === "touch") return;
        uiRef.current.lastPointer = e.pointerType;
        if (e.timeStamp - uiRef.current.lastReveal < 150 && controlsVisible) return;
        uiRef.current.lastReveal = e.timeStamp;
        revealControls();
      }}
      onPointerDown={(e) => { uiRef.current.lastPointer = e.pointerType; }}
      onFocus={revealControls}
      onKeyDown={(e) => {
        uiRef.current.lastPointer = "keyboard"; revealControls();
        if (e.key !== "Escape" && !e.metaKey && !e.ctrlKey && !e.altKey) e.stopPropagation();
      }}
      className={`promo-player group/player relative h-full w-full overflow-hidden bg-black ${hidden ? "cursor-none" : "cursor-default"}`}
    >
      <video
        ref={playerRef} src={withBase(source.video)} poster={withBase(poster)} playsInline preload={source.resume ? "auto" : "none"}
        aria-label={t.project.film} className="h-full w-full object-cover"
        onClick={() => { if (hidden && uiRef.current.lastPointer !== "mouse") revealControls(); else togglePlay(); }}
        onPlay={() => { uiRef.current.transferFocus = document.activeElement === overlayPlayRef.current; setPlaying(true); setStarted(true); }}
        onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onEmptied={(e) => setPlaying(!e.currentTarget.paused)} onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onTimeUpdate={paint} onSeeked={paint} onDurationChange={paint}
        onLoadedMetadata={(e) => {
          const p = e.currentTarget, track = p.textTracks[0];
          if (track) track.mode = captionsOn ? "showing" : "hidden";
          if (source.resume) {
            const clamped = clampSeekTime(source.resume.time, p.duration);
            if (clamped !== null) p.currentTime = clamped;
            if (source.resume.playing) void p.play().catch(() => {});
            setSource({ video: source.video });
          }
          paint();
        }}
      >
        {hasCaptions && <track kind="captions" src={withBase(captions)} srcLang="en" label={labels.captionsLabel} />}
        <a href={withBase(video)}>{t.project.openVideo}</a>
      </video>

      {!playing && (
        <button
          ref={overlayPlayRef} type="button" aria-label={labels.play} tabIndex={started ? -1 : 0} aria-hidden={started || undefined} onClick={togglePlay}
          className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/25 backdrop-blur-md transition-transform duration-200 ease-out hover:scale-105 hover:bg-black/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt motion-reduce:transition-none"
        >
          <Play aria-hidden="true" className="ml-1 h-7 w-7" fill="currentColor" strokeWidth={0} />
        </button>
      )}

      {started && (
        <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-2 pb-2 pt-10 transition-opacity duration-300 ease-out motion-reduce:transition-none ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}>
          <div
            ref={trackRef} role="slider" tabIndex={0} aria-label={labels.seek} aria-valuemin={0} aria-valuemax={0} aria-valuenow={0}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              e.stopPropagation();
              uiRef.current.seeking = true;
              uiRef.current.trackRect = trackRef.current?.getBoundingClientRect() ?? null;
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* Continue seek without capture. */ }
              seekFromPointer(e.clientX);
            }}
            onPointerMove={(e) => { if (uiRef.current.seeking) seekFromPointer(e.clientX); }}
            onPointerUp={endSeek} onPointerCancel={endSeek} onLostPointerCapture={endSeek}
            onKeyDown={(e) => {
              const p = playerRef.current;
              if (!p) return;
              const moves: Record<string, number> = {
                ArrowLeft: p.currentTime - SEEK_STEP, ArrowDown: p.currentTime - SEEK_STEP,
                ArrowRight: p.currentTime + SEEK_STEP, ArrowUp: p.currentTime + SEEK_STEP, Home: 0, End: p.duration,
              };
              const target = moves[e.key];
              if (target === undefined) return;
              e.preventDefault();
              seekTo(target);
            }}
            className="group/seek relative mx-2 flex h-4 cursor-pointer touch-none items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt"
          >
            <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-white/30 transition-[height] duration-150 group-hover/seek:h-[5px]">
              <div ref={fillRef} className="absolute inset-0 origin-left scale-x-0 rounded-full bg-volt" />
            </div>
            <div ref={thumbRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
              <span className="absolute left-0 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-white shadow transition-transform duration-150 group-hover/seek:scale-100 group-focus-visible/seek:scale-100" />
            </div>
          </div>

          <div className="mt-1 flex items-center gap-0.5">
            <ControlButton label={playing ? labels.pause : labels.play} onClick={togglePlay} buttonRef={playbackBtnRef}>
              {playing ? <Pause aria-hidden="true" className={ICON} fill="currentColor" strokeWidth={0} /> : <Play aria-hidden="true" className={`ml-0.5 ${ICON}`} fill="currentColor" strokeWidth={0} />}
            </ControlButton>
            <span className="ml-1 whitespace-nowrap font-mono text-[11px] tabular-nums text-white/85">
              <span ref={timeRef}>0:00</span><span ref={durationRef} data-duration="" className="hidden text-white/55 md:inline"> / 0:00</span>
            </span>
            <span className="flex-1" />
            <ControlButton label={captionsOn ? labels.captionsOff : labels.captionsOn} onClick={() => {
              const track = playerRef.current?.textTracks[0];
              if (!track) return;
              const next = !captionsOn; track.mode = next ? "showing" : "hidden"; setCaptionsOn(next);
            }}>
              {captionsOn ? <Captions aria-hidden="true" className={ICON} /> : <CaptionsOff aria-hidden="true" className={`${ICON} opacity-80`} />}
            </ControlButton>
            <ControlButton label={muted ? labels.unmute : labels.mute} onClick={() => { if (playerRef.current) playerRef.current.muted = !playerRef.current.muted; }}>
              {muted ? <VolumeX aria-hidden="true" className={ICON} /> : <Volume2 aria-hidden="true" className={ICON} />}
            </ControlButton>
            <ControlButton label={fullscreen ? labels.exitFullscreen : labels.fullscreen} onClick={toggleFullscreen}>
              {fullscreen ? <Minimize2 aria-hidden="true" className={ICON} /> : <Maximize2 aria-hidden="true" className={ICON} />}
            </ControlButton>
          </div>
        </div>
      )}
    </div>
  );
};

export default PromoPlayer;
