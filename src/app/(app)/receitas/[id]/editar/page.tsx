import type { Metadata } from "next";
import type { JSX } from "react";

import { connection } from "next/server";

import { EntryEditPage } from "@/components/domain/entry-pages";

export const metadata: Metadata = { title: "Editar lançamento" };
export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
};

export default async function Page({ params, searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  return <EntryEditPage kind="revenue" id={id} erro={sp.erro} />;
}
