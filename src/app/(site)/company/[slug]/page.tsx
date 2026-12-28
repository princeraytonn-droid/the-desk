import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { notFound } from "next/navigation";
import { byCompany, company } from "@/lib/queries";
import { ListPage } from "@/components/Stories";

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await company((await params).slug);
  if (c && !(await byCompany(c.slug, 1)).length) return { title: c.name, robots: { index: false, follow: true } };
  return c ? { title: `${c.name}: news and analysis`, description: c.description ?? `The latest ${c.name} news: leadership moves, account wins and analysis from The Desk, with an African lens.`, alternates: { canonical: `${SITE.url}/company/${c.slug}` } } : { title: "Company not found" };
}

export default async function CompanyPage({ params }: Props) {
  const { slug } = await params;
  const c = await company(slug);
  if (!c) notFound();
  return <ListPage eyebrow="Company" title={c.name} intro={c.description ?? `Every story on ${c.name} from The Desk.`} items={await byCompany(slug)} />;
}
