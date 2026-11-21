import type { Metadata } from "next";
import type { JSX } from "react";

import { connection } from "next/server";

import { EntryCreatePage } from "@/components/domain/entry-pages";

export const metadata: Metadata = { title: "Novo lançamento" };
export const instant = false;

export default async function Page(): Promise<JSX.Element> {
  await connection();
  return <EntryCreatePage kind="revenue" />;
}
