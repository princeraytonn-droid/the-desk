import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { bySection, section } from "@/lib/queries";
import { ListPage } from "@/components/Stories";

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await section((await params).slug);
  return s ? { title: s.name, description: s.description ?? undefined } : { title: "Section not found" };
}

export default async function SectionPage({ params }: Props) {
  const { slug } = await params;
  const s = await section(slug);
  if (!s) notFound();
  return <ListPage eyebrow="Section" title={s.name} intro={s.description} items={await bySection(slug)} />;
}
