import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClinicStore } from "@/store/clinic-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Users, DollarSign, Activity, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/")({
  component: Dashboard,
});

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Dashboard() {
  const activeClinicId = useClinicStore((s) => s.activeClinicId);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const { data: patientsCount = 0 } = useQuery({
    queryKey: ["dashboard-patients", activeClinicId],
    queryFn: async () => {
      if (!activeClinicId) return 0;
      const { count, error } = await supabase
        .from("patients")
        .select("*", { count: "exact", head: true })
        .eq("clinic_id", activeClinicId)
        .eq("is_archived", false);
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!activeClinicId,
  });

  const { data: visitsCount = 0 } = useQuery({
    queryKey: ["dashboard-visits-today", activeClinicId],
    queryFn: async () => {
      if (!activeClinicId) return 0;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { count, error } = await (supabase as any)
        .from("visits")
        .select("*", { count: "exact", head: true })
        .eq("clinic_id", activeClinicId)
        .gte("opened_at", todayStart.toISOString())
        .lte("opened_at", todayEnd.toISOString());
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!activeClinicId,
  });

  const { data: recentVisits = [] } = useQuery({
    queryKey: ["dashboard-recent-visits", activeClinicId],
    queryFn: async () => {
      if (!activeClinicId) return [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("visits")
        .select("id, opened_at, status, patients!inner(full_name)")
        .eq("clinic_id", activeClinicId)
        .gte("opened_at", todayStart.toISOString())
        .lte("opened_at", todayEnd.toISOString())
        .order("opened_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return (data ?? []) as {
        id: string;
        opened_at: string;
        status: string;
        patients: { full_name: string };
      }[];
    },
    enabled: !!activeClinicId,
  });

  const { data: appointmentsCount = 0 } = useQuery({
    queryKey: ["dashboard-appointments", activeClinicId],
    queryFn: async () => {
      if (!activeClinicId) return 0;
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { count } = await (supabase as any)
          .from("appointments")
          .select("*", { count: "exact", head: true })
          .eq("clinic_id", activeClinicId)
          .gte("start_time", todayStart.toISOString())
          .lte("start_time", todayEnd.toISOString());
        return count ?? 0;
      } catch {
        return 0;
      }
    },
    enabled: !!activeClinicId,
  });

  const { data: todayRevenue = 0 } = useQuery({
    queryKey: ["dashboard-revenue", activeClinicId],
    queryFn: async () => {
      if (!activeClinicId) return 0;
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data } = await (supabase as any)
          .from("payments")
          .select("amount")
          .eq("clinic_id", activeClinicId)
          .gte("payment_date", todayStart.toISOString())
          .lte("payment_date", todayEnd.toISOString());
        return (data ?? []).reduce(
          (sum: number, p: { amount: number }) => sum + Number(p.amount),
          0,
        );
      } catch {
        return 0;
      }
    },
    enabled: !!activeClinicId,
  });

  const { data: pendingPlansCount = 0 } = useQuery({
    queryKey: ["dashboard-pending-plans", activeClinicId],
    queryFn: async () => {
      if (!activeClinicId) return 0;
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { count } = await (supabase as any)
          .from("treatment_plans")
          .select("*", { count: "exact", head: true })
          .eq("clinic_id", activeClinicId)
          .in("status", ["draft", "pending"]);
        return count ?? 0;
      } catch {
        return 0;
      }
    },
    enabled: !!activeClinicId,
  });

  return (
    <div className="flex-1 overflow-auto space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Clinic overview for today</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Appointments</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{appointmentsCount}</div>
            <p className="text-xs text-muted-foreground">today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">EGP {todayRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Patients</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{patientsCount}</div>
            <p className="text-xs text-muted-foreground">total active</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingPlansCount}</div>
            <p className="text-xs text-muted-foreground">treatment plans</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button className="w-full justify-between" variant="outline" asChild>
              <a href="/schedule">
                View Schedule
                <ArrowRight className="h-4 w-4" />
              </a>
            </Button>
            <Button className="w-full justify-between" variant="outline" asChild>
              <a href="/patients">
                Patient List
                <ArrowRight className="h-4 w-4" />
              </a>
            </Button>
            <Button className="w-full justify-between" variant="outline" asChild>
              <a href="/finance">
                Finance Overview
                <ArrowRight className="h-4 w-4" />
              </a>
            </Button>
          </CardContent>
        </Card>
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Today's Activity</CardTitle>
            <CardDescription>
              {visitsCount > 0
                ? `${visitsCount} visit${visitsCount !== 1 ? "s" : ""} today`
                : "No activity recorded yet"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentVisits.length > 0 ? (
              <div className="space-y-3">
                {recentVisits.map((visit) => (
                  <div
                    key={visit.id}
                    className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {visit.patients?.full_name ?? "Unknown"}
                      </p>
                      <p className="text-xs text-muted-foreground">{formatTime(visit.opened_at)}</p>
                    </div>
                    <span className="text-xs font-medium capitalize text-muted-foreground">
                      {visit.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Appointments, payments, and new patients will appear here once scheduling and
                finance modules are configured.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
