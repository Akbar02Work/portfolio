type CaptureException = typeof import("@sentry/react").captureException;

let clientPromise: Promise<CaptureException> | null = null;
const dsn = import.meta.env.VITE_SENTRY_DSN;
const enabled = import.meta.env.PROD && Boolean(dsn);

const loadClient = () => {
  if (!enabled) return null;
  clientPromise ??= import("@sentry/react").then(({ init, captureException }) => {
    init({ dsn, environment: "production" });
    return captureException;
  });
  return clientPromise;
};

export const initMonitoring = () => {
  if (!enabled) return;
  const start = () => { void loadClient()?.catch((err) => console.error("Failed to initialize monitoring", err)); };
  const schedule = () =>
    typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(start, { timeout: 2000 })
      : window.setTimeout(start, 0);
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
};

export const captureError = (error: Error, context?: Record<string, unknown>) => {
  const pending = loadClient();
  if (!pending) { console.error(error, context); return; }
  void pending
    .then((captureException) => captureException(error, { extra: context }))
    .catch((err) => { console.error(error, context); console.error("Failed to capture monitoring error", err); });
};
