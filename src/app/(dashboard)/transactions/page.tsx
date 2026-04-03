"use client";

import Link from "next/link";
import { trpc } from "@/lib/trpc";
import Decimal from "decimal.js";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Trash2 } from "lucide-react";

const fmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default function TransactionsPage() {
  const utils = trpc.useUtils();
  const { data: transactions, isLoading } = trpc.transactions.list.useQuery();
  const deleteTx = trpc.transactions.delete.useMutation({
    onSuccess: () => utils.transactions.list.invalidate(),
  });

  if (isLoading) {
    return <div className="text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
        <Button size="sm" asChild>
          <Link href="/transactions/new">New Transaction</Link>
        </Button>
      </div>

      {(!transactions || transactions.length === 0) ? (
        <p className="text-sm text-muted-foreground">
          No transactions yet.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((tx) => {
              const totalDebit = tx.lines
                .filter((l) => l.type === "debit")
                .reduce((sum, l) => sum.plus(l.amount), new Decimal(0));

              return (
                <TableRow key={tx.id}>
                  <TableCell className="whitespace-nowrap">
                    {new Date(tx.date).toLocaleDateString()}
                  </TableCell>
                  <TableCell>{tx.description}</TableCell>
                  <TableCell className="text-right font-mono">
                    {fmt.format(totalDebit.toNumber())}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        tx.status === "posted" ? "default" : "secondary"
                      }
                    >
                      {tx.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteTx.mutate({ id: tx.id })}
                      disabled={deleteTx.isPending}
                    >
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
