import type { Metadata } from "next";
import type { JSX } from "react";

import { connection } from "next/server";

import type { EntryListSearch } from "@/components/domain/entry-pages";

import { EntryListPage } from "@/components/domain/entry-pages";

export const metadata: Metadata = { title: "Receitas" };
export const instant = false;

type PageProps = { searchParams: Promise<EntryListSearch> };

export default async function Page({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  return <EntryListPage kind="revenue" search={await searchParams} />;
}
