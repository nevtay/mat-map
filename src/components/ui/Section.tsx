import type { ReactNode } from "react";

/** Labelled block inside the details panel, with an optional action on the right. */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mt-4 md:mt-6">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="label">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
