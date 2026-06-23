import { useDentalStore, activeCase } from "@/store/dental-store";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TOOTH_CONDITION_LABEL } from "@/lib/dental/conditions";
import type { ToothCondition } from "@/types/dental";
import { archOf, toothType } from "@/lib/dental/fdi";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";

const CONDITIONS: ToothCondition[] = [
  "healthy",
  "caries_early",
  "caries_moderate",
  "caries_advanced",
  "filling",
  "crown",
  "implant",
  "wear",
  "calculus",
  "fracture",
  "missing",
];

const SURFACES = ["mesial", "distal", "occlusal", "buccal", "lingual"] as const;

export function RightPanel() {
  const queryClient = useQueryClient();
  const c = useDentalStore(activeCase);
  const patientId = c?.id;
  const fdi = useDentalStore((s) => s.selectedFdi);
  const updateToothStore = useDentalStore((s) => s.updateTooth);

  const tooth = c && fdi ? c.teeth.find((t) => t.fdi === fdi) : null;
  
  const [newNote, setNewNote] = useState("");
  const [newTreatment, setNewTreatment] = useState("");

  const { data: role } = useQuery({
    queryKey: ["userRole"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("current_role");
      if (error) throw error;
      return data;
    },
  });

  const { data: openVisit } = useQuery({
    queryKey: ["openVisit", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data } = await supabase
        .from("visits")
        .select("id")
        .eq("patient_id", patientId!)
        .eq("status", "open")
        .maybeSingle();
      return data;
    },
  });

  const { data: existingToothId } = useQuery({
    queryKey: ["toothId", patientId, fdi],
    enabled: !!patientId && !!fdi,
    queryFn: async () => {
      const { data } = await supabase
        .from("teeth")
        .select("id")
        .eq("patient_id", patientId!)
        .eq("fdi_number", parseInt(fdi!, 10))
        .single();
      return data?.id;
    },
  });

  const { data: notes } = useQuery({
    queryKey: ["toothNotes", existingToothId],
    enabled: !!existingToothId,
    queryFn: async () => {
      const { data } = await supabase
        .from("tooth_notes")
        .select("*, dentists(full_name)")
        .eq("tooth_id", existingToothId!)
        .order("created_at", { ascending: true });
      return data;
    },
  });

  const { data: treatments } = useQuery({
    queryKey: ["treatments", existingToothId],
    enabled: !!existingToothId,
    queryFn: async () => {
      const { data } = await supabase
        .from("treatments")
        .select("*")
        .eq("tooth_id", existingToothId!)
        .order("created_at", { ascending: true });
      return data;
    },
  });

  const updateToothMutation = useMutation({
    mutationFn: async (patch: Partial<any>) => {
      if (!existingToothId) return;

      if (
        patch.condition !== undefined ||
        patch.severity !== undefined ||
        patch.shade !== undefined ||
        patch.surfaces_affected !== undefined ||
        patch.mobility_grade !== undefined
      ) {
        await supabase
          .from("teeth")
          .update({
            condition: patch.condition ?? tooth?.condition,
            severity: patch.severity ?? tooth?.severity ?? 0,
            shade: patch.shade ?? tooth?.shade ?? null,
            surfaces_affected: patch.surfaces_affected ?? tooth?.surfaces_affected ?? [],
            mobility_grade: patch.mobility_grade ?? tooth?.mobility_grade ?? 0,
          })
          .eq("id", existingToothId!);

        if (openVisit) {
          const { data: user } = await supabase.auth.getUser();
          await supabase.from("tooth_condition_history").insert({
            tooth_id: existingToothId!,
            visit_id: openVisit.id,
            changed_by: user.user?.id!,
            condition: patch.condition ?? tooth?.condition,
            severity: patch.severity ?? tooth?.severity ?? 0,
            shade: patch.shade ?? tooth?.shade ?? null,
            surfaces_affected: patch.surfaces_affected ?? tooth?.surfaces_affected ?? [],
            mobility_grade: patch.mobility_grade ?? tooth?.mobility_grade ?? 0,
          });
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patientData", patientId] });
      queryClient.invalidateQueries({ queryKey: ["visits", patientId] });
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!existingToothId || !openVisit) return;
      const { data: user } = await supabase.auth.getUser();
      await supabase.from("tooth_notes").insert({
        tooth_id: existingToothId!,
        visit_id: openVisit.id,
        author_id: user.user?.id!,
        content,
      });
    },
    onSuccess: () => {
      setNewNote("");
      queryClient.invalidateQueries({ queryKey: ["toothNotes", existingToothId] });
      queryClient.invalidateQueries({ queryKey: ["visits", patientId] });
    },
  });

  const addTreatmentMutation = useMutation({
    mutationFn: async (type: string) => {
      if (!existingToothId || !openVisit) return;
      await supabase.from("treatments").insert({
        tooth_id: existingToothId!,
        visit_id: openVisit.id,
        type,
        status: "planned",
      });
    },
    onSuccess: () => {
      setNewTreatment("");
      queryClient.invalidateQueries({ queryKey: ["treatments", existingToothId] });
      queryClient.invalidateQueries({ queryKey: ["visits", patientId] });
    },
  });

  const updateTreatmentStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await supabase.from("treatments").update({ status }).eq("id", id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["treatments", existingToothId] });
    },
  });

  const handleUpdate = (patch: Partial<any>) => {
    updateToothStore(fdi!, patch);
    updateToothMutation.mutate(patch);
  };

  const isLocked = !openVisit;
  const isAssistant = role === "assistant";
  const canEditCondition = !isLocked && !isAssistant;
  const canEditTreatments = !isLocked && !isAssistant;

  return (
    <aside className="flex h-full w-80 flex-col border-l border-border bg-sidebar">
      <div className="border-b border-border px-4 py-3">
        <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Selected tooth
        </div>
        <div className="mt-0.5 flex items-baseline gap-2">
          <div className="text-2xl font-semibold tracking-tight">{fdi ?? "—"}</div>
          {fdi && (
            <div className="text-xs text-muted-foreground">
              {archOf(fdi)} · {toothType(fdi)}
            </div>
          )}
        </div>
      </div>

      {!tooth ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-muted-foreground">
          Click a tooth in the 3D model or chart to inspect it.
        </div>
      ) : (
        <div className="flex-1 space-y-6 overflow-auto p-4">
          {/* Condition Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">
              Condition & Status
            </h3>
            <Field label="Condition">
              <Select
                disabled={!canEditCondition}
                value={tooth.condition}
                onValueChange={(v) => handleUpdate({ condition: v as ToothCondition })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONDITIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {TOOTH_CONDITION_LABEL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field label="Surfaces Affected">
              <div className="flex flex-wrap gap-2 pt-1">
                {SURFACES.map((surface) => {
                  const currentSurfaces = tooth.surfaces_affected || [];
                  const isChecked = currentSurfaces.includes(surface);
                  return (
                    <label key={surface} className="flex items-center gap-1.5 text-xs">
                      <Checkbox
                        disabled={!canEditCondition}
                        checked={isChecked}
                        onCheckedChange={(checked) => {
                          const newSurfaces = checked
                            ? [...currentSurfaces, surface]
                            : currentSurfaces.filter((s) => s !== surface);
                          handleUpdate({ surfaces_affected: newSurfaces });
                        }}
                      />
                      <span className="capitalize">{surface.charAt(0)}</span>
                    </label>
                  );
                })}
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Severity (0–3)">
                <Input
                  disabled={!canEditCondition}
                  type="number"
                  min={0}
                  max={3}
                  value={tooth.severity ?? 0}
                  onChange={(e) =>
                    handleUpdate({
                      severity: Math.max(0, Math.min(3, parseInt(e.target.value || "0", 10))) as 0 | 1 | 2 | 3,
                    })
                  }
                  className="h-9"
                />
              </Field>

              <Field label="Mobility (0–3)">
                <Input
                  disabled={!canEditCondition}
                  type="number"
                  min={0}
                  max={3}
                  value={tooth.mobility_grade ?? 0}
                  onChange={(e) =>
                    handleUpdate({
                      mobility_grade: Math.max(0, Math.min(3, parseInt(e.target.value || "0", 10))),
                    })
                  }
                  className="h-9"
                />
              </Field>
            </div>

            <Field label="Shade">
              <Input
                disabled={!canEditCondition}
                placeholder="A1, A2, B1…"
                value={tooth.shade ?? ""}
                onChange={(e) => handleUpdate({ shade: e.target.value })}
                className="h-9"
              />
            </Field>
          </div>

          {/* Treatments Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">
              Treatments
            </h3>
            
            {treatments && treatments.length > 0 && (
              <div className="space-y-2">
                {treatments.map(t => (
                  <div key={t.id} className="rounded border border-border p-2 text-xs">
                    <div className="flex items-center justify-between font-medium">
                      <span>{t.type}</span>
                      <Select
                        disabled={!canEditTreatments}
                        value={t.status}
                        onValueChange={(v) => updateTreatmentStatusMutation.mutate({ id: t.id, status: v })}
                      >
                        <SelectTrigger className="h-6 w-24 text-[10px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="planned">Planned</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!isLocked && canEditTreatments && (
              <div className="flex gap-2">
                <Input
                  placeholder="New treatment..."
                  className="h-8 text-xs"
                  value={newTreatment}
                  onChange={(e) => setNewTreatment(e.target.value)}
                />
                <Button 
                  size="sm" 
                  className="h-8 px-3" 
                  disabled={!newTreatment.trim() || addTreatmentMutation.isPending}
                  onClick={() => addTreatmentMutation.mutate(newTreatment)}
                >
                  Add
                </Button>
              </div>
            )}
          </div>

          {/* Notes Section */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-1">
              Clinical Notes
            </h3>
            
            <div className="space-y-3">
              {notes?.map((n) => (
                <div key={n.id} className="rounded-md bg-muted/50 p-2 text-xs">
                  <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="font-medium text-foreground">{n.dentists?.full_name || "Unknown"}</span>
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                  </div>
                  <div className="whitespace-pre-wrap">{n.content}</div>
                </div>
              ))}

              {!notes?.length && <div className="text-xs text-muted-foreground">No notes recorded yet.</div>}
            </div>

            {!isLocked && (
              <div className="space-y-2 pt-2">
                <Textarea
                  placeholder="Add a new note..."
                  className="min-h-[80px] text-xs"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                />
                <Button 
                  className="w-full h-8 text-xs" 
                  disabled={!newNote.trim() || addNoteMutation.isPending}
                  onClick={() => addNoteMutation.mutate(newNote)}
                >
                  Save Note
                </Button>
              </div>
            )}
            
            {isLocked && <div className="text-[10px] text-destructive">Must open visit to edit.</div>}
          </div>

        </div>
      )}
    </aside>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
