import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      <div className="max-w-2xl text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          GStack Bookkeeping
        </h1>
        <p className="text-lg text-muted-foreground">
          Simple double-entry bookkeeping for solo founders. Track cash, burn
          rate, and runway.
        </p>
      </div>
      <div className="flex gap-4">
        <Link href="/login" className={cn(buttonVariants())}>
          Log in
        </Link>
        <Link
          href="/signup"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Sign up
        </Link>
      </div>
    </div>
  );
}
