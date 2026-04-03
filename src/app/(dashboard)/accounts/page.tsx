"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";

const ACCOUNT_TYPES = [
  "asset",
  "liability",
  "equity",
  "revenue",
  "expense",
] as const;

const TYPE_LABELS: Record<string, string> = {
  asset: "Asset",
  liability: "Liability",
  equity: "Equity",
  revenue: "Revenue",
  expense: "Expense",
};

const TYPE_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  asset: "default",
  liability: "destructive",
  equity: "secondary",
  revenue: "default",
  expense: "outline",
};

export default function AccountsPage() {
  const utils = trpc.useUtils();
  const { data: accounts, isLoading } = trpc.accounts.list.useQuery();
  const seedDefaults = trpc.accounts.seedDefaults.useMutation({
    onSuccess: () => utils.accounts.list.invalidate(),
  });
  const createAccount = trpc.accounts.create.useMutation({
    onSuccess: () => {
      utils.accounts.list.invalidate();
      setDialogOpen(false);
      resetForm();
    },
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [type, setType] = useState<(typeof ACCOUNT_TYPES)[number]>("asset");

  function resetForm() {
    setName("");
    setCode("");
    setType("asset");
  }

  function handleCreate() {
    if (!name.trim() || !code.trim()) return;
    createAccount.mutate({ name: name.trim(), code: code.trim(), type });
  }

  if (isLoading) {
    return <div className="text-muted-foreground">Loading...</div>;
  }

  const grouped = ACCOUNT_TYPES.map((t) => ({
    type: t,
    label: TYPE_LABELS[t],
    accounts: (accounts ?? []).filter((a) => a.type === t),
  })).filter((g) => g.accounts.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">
          Chart of Accounts
        </h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => seedDefaults.mutate()}
            disabled={seedDefaults.isPending}
          >
            {seedDefaults.isPending ? "Seeding..." : "Seed Defaults"}
          </Button>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">Add Account</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Account</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="grid gap-2">
                  <Label htmlFor="account-name">Name</Label>
                  <Input
                    id="account-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Cash"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="account-code">Code</Label>
                  <Input
                    id="account-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. 1000"
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Type</Label>
                  <Select value={type} onValueChange={(val) => setType(val as typeof type)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ACCOUNT_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button
                  onClick={handleCreate}
                  disabled={createAccount.isPending || !name.trim() || !code.trim()}
                >
                  {createAccount.isPending ? "Creating..." : "Create"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {(!accounts || accounts.length === 0) && (
        <p className="text-sm text-muted-foreground">
          No accounts yet. Click &quot;Seed Defaults&quot; to get started.
        </p>
      )}

      {grouped.map((group) => (
        <div key={group.type} className="space-y-2">
          <h2 className="text-lg font-medium">{group.label}</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {group.accounts.map((account) => (
                <TableRow key={account.id}>
                  <TableCell className="font-mono text-sm">
                    {account.code}
                  </TableCell>
                  <TableCell>{account.name}</TableCell>
                  <TableCell>
                    <Badge variant={TYPE_VARIANTS[account.type] ?? "default"}>
                      {TYPE_LABELS[account.type]}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  );
}
