import { AppNav } from "@/components/AppNav";
import { requireUser } from "@/lib/auth";

// Every page inside (app) requires a logged-in user.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <AppNav userName={user.name} />
      {children}
    </>
  );
}
