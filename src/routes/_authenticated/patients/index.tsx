import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useClinicStore } from "@/store/clinic-store";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/patients/")({
  component: PatientList,
});

function PatientList() {
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const activeClinicId = useClinicStore((s) => s.activeClinicId);

  const { data: patients, isLoading } = useQuery({
    queryKey: ["patients", activeClinicId, showArchived],
    enabled: !!activeClinicId,
    queryFn: async () => {
      let q = supabase
        .from("patients")
        .select(`
          *,
          visits (
            opened_at
          )
        `)
        .eq("clinic_id", activeClinicId!);
      if (!showArchived) {
        q = q.eq("is_archived", false);
      }
      const { data, error } = await q.order("full_name");
      if (error) throw error;
      return data;
    },
  });

  const filteredPatients = patients?.filter((p) => {
    if (!search) return true;
    const lower = search.toLowerCase();
    return p.full_name.toLowerCase().includes(lower) || (p.phone && p.phone.toLowerCase().includes(lower));
  });

  const { data: role } = useQuery({
    queryKey: ["userRole"],
    queryFn: async () => {
      const { data } = await supabase.rpc("current_role");
      return data;
    },
  });

  return (
    <div className="flex h-full w-full flex-col bg-background p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">Patients</h1>
        <div className="flex items-center gap-2">
          {role === "admin" && (
            <Button variant="outline" asChild>
              <Link to="/admin">Admin Panel</Link>
            </Button>
          )}
          <Button asChild>
            <Link to="/patients/new">Add patient</Link>
          </Button>
        </div>
      </div>

      <div className="mb-6 flex items-center gap-4">
        <Input
          placeholder="Search by name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-md"
        />
        <div className="flex items-center space-x-2">
          <Switch
            id="show-archived"
            checked={showArchived}
            onCheckedChange={setShowArchived}
          />
          <Label htmlFor="show-archived">Show archived</Label>
        </div>
      </div>

      <div className="rounded-md border bg-card">
        {isLoading ? (
          <div className="p-4 text-center text-muted-foreground">Loading...</div>
        ) : filteredPatients?.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground">No patients found.</div>
        ) : (
          <table className="w-full text-left text-sm text-foreground">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Last Visit</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredPatients?.map((p) => {
                // sort visits to find the latest
                const visits = [...p.visits].sort((a, b) => new Date(b.opened_at).getTime() - new Date(a.opened_at).getTime());
                const lastVisit = visits[0]?.opened_at ? new Date(visits[0].opened_at).toLocaleDateString() : "Never";

                return (
                  <tr key={p.id} className="transition-colors hover:bg-muted/50">
                    <td className="px-4 py-3 font-medium">
                      <Link to="/patients/$patientId" params={{ patientId: p.id }} className="text-primary hover:underline">
                        {p.full_name}
                      </Link>
                      {p.is_archived && (
                        <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[10px] uppercase text-secondary-foreground">
                          Archived
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{p.phone || "-"}</td>
                    <td className="px-4 py-3">{lastVisit}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
