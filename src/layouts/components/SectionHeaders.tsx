"use client";

import type { ReactNode } from "react";

type Props = { title: string; children?: ReactNode; action?: ReactNode; /** kept for older call sites */ tone?: string };

/** The heading at the top of an app page: a title, one line under it, the page's actions on the right, a thin rule below. */
export function PageHeader({ title, children, action }: Props) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5 dark:border-darkmode-border">
      <div className="min-w-0">
        <h1>{title}</h1>
        {children && <p className="mt-2 max-w-2xl text-text-light dark:text-darkmode-text-light">{children}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-3">{action}</div>}
    </header>
  );
}
