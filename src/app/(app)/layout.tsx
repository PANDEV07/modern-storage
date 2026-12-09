import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { SidebarShell } from "@/components/SidebarShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await getDb();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return <SidebarShell user={user}>{children}</SidebarShell>;
}
