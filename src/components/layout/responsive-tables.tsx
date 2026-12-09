"use client";

import { useEffect } from "react";

/**
 * No celular, as tabelas das listagens viram cartões empilhados (ver `.table-card` em globals.css).
 * Este componente copia o texto de cada cabeçalho (<th>) para o atributo `data-label` das células,
 * que o CSS usa como rótulo. Reaplica quando o conteúdo da página muda.
 */
export function ResponsiveTables(): null {
  useEffect(() => {
    const apply = (): void => {
      document.querySelectorAll<HTMLTableElement>(".table-card table").forEach((table) => {
        const labels = Array.from(table.querySelectorAll("thead th")).map((th) => th.textContent?.trim() ?? "");
        table.querySelectorAll("tbody tr").forEach((row) => {
          Array.from(row.children).forEach((cell, index) => {
            const label = labels[index] ?? "";
            if (cell.getAttribute("data-label") !== label) cell.setAttribute("data-label", label);
          });
        });
      });
    };
    apply();
    const target = document.getElementById("conteudo");
    if (!target) return;
    const observer = new MutationObserver(apply);
    observer.observe(target, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return null;
}
