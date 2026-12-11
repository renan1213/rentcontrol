import type { JSX, ReactNode } from "react";

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
};

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps): JSX.Element {
  return (
    <div className="rc-page-header mb-6 flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="rc-page-eyebrow kbd-label !text-accent">{eyebrow}</p> : null}
        <h1 className="rc-page-title mt-1 text-[1.7rem] font-semibold tracking-[-0.045em] text-slate-950">{title}</h1>
        {description ? <p className="mt-1.5 max-w-3xl text-[13px] leading-6 text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
