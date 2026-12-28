import { Masthead } from "@/components/Masthead";
import { Footer } from "@/components/Footer";
import { Tracker } from "@/components/Tracker";
import { sections } from "@/lib/queries";

export const revalidate = 60;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const list = await sections();
  return (
    <>
      <Masthead sections={list} />
      <main>{children}</main>
      <Footer sections={list} />
      <Tracker />
    </>
  );
}
