import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { byCompany, company } from "@/lib/queries";
import { ListPage } from "@/components/Stories";

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await company((await params).slug);
  return c ? { title: `${c.name}: news and analysis`, description: `Every story on ${c.name} from The Desk.` } : { title: "Company not found" };
}

export default async function CompanyPage({ params }: Props) {
  const { slug } = await params;
  const c = await company(slug);
  if (!c) notFound();
  return <ListPage eyebrow="Company" title={c.name} intro={c.description ?? `Every story on ${c.name} from The Desk.`} items={await byCompany(slug)} />;
}
