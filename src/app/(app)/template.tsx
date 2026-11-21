import type { JSX, ReactNode } from "react";

export default function AppTemplate({ children }: { children: ReactNode }): JSX.Element {
  return <div className="animate-page">{children}</div>;
}
