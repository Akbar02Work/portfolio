export const CopyNotice = ({ label, hint }: { label: string; hint: string }) => (
  <div role="status" className="my-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 px-4 py-3 text-sm">
    <p className="font-semibold text-volt-ink dark:text-volt">{label}</p>
    <p className="mt-1 text-neutral-600 dark:text-neutral-300">{hint}</p>
  </div>
);

type CopyFailureProps = {
  message: string;
  href: string;
  action: string;
  external?: boolean;
};

/** Leave the original control available for retry, even if clipboard access is blocked. */
export const CopyFailure = ({ message, href, action, external }: CopyFailureProps) => (
  <p role="alert" className="my-3 text-body-sm text-gray-600 dark:text-slate-300">
    {message}{" "}
    <a className="underline underline-offset-4" href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
      {action}
    </a>
  </p>
);
