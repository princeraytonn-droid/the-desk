import type { ReactNode } from "react";

export default function AuthSplit({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-center gap-10 py-4 lg:min-h-[65vh] lg:grid-cols-[1.1fr_1fr] lg:gap-20">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="headline mt-3 text-4xl leading-[1.05] md:text-6xl">{title}</h1>
        <div className="mt-6 max-w-xl space-y-4 text-base text-soft md:text-lg">{intro}</div>
      </div>
      <div className="w-full lg:max-w-md lg:justify-self-end">{children}</div>
    </div>
  );
}
