import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClinicStore } from "@/store/clinic-store";
import { useState } from "react";
import { Calendar, Clock, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/schedule/")({
  component: SchedulePage,
});

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "scheduled":
      return "secondary";
    case "confirmed":
      return "default";
    case "in_progress":
      return "default";
    case "completed":
      return "secondary";
    case "cancelled":
      return "destructive";
    case "no_show":
      return "destructive";
    default:
      return "outline";
  }
}

function getWeekDates(refDate: Date): Date[] {
  const day = refDate.getDay();
  const diff = refDate.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(refDate);
  monday.setDate(diff);
  monday.setHours(0, 0, 0, 0);
  const dates: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push(d);
  }
  return dates;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear()
  );
}

function isToday(date: Date): boolean {
  return isSameDay(date, new Date());
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function SchedulePage() {
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const [weekOffset, setWeekOffset] = useState(0);

  const refDate = new Date();
  refDate.setDate(refDate.getDate() + weekOffset * 7);
  const weekDates = getWeekDates(refDate);

  const { data: appointments, isLoading } = useQuery({
    queryKey: ["appointments", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("appointments")
          .select("*, patients(full_name)")
          .eq("clinic_id", activeClinicId!)
          .order("scheduled_at");
        if (error) throw error;
        return data || [];
      } catch (err: any) {
        if (err?.code === "42P01" || err?.message?.includes("does not exist")) {
          return null;
        }
        throw err;
      }
    },
  });

  const tableExists = appointments !== null;
  const appointmentList: any[] = Array.isArray(appointments) ? appointments : [];

  const todayAppointments = appointmentList.filter((a: any) =>
    isSameDay(new Date(a.scheduled_at), new Date()),
  );

  const placeholderBlock = (
    <CardContent className="p-6">
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <Calendar className="h-12 w-12 text-muted-foreground/40" />
        <div>
          <p className="text-sm font-medium text-foreground">
            Appointments module is being built
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Once the appointments table exists in the database (migration #8),
            this view will display all scheduled appointments.
          </p>
        </div>
      </div>
    </CardContent>
  );

  return (
    <div className="flex-1 overflow-auto space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Schedule</h1>
          <p className="text-sm text-muted-foreground">
            Appointments and calendar management
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          New Appointment
        </Button>
      </div>

      {/* Week View */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4" />
              Week View
            </CardTitle>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setWeekOffset((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setWeekOffset(0)}
              >
                Today
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setWeekOffset((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        {!tableExists ? (
          placeholderBlock
        ) : (
          <CardContent>
            <div className="overflow-x-auto">
              <div className="grid grid-cols-7 gap-px rounded-lg border bg-muted">
                {weekDates.map((date, i) => (
                  <div
                    key={i}
                    className={`bg-card p-3 ${isToday(date) ? "ring-2 ring-primary ring-inset" : ""}`}
                  >
                    <div className="mb-1 text-center">
                      <div className="text-xs font-medium text-muted-foreground">
                        {DAY_NAMES[i]}
                      </div>
                      <div
                        className={`text-lg font-bold ${isToday(date) ? "text-primary" : ""}`}
                      >
                        {date.getDate()}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(date)}
                      </div>
                    </div>
                    <div className="mt-2 space-y-1">
                      {appointmentList
                        .filter((a: any) =>
                          isSameDay(new Date(a.scheduled_at), date),
                        )
                        .map((a: any) => (
                          <div
                            key={a.id}
                            className="rounded bg-primary/10 px-2 py-1 text-xs"
                          >
                            <div className="flex items-center gap-1 font-medium text-primary">
                              <Clock className="h-3 w-3" />
                              {new Date(a.scheduled_at).toLocaleTimeString(
                                "en-US",
                                { hour: "numeric", minute: "2-digit" },
                              )}
                            </div>
                            <div className="truncate text-foreground">
                              {a.patients?.full_name || "Unknown"}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Today's Appointments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4" />
            Today&apos;s Appointments
          </CardTitle>
          <CardDescription>
            {isLoading
              ? "Loading..."
              : `${todayAppointments.length} appointment${todayAppointments.length !== 1 ? "s" : ""} today`}
          </CardDescription>
        </CardHeader>
        {!tableExists ? (
          placeholderBlock
        ) : (
          <CardContent>
            <div className="space-y-3">
              {todayAppointments.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No appointments scheduled for today.
                </p>
              ) : (
                todayAppointments.map((a: any) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border p-4"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex flex-col items-center">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">
                          {new Date(a.scheduled_at).toLocaleTimeString("en-US", {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium">
                          {a.patients?.full_name || "Unknown Patient"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {a.type || "General"}
                        </p>
                      </div>
                    </div>
                    <Badge variant={statusVariant(a.status)}>
                      {a.status?.replace("_", " ")}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
