"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Decimal from "decimal.js";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Plus, Trash2 } from "lucide-react";

interface LineItem {
  id: string;
  accountId: string;
  amount: string;
  type: "debit" | "credit";
}

function newLine(): LineItem {
  return {
    id: crypto.randomUUID(),
    accountId: "",
    amount: "",
    type: "debit",
  };
}

export default function NewTransactionPage() {
  const router = useRouter();
  const { data: accounts } = trpc.accounts.list.useQuery();
  const createTx = trpc.transactions.create.useMutation({
    onSuccess: () => router.push("/transactions"),
  });

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<LineItem[]>([newLine(), newLine()]);
  const [error, setError] = useState<string | null>(null);

  function updateLine(id: string, updates: Partial<LineItem>) {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  }

  function removeLine(id: string) {
    setLines((prev) => prev.filter((l) => l.id !== id));
  }

  function addLine() {
    setLines((prev) => [...prev, newLine()]);
  }

  function validate(): string | null {
    if (!date) return "Date is required.";
    if (!description.trim()) return "Description is required.";
    if (lines.length < 2) return "At least 2 line items are required.";

    for (const line of lines) {
      if (!line.accountId) return "All lines must have an account selected.";
      if (!line.amount || isNaN(Number(line.amount)) || Number(line.amount) <= 0)
        return "All lines must have a positive amount.";
    }

    let totalDebits = new Decimal(0);
    let totalCredits = new Decimal(0);

    for (const line of lines) {
      const amount = new Decimal(line.amount);
      if (line.type === "debit") {
        totalDebits = totalDebits.plus(amount);
      } else {
        totalCredits = totalCredits.plus(amount);
      }
    }

    if (!totalDebits.equals(totalCredits)) {
      return `Debits (${totalDebits.toFixed(2)}) must equal credits (${totalCredits.toFixed(2)}).`;
    }

    return null;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    createTx.mutate({
      date: new Date(date).toISOString(),
      description: description.trim(),
      lines: lines.map((l) => ({
        accountId: l.accountId,
        amount: l.amount,
        type: l.type,
      })),
    });
  }

  const totalDebits = lines.reduce((sum, l) => {
    if (l.type === "debit" && l.amount && !isNaN(Number(l.amount)))
      return sum.plus(l.amount);
    return sum;
  }, new Decimal(0));

  const totalCredits = lines.reduce((sum, l) => {
    if (l.type === "credit" && l.amount && !isNaN(Number(l.amount)))
      return sum.plus(l.amount);
    return sum;
  }, new Decimal(0));

  const isBalanced = totalDebits.equals(totalCredits) && !totalDebits.isZero();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        New Transaction
      </h1>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Transaction Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="tx-date">Date</Label>
                <Input
                  id="tx-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="tx-desc">Description</Label>
                <Input
                  id="tx-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Office rent payment"
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Line Items</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addLine}
                >
                  <Plus className="mr-1 size-4" />
                  Add Line
                </Button>
              </div>

              {lines.map((line, idx) => (
                <div
                  key={line.id}
                  className="grid grid-cols-[1fr_120px_100px_32px] items-end gap-2"
                >
                  <div className="grid gap-1">
                    {idx === 0 && (
                      <Label className="text-xs text-muted-foreground">
                        Account
                      </Label>
                    )}
                    <Select
                      value={line.accountId}
                      onValueChange={(val) =>
                        updateLine(line.id, { accountId: val as string })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select account" />
                      </SelectTrigger>
                      <SelectContent>
                        {(accounts ?? []).map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.code} - {a.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1">
                    {idx === 0 && (
                      <Label className="text-xs text-muted-foreground">
                        Amount
                      </Label>
                    )}
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.amount}
                      onChange={(e) =>
                        updateLine(line.id, { amount: e.target.value })
                      }
                      placeholder="0.00"
                    />
                  </div>
                  <div className="grid gap-1">
                    {idx === 0 && (
                      <Label className="text-xs text-muted-foreground">
                        Type
                      </Label>
                    )}
                    <Select
                      value={line.type}
                      onValueChange={(val) =>
                        updateLine(line.id, {
                          type: val as "debit" | "credit",
                        })
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="debit">Debit</SelectItem>
                        <SelectItem value="credit">Credit</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeLine(line.id)}
                    disabled={lines.length <= 2}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-4 text-sm">
              <span>
                Debits:{" "}
                <span className="font-mono font-medium">
                  {totalDebits.toFixed(2)}
                </span>
              </span>
              <span>
                Credits:{" "}
                <span className="font-mono font-medium">
                  {totalCredits.toFixed(2)}
                </span>
              </span>
              <span
                className={
                  isBalanced ? "text-green-600" : "text-destructive"
                }
              >
                {isBalanced ? "Balanced" : "Unbalanced"}
              </span>
            </div>

            {error && (
              <p className="text-sm font-medium text-destructive">{error}</p>
            )}
            {createTx.error && (
              <p className="text-sm font-medium text-destructive">
                {createTx.error.message}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/transactions")}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createTx.isPending}
              >
                {createTx.isPending ? "Creating..." : "Create Transaction"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
