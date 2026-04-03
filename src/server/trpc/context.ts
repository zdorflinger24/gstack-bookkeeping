import { auth } from "@/lib/auth";
import { db } from "@/db";
import { companies } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function createContext() {
  const session = await auth();

  let companyId: string | null = null;

  if (session?.user?.id) {
    const [company] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.userId, session.user.id))
      .limit(1);
    companyId = company?.id ?? null;
  }

  return {
    session,
    userId: session?.user?.id ?? null,
    companyId,
    db,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
