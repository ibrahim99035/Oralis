import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

export function PatientDetailSidebar({ patientId }: { patientId: string }) {
  const queryClient = useQueryClient();
  const [complaint, setComplaint] = useState("");
  const [uploading, setUploading] = useState(false);

  const { data: patient } = useQuery({
    queryKey: ["patient", patientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("patients").select("*").eq("id", patientId).single();
      if (error) throw error;
      return data;
    },
  });

  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data: dentist } = await supabase.from("dentists").select("*").eq("id", user.id).single();
      return { user, dentist };
    }
  });

  const currentUserRole = user?.dentist?.role;
  const currentDentistId = user?.dentist?.id;

  const { data: documents } = useQuery({
    queryKey: ["documents", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select(`
          *,
          dentists(full_name)
        `)
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random().toString(36).substring(2)}_${Date.now()}.${fileExt}`;
      const filePath = `${patientId}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("patient-documents")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase
        .from("documents")
        .insert({
          patient_id: patientId,
          uploaded_by: currentDentistId!,
          file_path: filePath,
          file_name: file.name,
          mime_type: file.type,
        });

      if (dbError) throw dbError;

      toast.success("Document uploaded successfully");
      queryClient.invalidateQueries({ queryKey: ["documents", patientId] });
    } catch (error: any) {
      toast.error(error.message || "Failed to upload document");
    } finally {
      setUploading(false);
    }
  };

  const viewFile = async (doc: any) => {
    try {
      const { data, error } = await supabase.storage
        .from("patient-documents")
        .createSignedUrl(doc.file_path, 60);

      if (error) throw error;
      if (data?.signedUrl) {
        window.open(data.signedUrl, "_blank");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to view document");
    }
  };

  const deleteFileMutation = useMutation({
    mutationFn: async (doc: any) => {
      await supabase.storage.from("patient-documents").remove([doc.file_path]);
      const { error } = await supabase.from("documents").delete().eq("id", doc.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Document deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["documents", patientId] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete document");
    }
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

      {/* Attachments Section */}
      <div className="p-4 border-b border-border flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">Attachments</h3>
          {currentUserRole !== "assistant" && (
            <label className="cursor-pointer text-xs text-primary hover:underline font-medium">
              Upload File
              <input
                type="file"
                className="hidden"
                disabled={uploading}
                onChange={uploadFile}
              />
            </label>
          )}
        </div>
        {uploading && <div className="text-xs text-muted-foreground">Uploading...</div>}
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {documents?.map((doc) => {
            const canDelete = currentUserRole === "admin" || doc.uploaded_by === currentDentistId;
            return (
              <div key={doc.id} className="flex items-center justify-between rounded-md bg-muted/40 p-2 text-xs">
                <button
                  onClick={() => viewFile(doc)}
                  className="flex-1 text-left truncate font-medium text-primary hover:underline mr-2"
                  title={doc.file_name}
                >
                  {doc.file_name}
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-muted-foreground" title={`Uploaded by ${doc.dentists?.full_name}`}>
                    {doc.dentists?.full_name?.split(" ")[0]}
                  </span>
                  {canDelete && (
                    <button
                      onClick={() => {
                        if (confirm("Are you sure you want to delete this document?")) {
                          deleteFileMutation.mutate(doc);
                        }
                      }}
                      className="text-destructive hover:underline text-[10px]"
                      disabled={deleteFileMutation.isPending}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {!documents?.length && (
            <div className="text-xs text-muted-foreground">No documents uploaded.</div>
          )}
        </div>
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
