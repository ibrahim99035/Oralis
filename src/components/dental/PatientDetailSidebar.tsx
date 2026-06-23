import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

export function PatientDetailSidebar({ patientId }: { patientId: string }) {
  const queryClient = useQueryClient();
  const [complaint, setComplaint] = useState("");

  const { data: patient } = useQuery({
    queryKey: ["patient", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("patients").select("*").eq("id", patientId).single();
      if (error) throw error;
      return data;
    },
  });

  const { data: visits } = useQuery({
    queryKey: ["visits", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("visits")
        .select(`
          *,
          tooth_notes(*),
          treatments(*),
          tooth_condition_history(*, teeth(fdi_number))
        `)
        .eq("patient_id", patientId)
        .order("opened_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const openVisit = visits?.find((v) => v.status === "open");

  const createVisitMutation = useMutation({
    mutationFn: async (chief_complaint: string) => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Not authenticated");
      const { data: dentist } = await supabase.from("dentists").select("id").eq("id", user.user.id).single();

      const { data, error } = await supabase
        .from("visits")
        .insert({
          patient_id: patientId,
          dentist_id: dentist?.id || user.user.id,
          chief_complaint,
          status: "open",
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      setComplaint("");
      queryClient.invalidateQueries({ queryKey: ["visits", patientId] });
      queryClient.invalidateQueries({ queryKey: ["openVisit", patientId] });
    },
  });

  const closeVisitMutation = useMutation({
    mutationFn: async (visitId: string) => {
      const { error } = await supabase
        .from("visits")
        .update({
          status: "closed",
          closed_at: new Date().toISOString(),
        })
        .eq("id", visitId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["visits", patientId] });
      queryClient.invalidateQueries({ queryKey: ["openVisit", patientId] });
    },
  });

  if (!patient) return <div className="w-80 bg-sidebar p-4 border-r border-border">Loading...</div>;

  return (
    <aside className="flex h-full w-80 flex-col border-r border-border bg-sidebar overflow-y-auto">
      <div className="border-b border-border p-4">
        <Link to="/patients" className="mb-4 inline-flex items-center text-xs text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="mr-1 h-3 w-3" />
          Back to list
        </Link>
        <h2 className="text-xl font-semibold tracking-tight">{patient.full_name}</h2>
        <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
          {patient.dob && <div>DOB: {new Date(patient.dob).toLocaleDateString()}</div>}
          {patient.phone && <div>Phone: {patient.phone}</div>}
          {patient.medical_alerts && (
            <div className="text-destructive font-medium mt-1">Alert: {patient.medical_alerts}</div>
          )}
        </div>
      </div>

      <div className="p-4 border-b border-border flex flex-col gap-3">
        <h3 className="text-sm font-medium">Current Visit</h3>
        {!openVisit ? (
          <div className="space-y-3 rounded-md bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">No open visit.</p>
            <Textarea
              placeholder="Chief complaint..."
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              className="h-16 text-xs"
            />
            <Button
              size="sm"
              className="w-full"
              disabled={createVisitMutation.isPending}
              onClick={() => createVisitMutation.mutate(complaint)}
            >
              Open Visit
            </Button>
          </div>
        ) : (
          <div className="space-y-3 rounded-md border border-primary/20 bg-primary/5 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">Open</span>
              <span className="text-[10px] text-muted-foreground">
                {new Date(openVisit.opened_at).toLocaleDateString()}
              </span>
            </div>
            {openVisit.chief_complaint && (
              <div className="text-sm">
                <strong>CC:</strong> {openVisit.chief_complaint}
              </div>
            )}
            <Button
              size="sm"
              variant="outline"
              className="w-full"
              disabled={closeVisitMutation.isPending}
              onClick={() => closeVisitMutation.mutate(openVisit.id)}
            >
              Close Visit
            </Button>
          </div>
        )}
      </div>

      <div className="flex-1 p-4 overflow-y-auto">
        <h3 className="text-sm font-medium mb-3">Visit History</h3>
        {visits?.filter(v => v.status === "closed").length === 0 && (
          <div className="text-xs text-muted-foreground">No previous visits.</div>
        )}
        <div className="space-y-4">
          {visits
            ?.filter((v) => v.status === "closed")
            .map((visit) => (
              <div key={visit.id} className="rounded-md border border-border p-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{new Date(visit.opened_at).toLocaleDateString()}</span>
                </div>
                {visit.chief_complaint && (
                  <p className="text-xs text-muted-foreground">
                    CC: {visit.chief_complaint}
                  </p>
                )}
                {visit.tooth_notes && visit.tooth_notes.length > 0 && (
                  <div className="text-[10px] text-muted-foreground">
                    {visit.tooth_notes.length} notes added
                  </div>
                )}
                {visit.treatments && visit.treatments.length > 0 && (
                  <div className="text-[10px] text-muted-foreground">
                    {visit.treatments.length} treatments logged
                  </div>
                )}
                {visit.tooth_condition_history && visit.tooth_condition_history.length > 0 && (
                  <div className="text-[10px] text-muted-foreground mt-1">
                    Condition changes: {Array.from(new Set(visit.tooth_condition_history.map((h: any) => h.teeth?.fdi_number))).join(", ")}
                  </div>
                )}
              </div>
            ))}
        </div>
      </div>
    </aside>
  );
}
