import { useState } from "react";

export type CopyMessage =
  | { label: string; hint: string }
  | { failure: string; href: string; action: string; external?: boolean };

const FailureLink = ({ href, action, external }: { href: string; action: string; external?: boolean }) => (
  <a className="underline underline-offset-4" href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>{action}</a>
);

/** Floats over a dialog, so a message never moves its rows: below the card on a computer,
 * above the bottom sheet on a phone. Keeps the last message while it fades out. */
export const CopyToast = ({ message }: { message: CopyMessage | null }) => {
  const [last, setLast] = useState(message);
  if (message && JSON.stringify(message) !== JSON.stringify(last)) setLast(message);
  const shown = message ?? last;
  const failed = shown !== null && "failure" in shown;
  return (
    <div className="pointer-events-none absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] md:top-auto md:bottom-6 flex justify-center">
      <div
        role={failed ? "alert" : "status"} data-open={message !== null}
        className="invisible opacity-0 -translate-y-2 md:translate-y-2 data-[open=true]:visible data-[open=true]:opacity-100 data-[open=true]:translate-y-0 data-[open=true]:pointer-events-auto transition-[opacity,transform,visibility] duration-200 ease-out motion-reduce:transition-none max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-background dark:bg-neutral-900 shadow-2xl px-5 py-3 text-center text-sm"
      >
        {shown && ("failure" in shown
          ? <p className="text-gray-600 dark:text-slate-300">{shown.failure}{" "}<FailureLink {...shown} /></p>
          : <>
            <p className="font-semibold text-volt-ink dark:text-volt">{shown.label}</p>
            <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">{shown.hint}</p>
          </>)}
      </div>
    </div>
  );
};

export const CopyFailure = ({ message, href, action, external }: { message: string; href: string; action: string; external?: boolean }) => (
  <p role="alert" className="my-3 text-body-sm text-gray-600 dark:text-slate-300">
    {message}{" "}
    <FailureLink href={href} action={action} external={external} />
  </p>
);
