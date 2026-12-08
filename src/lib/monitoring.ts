type CaptureException = typeof import("@sentry/react").captureException;

let monitoringClientPromise: Promise<CaptureException> | null = null;

const dsn = import.meta.env.VITE_SENTRY_DSN;
const monitoringEnabled = import.meta.env.PROD && Boolean(dsn);

const loadMonitoringClient = () => {
  if (!monitoringEnabled) return null;

  if (!monitoringClientPromise) {
    monitoringClientPromise = import("@sentry/react").then(({ init, captureException }) => {
      init({ dsn, environment: "production" });
      return captureException;
    });
  }

  return monitoringClientPromise;
};

export const initMonitoring = () => {
  if (!monitoringEnabled) return;

  const start = () => {
    void loadMonitoringClient()?.catch((error) => {
      console.error("Failed to initialize monitoring", error);
    });
  };
  const schedule = () => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(start, { timeout: 2000 });
    } else {
      window.setTimeout(start, 0);
    }
  };

  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
};

export const captureError = (
  error: Error,
  context?: Record<string, unknown>
) => {
  const clientPromise = loadMonitoringClient();
  if (clientPromise) {
    void clientPromise
      .then((captureException) => captureException(error, { extra: context }))
      .catch((monitoringError) => {
        console.error(error, context);
        console.error("Failed to capture monitoring error", monitoringError);
      });
    return;
  }

  console.error(error, context);
};
