import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getDb, getDbInfo } from "@/db";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await getDb();
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const dbInfo = getDbInfo();

  return (
    <AppShell user={user} dbInfo={dbInfo}>
      {children}
    </AppShell>
  );
}
