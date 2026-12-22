export function VersionSwitch({ businessUrl }: { businessUrl: string }) {
  return (
    <div className="version-switch" role="group" aria-label="Site version">
      <a className="version-switch__opt" href={businessUrl} data-cursor="hover" data-cursor-label="Biz">Business</a>
      <span className="version-switch__opt is-active" aria-current="page">Signal Lab</span>
    </div>
  );
}
