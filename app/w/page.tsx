// Open to anyone with the link. It never touches the database or sign-in: proxy.ts skips it.
import type { Metadata } from "next";
import { Friend } from "@/components/friend";
import { readLink, sum } from "@/lib/friend";
import { title } from "@/lib/paces";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const card = readLink(await searchParams), name = card ? title(card.s) : "Workout", description = (card && sum(card)) || "A workout for you";
  return { title: name, description, openGraph: { title: name, description }, manifest: null, appleWebApp: null };
}
export default async function Page({ searchParams }: Props) { return <Friend card={readLink(await searchParams)} />; }
