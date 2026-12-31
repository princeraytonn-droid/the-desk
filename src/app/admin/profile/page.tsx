import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";
import DeskApp from "@/components/DeskApp";
import type { Profile } from "@/lib/types";

export default async function MyProfile() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) redirect("/admin/login");
  const { data: me } = await supabase.from("profiles").select("*").eq("id", u.user.id).single<Profile>();
  if (!me) redirect("/admin/login");
  return <>
    <ProfileForm me={me} email={u.user.email ?? ""} />
    <DeskApp editor={me.role === "editor"} />
  </>;
}
