import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClinicStore } from "@/store/clinic-store";
import { useState } from "react";
import { toast } from "sonner";
import { createClient } from "@supabase/supabase-js";
import { ChevronLeft, Shield, Users, Calendar, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });
    
    const { data: role } = await supabase.rpc("current_role");
    if (role !== "admin") {
      throw redirect({ to: "/patients" });
    }
  },
  component: AdminDashboard,
});

function AdminDashboard() {
  const queryClient = useQueryClient();
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [roleSelection, setRoleSelection] = useState<"admin" | "dentist" | "assistant">("dentist");
  const [creating, setCreating] = useState(false);

  const [selectedActor, setSelectedActor] = useState("all");
  const [selectedAction, setSelectedAction] = useState("all");

  // Stats Queries
  const { data: totalPatients } = useQuery({
    queryKey: ["totalPatientsCount", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      const { count } = await supabase.from("patients").select("*", { count: "exact", head: true }).eq("clinic_id", activeClinicId!);
      return count || 0;
    }
  });

  const { data: activeDentists } = useQuery({
    queryKey: ["activeDentistsCount", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      const { data } = await supabase.from("clinic_members").select("user_id").eq("clinic_id", activeClinicId!).eq("is_active", true);
      return data?.length || 0;
    }
  });

  const db = supabase as any;

  const { data: weeklyVisits } = useQuery({
    queryKey: ["weeklyVisitsCount", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const { count } = await db.from("visits").select("*", { count: "exact", head: true }).eq("clinic_id", activeClinicId!).gte("opened_at", oneWeekAgo.toISOString());
      return count || 0;
    }
  });

  const { data: monthlyVisits } = useQuery({
    queryKey: ["monthlyVisitsCount", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      const oneMonthAgo = new Date();
      oneMonthAgo.setDate(oneMonthAgo.getDate() - 30);
      const { count } = await db.from("visits").select("*", { count: "exact", head: true }).eq("clinic_id", activeClinicId!).gte("opened_at", oneMonthAgo.toISOString());
      return count || 0;
    }
  });

  const { data: topConditions } = useQuery({
    queryKey: ["topConditionsStats", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      const { data, error } = await supabase.from("condition_stats").select("*").limit(5);
      if (error) throw error;
      return data || [];
    }
  });

  // Clinic members list
  const { data: clinicians } = useQuery({
    queryKey: ["clinicMembers", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clinic_members")
        .select("user_id, role, is_active, dentists!inner(full_name, email, id)")
        .eq("clinic_id", activeClinicId!)
        .order("created_at");
      if (error) throw error;
      return data?.map((m: any) => ({
        id: m.user_id,
        full_name: m.dentists?.full_name || "Unknown",
        email: m.dentists?.email || "",
        role: m.role,
        is_active: m.is_active,
      })) || [];
    }
  });

  // Audit Logs
  const { data: logs } = useQuery({
    queryKey: ["auditLogs", activeClinicId, selectedActor, selectedAction],
    enabled: !!activeClinicId,
    queryFn: async () => {
      let q = db
        .from("audit_logs")
        .select(`
          *,
          dentists (
            full_name
          )
        `)
        .eq("clinic_id", activeClinicId!)
        .order("created_at", { ascending: false });

      if (selectedActor !== "all") {
        q = q.eq("actor_id", selectedActor);
      }
      if (selectedAction !== "all") {
        q = q.eq("action", selectedAction);
      }

      const { data, error } = await q.limit(100);
      if (error) throw error;
      return data;
    }
  });

  // Clinician creation
  const handleCreateClinician = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !fullName) return;

    try {
      setCreating(true);
      const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
      const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || "";

      const tempClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        }
      });

      const { data, error } = await tempClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: roleSelection,
          }
        }
      });

      if (error) throw error;

      // Add to current clinic as member
      if (data?.user && activeClinicId) {
        const { error: memberErr } = await supabase
          .from("clinic_members")
          .insert({ clinic_id: activeClinicId, user_id: data.user.id, role: roleSelection });
        if (memberErr) console.error("Failed to add clinic member:", memberErr);
      }

      toast.success(`Account for ${fullName} created successfully`);
      setEmail("");
      setPassword("");
      setFullName("");
      setRoleSelection("dentist");
      queryClient.invalidateQueries({ queryKey: ["clinicMembers", activeClinicId] });
      queryClient.invalidateQueries({ queryKey: ["activeDentistsCount", activeClinicId] });
    } catch (err: any) {
      toast.error(err.message || "Failed to create clinician account");
    } finally {
      setCreating(false);
    }
  };

  // Toggle active status mutation
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("dentists")
        .update({ is_active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Clinician status updated");
      queryClient.invalidateQueries({ queryKey: ["dentists"] });
      queryClient.invalidateQueries({ queryKey: ["activeDentistsCount"] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update status");
    }
  });

  const ACTIONS_LIST = [
    { id: "all", label: "All Actions" },
    { id: "patient.create", label: "Patient Created" },
    { id: "patient.update", label: "Patient Updated" },
    { id: "patient.archive", label: "Patient Archived" },
    { id: "patient.unarchive", label: "Patient Unarchived" },
    { id: "visit.open", label: "Visit Opened" },
    { id: "visit.close", label: "Visit Closed" },
    { id: "treatment.status_change", label: "Treatment Status Changed" },
    { id: "dentist.deactivate", label: "Clinician Deactivated" },
    { id: "dentist.activate", label: "Clinician Activated" },
  ];

  return (
    <div className="flex h-screen w-full flex-col bg-background text-foreground overflow-y-auto p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link to="/patients" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Workspace
          </Link>
          <div className="mx-2 h-4 w-px bg-border" />
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" /> Admin Panel
          </h1>
        </div>
      </div>

      {/* Grid of Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Patients</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalPatients}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Clinicians</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeDentists}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Visits (Last 7 Days)</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{weeklyVisits}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Visits (Last 30 Days)</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{monthlyVisits}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3 mb-6">
        {/* Top Conditions Card */}
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Top 5 Tooth Conditions</CardTitle>
            <CardDescription>Most frequently charted tooth conditions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {topConditions?.map((c: any) => (
                <div key={c.condition} className="flex items-center justify-between text-sm">
                  <span className="capitalize font-medium">{c.condition?.replace("_", " ")}</span>
                  <span className="text-muted-foreground font-bold">{c.count} teeth</span>
                </div>
              ))}
              {!topConditions?.length && (
                <div className="text-xs text-muted-foreground">No records parsed.</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Create Clinician Form Card */}
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Create Clinician Account</CardTitle>
            <CardDescription>Register a new admin, dentist, or assistant</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateClinician} className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="role">Role</Label>
                <Select value={roleSelection} onValueChange={(v: any) => setRoleSelection(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dentist">Dentist</SelectItem>
                    <SelectItem value="assistant">Assistant</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" className="w-full" disabled={creating}>
                {creating ? "Creating..." : "Create Account"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Clinician Management List Card */}
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Clinician Directory</CardTitle>
            <CardDescription>Manage user active/inactive status</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[380px] overflow-y-auto">
            <div className="space-y-3">
              {clinicians?.map((c) => (
                <div key={c.id} className="flex items-center justify-between border-b pb-2 text-sm">
                  <div>
                    <div className="font-semibold">{c.full_name}</div>
                    <div className="text-xs text-muted-foreground capitalize">{c.role}</div>
                  </div>
                  <Button
                    variant={c.is_active ? "default" : "secondary"}
                    size="sm"
                    className="h-8"
                    disabled={toggleActiveMutation.isPending}
                    onClick={() => toggleActiveMutation.mutate({ id: c.id, is_active: !c.is_active })}
                  >
                    {c.is_active ? "Active" : "Inactive"}
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Audit Logs Section */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Audit Trail</CardTitle>
          <CardDescription>Track clinical actions and entity edits</CardDescription>
          <div className="mt-4 flex flex-wrap gap-4">
            <div className="w-48">
              <Label className="text-xs">Filter by Actor</Label>
              <Select value={selectedActor} onValueChange={setSelectedActor}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All Clinicians" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Clinicians</SelectItem>
                  {clinicians?.map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-48">
              <Label className="text-xs">Filter by Action</Label>
              <Select value={selectedAction} onValueChange={setSelectedAction}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All Actions" />
                </SelectTrigger>
                <SelectContent>
                  {ACTIONS_LIST.map((act) => (
                    <SelectItem key={act.id} value={act.id}>{act.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border max-h-[400px] overflow-y-auto">
            <table className="w-full text-left text-xs text-foreground">
              <thead className="border-b bg-muted/50 text-[10px] uppercase text-muted-foreground sticky top-0 bg-background z-10">
                <tr>
                  <th className="px-4 py-2">Clinician</th>
                  <th className="px-4 py-2">Action</th>
                  <th className="px-4 py-2">Entity Type</th>
                  <th className="px-4 py-2">Metadata</th>
                  <th className="px-4 py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {logs?.map((l: any) => (
                  <tr key={l.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{l.dentists?.full_name || "System"}</td>
                    <td className="px-4 py-2 capitalize font-semibold">{l.action.replace(".", " ")}</td>
                    <td className="px-4 py-2 capitalize text-muted-foreground">{l.entity_type}</td>
                    <td className="px-4 py-2 font-mono text-[10px] max-w-xs truncate" title={JSON.stringify(l.metadata, null, 2)}>
                      {JSON.stringify(l.metadata)}
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{new Date(l.created_at).toLocaleString()}</td>
                  </tr>
                ))}
                {!logs?.length && (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-muted-foreground">No logs matching filter.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
