/* eslint-disable @next/next/no-img-element */
export function Logo({ className = "h-9" }: { className?: string }) {
  return (
    <span className={`rc-logo ${className}`}>
      <img src="/rc-logo.png" alt="" className="rc-logo-white" />
      <img src="/rc-logo-color.png" alt="" className="rc-logo-color" />
    </span>
  );
}
