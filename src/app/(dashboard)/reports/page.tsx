"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";

const fmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function getDefaultRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    start: start.toISOString().slice(0, 10),
    end: now.toISOString().slice(0, 10),
  };
}

function DateRangeInputs({
  startDate,
  endDate,
  onStartChange,
  onEndChange,
}: {
  startDate: string;
  endDate: string;
  onStartChange: (v: string) => void;
  onEndChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="grid gap-1">
        <Label className="text-xs text-muted-foreground">Start Date</Label>
        <Input
          type="date"
          value={startDate}
          onChange={(e) => onStartChange(e.target.value)}
        />
      </div>
      <div className="grid gap-1">
        <Label className="text-xs text-muted-foreground">End Date</Label>
        <Input
          type="date"
          value={endDate}
          onChange={(e) => onEndChange(e.target.value)}
        />
      </div>
    </div>
  );
}

function ProfitAndLoss({
  startDate,
  endDate,
}: {
  startDate: string;
  endDate: string;
}) {
  const { data, isLoading } = trpc.reports.profitAndLoss.useQuery(
    {
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
    },
    { enabled: !!startDate && !!endDate }
  );

  if (isLoading) return <p className="text-muted-foreground">Loading...</p>;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <h3 className="font-medium">Revenue</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Account</TableHead>
            <TableHead className="text-right">Balance</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.revenue.map((r) => (
            <TableRow key={r.accountId}>
              <TableCell className="font-mono text-sm">
                {r.accountCode}
              </TableCell>
              <TableCell>{r.accountName}</TableCell>
              <TableCell className="text-right font-mono">
                {fmt.format(Number(r.balance))}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2} className="font-medium">
              Total Revenue
            </TableCell>
            <TableCell className="text-right font-mono font-medium">
              {fmt.format(Number(data.totalRevenue))}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>

      <h3 className="font-medium">Expenses</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Account</TableHead>
            <TableHead className="text-right">Balance</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.expenses.map((e) => (
            <TableRow key={e.accountId}>
              <TableCell className="font-mono text-sm">
                {e.accountCode}
              </TableCell>
              <TableCell>{e.accountName}</TableCell>
              <TableCell className="text-right font-mono">
                {fmt.format(Number(e.balance))}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2} className="font-medium">
              Total Expenses
            </TableCell>
            <TableCell className="text-right font-mono font-medium">
              {fmt.format(Number(data.totalExpenses))}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>

      <Separator />

      <div className="flex justify-between text-lg font-semibold">
        <span>Net Income</span>
        <span className="font-mono">
          {fmt.format(Number(data.netIncome))}
        </span>
      </div>
    </div>
  );
}

function BalanceSheet({ asOfDate }: { asOfDate: string }) {
  const { data, isLoading } = trpc.reports.balanceSheet.useQuery(
    { asOfDate: new Date(asOfDate).toISOString() },
    { enabled: !!asOfDate }
  );

  if (isLoading) return <p className="text-muted-foreground">Loading...</p>;
  if (!data) return null;

  function AccountSection({
    title,
    items,
    total,
  }: {
    title: string;
    items: { accountId: string; accountCode: string; accountName: string; balance: string }[];
    total: string;
  }) {
    return (
      <>
        <h3 className="font-medium">{title}</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Account</TableHead>
              <TableHead className="text-right">Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.accountId}>
                <TableCell className="font-mono text-sm">
                  {item.accountCode}
                </TableCell>
                <TableCell>{item.accountName}</TableCell>
                <TableCell className="text-right font-mono">
                  {fmt.format(Number(item.balance))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2} className="font-medium">
                Total {title}
              </TableCell>
              <TableCell className="text-right font-mono font-medium">
                {fmt.format(Number(total))}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </>
    );
  }

  return (
    <div className="space-y-4">
      <AccountSection
        title="Assets"
        items={data.assets}
        total={data.totalAssets}
      />
      <AccountSection
        title="Liabilities"
        items={data.liabilities}
        total={data.totalLiabilities}
      />
      <AccountSection
        title="Equity"
        items={data.equity}
        total={data.totalEquity}
      />
      <Separator />
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">
          Retained Earnings (Net Income)
        </span>
        <span className="font-mono">
          {fmt.format(Number(data.netIncome))}
        </span>
      </div>
    </div>
  );
}

function ExpenseBreakdown({
  startDate,
  endDate,
}: {
  startDate: string;
  endDate: string;
}) {
  const { data, isLoading } = trpc.reports.expenseBreakdown.useQuery(
    {
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
    },
    { enabled: !!startDate && !!endDate }
  );

  if (isLoading) return <p className="text-muted-foreground">Loading...</p>;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Account</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead className="text-right">%</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.expenses.map((e) => (
            <TableRow key={e.accountId}>
              <TableCell className="font-mono text-sm">
                {e.accountCode}
              </TableCell>
              <TableCell>{e.accountName}</TableCell>
              <TableCell className="text-right font-mono">
                {fmt.format(Number(e.balance))}
              </TableCell>
              <TableCell className="text-right font-mono">
                {e.percentage}%
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2} className="font-medium">
              Total
            </TableCell>
            <TableCell className="text-right font-mono font-medium">
              {fmt.format(Number(data.total))}
            </TableCell>
            <TableCell className="text-right font-mono font-medium">
              100%
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}

export default function ReportsPage() {
  const defaults = getDefaultRange();
  const [startDate, setStartDate] = useState(defaults.start);
  const [endDate, setEndDate] = useState(defaults.end);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>

      <Tabs defaultValue="pnl">
        <TabsList>
          <TabsTrigger value="pnl">P&amp;L</TabsTrigger>
          <TabsTrigger value="balance-sheet">Balance Sheet</TabsTrigger>
          <TabsTrigger value="expense-breakdown">
            Expense Breakdown
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pnl">
          <Card>
            <CardHeader>
              <CardTitle>Profit &amp; Loss</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <DateRangeInputs
                startDate={startDate}
                endDate={endDate}
                onStartChange={setStartDate}
                onEndChange={setEndDate}
              />
              <ProfitAndLoss startDate={startDate} endDate={endDate} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="balance-sheet">
          <Card>
            <CardHeader>
              <CardTitle>Balance Sheet</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-1">
                <Label className="text-xs text-muted-foreground">
                  As of Date
                </Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-auto"
                />
              </div>
              <BalanceSheet asOfDate={endDate} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expense-breakdown">
          <Card>
            <CardHeader>
              <CardTitle>Expense Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <DateRangeInputs
                startDate={startDate}
                endDate={endDate}
                onStartChange={setStartDate}
                onEndChange={setEndDate}
              />
              <ExpenseBreakdown startDate={startDate} endDate={endDate} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
