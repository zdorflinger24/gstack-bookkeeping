import { router } from "../trpc/trpc";
import { authRouter } from "./auth";
import { accountsRouter } from "./accounts";
import { transactionsRouter } from "./transactions";
import { dashboardRouter } from "./dashboard";
import { reportsRouter } from "./reports";

export const appRouter = router({
  auth: authRouter,
  accounts: accountsRouter,
  transactions: transactionsRouter,
  dashboard: dashboardRouter,
  reports: reportsRouter,
});

export type AppRouter = typeof appRouter;
