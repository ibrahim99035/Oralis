import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClinicStore } from "@/store/clinic-store";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DollarSign, FileText, CreditCard, TrendingUp, Plus, Download } from "lucide-react";

export const Route = createFileRoute("/_authenticated/finance/")({
  component: FinancePage,
});

const statusVariant: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  draft: "secondary",
  issued: "default",
  paid: "outline",
  partially_paid: "outline",
  overdue: "destructive",
};

const statusClass: Record<string, string> = {
  paid: "bg-green-100 text-green-800 border-green-200 hover:bg-green-100",
  partially_paid:
    "bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100",
};

const paymentMethods = [
  {
    name: "Cash",
    description: "Cash payments accepted at the clinic counter.",
  },
  {
    name: "InstaPay",
    description:
      "Egypt's instant payment network — receive transfers via mobile number.",
  },
  {
    name: "Fawry",
    description:
      "Egypt's bill payment network — patients can pay at any Fawry outlet.",
  },
  {
    name: "Paymob",
    description:
      "Egyptian payment gateway — accept card payments online or in-clinic via terminal.",
  },
  {
    name: "Card",
    description: "Credit/debit card payments processed via POS terminal.",
  },
  {
    name: "Bank Transfer",
    description:
      "Direct bank transfers — manually reconciled against invoices.",
  },
];

function FinancePage() {
  const activeClinicId = useClinicStore((s) => s.activeClinicId);

  const todayRevenue = useQuery({
    queryKey: ["finance", "today-revenue", activeClinicId],
    queryFn: async () => {
      try {
        const { data } = await supabase
          .from("payments")
          .select("amount")
          .eq("clinic_id", activeClinicId)
          .gte("created_at", new Date().toISOString().slice(0, 10));
        return (data ?? []).reduce((sum, r: any) => sum + Number(r.amount), 0);
      } catch {
        return 0;
      }
    },
    enabled: !!activeClinicId,
  });

  const outstanding = useQuery({
    queryKey: ["finance", "outstanding", activeClinicId],
    queryFn: async () => {
      try {
        const { data } = await supabase
          .from("invoices")
          .select("balance_due")
          .eq("clinic_id", activeClinicId)
          .in("status", ["issued", "partially_paid"]);
        return (data ?? []).reduce(
          (sum, r: any) => sum + Number(r.balance_due),
          0,
        );
      } catch {
        return 0;
      }
    },
    enabled: !!activeClinicId,
  });

  const paidThisMonth = useQuery({
    queryKey: ["finance", "paid-this-month", activeClinicId],
    queryFn: async () => {
      try {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1)
          .toISOString()
          .slice(0, 10);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
          .toISOString()
          .slice(0, 10);
        const { data } = await supabase
          .from("payments")
          .select("amount")
          .eq("clinic_id", activeClinicId)
          .gte("created_at", start)
          .lte("created_at", end);
        return (data ?? []).reduce((sum, r: any) => sum + Number(r.amount), 0);
      } catch {
        return 0;
      }
    },
    enabled: !!activeClinicId,
  });

  const recentInvoices = useQuery({
    queryKey: ["finance", "recent-invoices", activeClinicId],
    queryFn: async () => {
      try {
        const { data } = await supabase
          .from("invoices")
          .select("*, patients(full_name)")
          .eq("clinic_id", activeClinicId)
          .order("created_at", { ascending: false })
          .limit(10);
        return data ?? [];
      } catch {
        return null;
      }
    },
    enabled: !!activeClinicId,
  });

  const formatEgp = (n: number) =>
    "EGP " + n.toLocaleString("en-US", { minimumFractionDigits: 2 });

  return (
    <div className="flex-1 overflow-auto space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Finance</h1>
          <p className="text-sm text-muted-foreground">
            Invoices, payments, and revenue reports
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4" />
          New Invoice
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Today's Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {todayRevenue.isLoading
                ? "—"
                : formatEgp(todayRevenue.data ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground">from payments today</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {outstanding.isLoading ? "—" : formatEgp(outstanding.data ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              on issued invoices
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Paid This Month</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {paidThisMonth.isLoading
                ? "—"
                : formatEgp(paidThisMonth.data ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              collected this month
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Invoices</CardTitle>
          <CardDescription>
            Last 10 invoices — status overview
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentInvoices.data === null ? (
            <p className="text-sm text-muted-foreground">
              Invoice table is being set up. It will be available once database
              migration #8 is applied.
            </p>
          ) : recentInvoices.data && recentInvoices.data.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentInvoices.data.map((inv: any) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">
                      {inv.invoice_number ?? inv.id.slice(0, 8)}
                    </TableCell>
                    <TableCell>
                      {inv.patients?.full_name ?? "—"}
                    </TableCell>
                    <TableCell>
                      {new Date(inv.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={statusVariant[inv.status] ?? "default"}
                        className={statusClass[inv.status] ?? ""}
                      >
                        {inv.status.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatEgp(Number(inv.total) || 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatEgp(Number(inv.balance_due) || 0)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">
              No invoices yet. Create your first invoice to get started.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Payment Methods
          </CardTitle>
          <CardDescription>
            Supported payment methods in Egypt
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paymentMethods.map((method) => (
              <div
                key={method.name}
                className="rounded-lg border p-4"
              >
                <h4 className="font-medium">{method.name}</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  {method.description}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
