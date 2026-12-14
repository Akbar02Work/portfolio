import { Component, type ErrorInfo, type ReactNode } from "react";
import { captureError } from "@/lib/monitoring";
import { localeFromPath } from "@/i18n/locales";
import { messages } from "@/i18n/messages";

const currentMessages = () => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const pathname = window.location.pathname;
  const path = base && pathname.startsWith(base) ? pathname.slice(base.length) || "/" : pathname;
  return messages[localeFromPath(path)];
};

export class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    captureError(error, { componentStack: info.componentStack, source: "ErrorBoundary" });
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    const t = currentMessages();
    return (
      <div className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-white flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-heading-3">{t.error.title}</h1>
          <p className="text-body-sm text-gray-600 dark:text-slate-400">{t.error.text}</p>
          <button type="button" onClick={() => window.location.reload()} className="inline-flex items-center justify-center rounded-full bg-black text-white dark:bg-white dark:text-black px-5 py-2 text-button shadow-sm transition hover:scale-[1.02]">
            {t.error.reload}
          </button>
        </div>
      </div>
    );
  }
}
