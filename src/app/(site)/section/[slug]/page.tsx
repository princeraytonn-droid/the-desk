import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { notFound } from "next/navigation";
import { bySection, section } from "@/lib/queries";
import { ListPage } from "@/components/Stories";

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await section((await params).slug);
  if (s && !(await bySection(s.slug, 1)).length) return { title: s.name, robots: { index: false, follow: true } };
  return s ? { title: `${s.name}: advertising news`, description: s.description ?? undefined, alternates: { canonical: `${SITE.url}/section/${s.slug}` } } : { title: "Section not found" };
}

export default async function SectionPage({ params }: Props) {
  const { slug } = await params;
  const s = await section(slug);
  if (!s) notFound();
  return <ListPage eyebrow="Section" title={s.name} intro={s.description} items={await bySection(slug)} />;
}
