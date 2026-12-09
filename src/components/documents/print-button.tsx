"use client";

import type { JSX } from "react";

export function PrintButton(): JSX.Element {
  return <button type="button" onClick={() => window.print()} className="btn btn-primary print:hidden">Imprimir / Salvar em PDF</button>;
}
