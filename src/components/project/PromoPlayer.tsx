import { useI18n } from "@/i18n/useI18n";
import { withBase } from "@/lib/urls";
import { Captions, CaptionsOff, Maximize2, Minimize2, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";

type Playback = { time: number; playing: boolean };

type WebkitDocument = Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => void;
};
type WebkitElement = HTMLElement & { webkitRequestFullscreen?: () => void };
type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const HIDE_CONTROLS_AFTER = 2200;
const SEEK_STEP = 5;

const formatTime = (seconds: number) => {
    const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

const fullscreenElement = () => document.fullscreenElement ?? (document as WebkitDocument).webkitFullscreenElement ?? null;

const ControlButton = ({ label, onClick, children, buttonRef }: {
    label: string;
    onClick: () => void;
    children: ReactNode;
    buttonRef?: Ref<HTMLButtonElement>;
}) => (
    <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        onClick={onClick}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-volt"
    >
        {children}
    </button>
);

/** Loaded on demand: only the active promo slide on a case page mounts it. */
const PromoPlayer = ({ video, poster, captions }: { video: string; poster: string; captions: string }) => {
    const { t } = useI18n();
    const labels = t.project.player;
    const rootRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<HTMLVideoElement>(null);
    const overlayPlayRef = useRef<HTMLButtonElement>(null);
    const playbackButtonRef = useRef<HTMLButtonElement>(null);
    const transferPlayFocusRef = useRef(false);
    const trackRef = useRef<HTMLDivElement>(null);
    const fillRef = useRef<HTMLDivElement>(null);
    const thumbRef = useRef<HTMLDivElement>(null);
    const timeRef = useRef<HTMLSpanElement>(null);
    const durationRef = useRef<HTMLSpanElement>(null);
    const hideTimerRef = useRef<number>(0);
    const lastPointerRef = useRef<string>("mouse");
    const seekingRef = useRef(false);

    const [source, setSource] = useState<{ video: string; resume?: Playback }>({ video });
    const [playing, setPlaying] = useState(false);
    const [started, setStarted] = useState(false);
    const [muted, setMuted] = useState(false);
    const [captionsOn, setCaptionsOn] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);
    const [controlsVisible, setControlsVisible] = useState(true);

    useLayoutEffect(() => {
        if (source.video === video) return;
        const player = playerRef.current;
        // Capture before React changes src; the browser resets playback when it changes.
        const resume = source.resume ?? (player && (player.currentTime > 0 || !player.paused)
            ? { time: player.currentTime, playing: !player.paused }
            : undefined);
        setSource({ video, resume });
    }, [video, source]);

    useEffect(() => {
        const player = playerRef.current;
        return () => {
            player?.pause();
            window.clearTimeout(hideTimerRef.current);
            // A removed <video> keeps its decoder and network buffers until garbage
            // collection. Release them now; StrictMode's simulated unmount keeps the
            // element attached, so it is left alone.
            if (player && !player.isConnected) {
                player.removeAttribute("src");
                player.load();
            }
        };
    }, []);

    /** Progress is painted straight to the DOM so playback never re-renders React. */
    const paint = useCallback(() => {
        const player = playerRef.current;
        if (!player) return;
        const duration = Number.isFinite(player.duration) ? player.duration : 0;
        const ratio = duration > 0 ? Math.min(1, player.currentTime / duration) : 0;
        if (fillRef.current) fillRef.current.style.transform = `scaleX(${ratio})`;
        if (thumbRef.current) thumbRef.current.style.transform = `translateX(${ratio * 100}%)`;
        const time = formatTime(player.currentTime);
        const total = formatTime(duration);
        if (timeRef.current && timeRef.current.textContent !== time) timeRef.current.textContent = time;
        if (durationRef.current && durationRef.current.textContent !== ` / ${total}`) {
            durationRef.current.textContent = ` / ${total}`;
        }
        const track = trackRef.current;
        if (!track) return;
        const value = `${time} / ${total}`;
        if (track.getAttribute("aria-valuetext") === value) return;
        track.setAttribute("aria-valuemax", String(Math.floor(duration)));
        track.setAttribute("aria-valuenow", String(Math.floor(player.currentTime)));
        track.setAttribute("aria-valuetext", value);
    }, []);

    useEffect(() => {
        if (started) paint();
    }, [started, paint]);

    useLayoutEffect(() => {
        if (!playing || !transferPlayFocusRef.current) return;
        transferPlayFocusRef.current = false;
        playbackButtonRef.current?.focus({ preventScroll: true });
    }, [playing]);

    useEffect(() => {
        const sync = () => setFullscreen(fullscreenElement() === rootRef.current);
        document.addEventListener("fullscreenchange", sync);
        document.addEventListener("webkitfullscreenchange", sync);
        return () => {
            document.removeEventListener("fullscreenchange", sync);
            document.removeEventListener("webkitfullscreenchange", sync);
        };
    }, []);

    /** Controls stay up while paused and fade out shortly after the last activity during playback. */
    const revealControls = useCallback(() => {
        setControlsVisible(true);
        window.clearTimeout(hideTimerRef.current);
        const player = playerRef.current;
        if (!player || player.paused) return;
        hideTimerRef.current = window.setTimeout(() => {
            // Keyboard users keep the controls they are moving through.
            const keyboardInside = lastPointerRef.current === "keyboard" && rootRef.current?.contains(document.activeElement);
            if (seekingRef.current || keyboardInside) return;
            setControlsVisible(false);
        }, HIDE_CONTROLS_AFTER);
    }, []);

    useEffect(() => {
        if (playing) revealControls();
        else {
            window.clearTimeout(hideTimerRef.current);
            setControlsVisible(true);
        }
    }, [playing, revealControls]);

    const togglePlay = () => {
        const player = playerRef.current;
        if (!player) return;
        if (player.paused) void player.play().catch(() => { /* The fallback link inside <video> stays available. */ });
        else player.pause();
    };

    const toggleMute = () => {
        const player = playerRef.current;
        if (player) player.muted = !player.muted;
    };

    const toggleCaptions = () => {
        const track = playerRef.current?.textTracks[0];
        if (!track) return;
        const next = !captionsOn;
        track.mode = next ? "showing" : "hidden";
        setCaptionsOn(next);
    };

    const toggleFullscreen = () => {
        const root = rootRef.current as WebkitElement | null;
        const player = playerRef.current as WebkitVideo | null;
        if (!root || !player) return;
        if (fullscreenElement()) {
            if (document.fullscreenElement) {
                void document.exitFullscreen().catch(() => { /* Already left. */ });
            } else {
                (document as WebkitDocument).webkitExitFullscreen?.();
            }
            return;
        }
        if (root.requestFullscreen) void root.requestFullscreen().catch(() => player.webkitEnterFullscreen?.());
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
        // iPhone Safari only allows the video element itself to go full screen.
        else player.webkitEnterFullscreen?.();
    };

    const seekTo = (time: number) => {
        const player = playerRef.current;
        if (!player || !Number.isFinite(player.duration)) return;
        player.currentTime = Math.min(player.duration, Math.max(0, time));
        paint();
    };

    const seekFromPointer = (clientX: number) => {
        const track = trackRef.current;
        const player = playerRef.current;
        if (!track || !player || !Number.isFinite(player.duration)) return;
        const rect = track.getBoundingClientRect();
        if (!rect.width) return;
        seekTo(((clientX - rect.left) / rect.width) * player.duration);
    };

    const hidden = started && playing && !controlsVisible;

    return (
        <div
            ref={rootRef}
            data-no-drag=""
            data-controls={hidden ? "hidden" : "visible"}
            onPointerMove={(event) => {
                if (event.pointerType === "touch") return;
                lastPointerRef.current = event.pointerType;
                revealControls();
            }}
            onPointerDown={(event) => { lastPointerRef.current = event.pointerType; }}
            onFocus={revealControls}
            onKeyDown={(event) => {
                lastPointerRef.current = "keyboard";
                revealControls();
                if (event.key === "Escape" || event.metaKey || event.ctrlKey || event.altKey) return;
                // Keep player keys away from the gallery's own arrow-key stepping.
                event.stopPropagation();
            }}
            className={`promo-player group/player relative h-full w-full overflow-hidden bg-black ${hidden ? "cursor-none" : "cursor-default"}`}
        >
            <video
                ref={playerRef}
                src={withBase(source.video)}
                poster={withBase(poster)}
                playsInline
                preload={source.resume ? "auto" : "none"}
                aria-label={t.project.film}
                className="h-full w-full object-cover"
                onClick={() => {
                    // On touch, the first tap only brings the hidden controls back.
                    if (hidden && lastPointerRef.current !== "mouse") {
                        revealControls();
                        return;
                    }
                    togglePlay();
                }}
                onPlay={() => {
                    transferPlayFocusRef.current = document.activeElement === overlayPlayRef.current;
                    setPlaying(true);
                    setStarted(true);
                }}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                onEmptied={(event) => setPlaying(!event.currentTarget.paused)}
                onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
                onTimeUpdate={paint}
                onSeeked={paint}
                onDurationChange={paint}
                onLoadedMetadata={(event) => {
                    const player = event.currentTarget;
                    const track = player.textTracks[0];
                    if (track) track.mode = captionsOn ? "showing" : "hidden";
                    const resume = source.resume;
                    if (resume) {
                        player.currentTime = Math.min(resume.time, player.duration);
                        if (resume.playing) void player.play().catch(() => { /* The play button stays available. */ });
                        setSource({ video: source.video });
                    }
                    paint();
                }}
            >
                <track kind="captions" src={withBase(captions)} srcLang="en" label="English" />
                <a href={withBase(video)}>{t.project.openVideo}</a>
            </video>

            {!playing && <button
                ref={overlayPlayRef}
                type="button"
                aria-label={labels.play}
                tabIndex={started ? -1 : 0}
                aria-hidden={started || undefined}
                onClick={togglePlay}
                className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/25 backdrop-blur-md transition-transform duration-200 ease-out hover:scale-105 hover:bg-black/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt motion-reduce:transition-none"
            >
                <Play aria-hidden="true" className="ml-1 h-7 w-7" fill="currentColor" strokeWidth={0} />
            </button>}

            {started && (
                <div
                    className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-2 pb-2 pt-10 transition-opacity duration-300 ease-out motion-reduce:transition-none ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}
                >
                    <div
                        ref={trackRef}
                        role="slider"
                        tabIndex={0}
                        aria-label={labels.seek}
                        aria-valuemin={0}
                        aria-valuemax={0}
                        aria-valuenow={0}
                        onPointerDown={(event) => {
                            if (!event.isPrimary || event.button !== 0) return;
                            event.stopPropagation();
                            seekingRef.current = true;
                            event.currentTarget.setPointerCapture(event.pointerId);
                            seekFromPointer(event.clientX);
                        }}
                        onPointerMove={(event) => {
                            if (!seekingRef.current) return;
                            seekFromPointer(event.clientX);
                        }}
                        onPointerUp={() => {
                            if (!seekingRef.current) return;
                            seekingRef.current = false;
                            revealControls();
                        }}
                        onLostPointerCapture={() => {
                            if (!seekingRef.current) return;
                            seekingRef.current = false;
                            revealControls();
                        }}
                        onKeyDown={(event) => {
                            const player = playerRef.current;
                            if (!player) return;
                            const moves: Record<string, number> = {
                                ArrowLeft: player.currentTime - SEEK_STEP,
                                ArrowDown: player.currentTime - SEEK_STEP,
                                ArrowRight: player.currentTime + SEEK_STEP,
                                ArrowUp: player.currentTime + SEEK_STEP,
                                Home: 0,
                                End: player.duration,
                            };
                            const target = moves[event.key];
                            if (target === undefined) return;
                            event.preventDefault();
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
                        <ControlButton label={playing ? labels.pause : labels.play} onClick={togglePlay} buttonRef={playbackButtonRef}>
                            {playing
                                ? <Pause aria-hidden="true" className="h-[18px] w-[18px]" fill="currentColor" strokeWidth={0} />
                                : <Play aria-hidden="true" className="ml-0.5 h-[18px] w-[18px]" fill="currentColor" strokeWidth={0} />}
                        </ControlButton>
                        <span className="ml-1 whitespace-nowrap font-mono text-[11px] tabular-nums text-white/85">
                            <span ref={timeRef}>0:00</span>
                            {/* The phone-sized slide has room for the elapsed time only. */}
                            <span ref={durationRef} data-duration="" className="hidden text-white/55 md:inline"> / 0:00</span>
                        </span>
                        <span className="flex-1" />
                        <ControlButton label={captionsOn ? labels.captionsOff : labels.captionsOn} onClick={toggleCaptions}>
                            {captionsOn
                                ? <Captions aria-hidden="true" className="h-[18px] w-[18px]" />
                                : <CaptionsOff aria-hidden="true" className="h-[18px] w-[18px] opacity-80" />}
                        </ControlButton>
                        <ControlButton label={muted ? labels.unmute : labels.mute} onClick={toggleMute}>
                            {muted
                                ? <VolumeX aria-hidden="true" className="h-[18px] w-[18px]" />
                                : <Volume2 aria-hidden="true" className="h-[18px] w-[18px]" />}
                        </ControlButton>
                        <ControlButton label={fullscreen ? labels.exitFullscreen : labels.fullscreen} onClick={toggleFullscreen}>
                            {fullscreen
                                ? <Minimize2 aria-hidden="true" className="h-[18px] w-[18px]" />
                                : <Maximize2 aria-hidden="true" className="h-[18px] w-[18px]" />}
                        </ControlButton>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PromoPlayer;
