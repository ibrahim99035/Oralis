import { createFileRoute } from "@tanstack/react-router";
import { TopBar } from "@/components/dental/TopBar";
import { RightPanel } from "@/components/dental/RightPanel";
import { ToothChart } from "@/components/dental/ToothChart";
import { Viewer3D } from "@/components/dental/Viewer3D";
import { PatientDetailSidebar } from "@/components/dental/PatientDetailSidebar";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect } from "react";
import { useDentalStore } from "@/store/dental-store";

export const Route = createFileRoute("/_authenticated/patients/$patientId")({
  component: PatientDetailWorkspace,
});

function PatientDetailWorkspace() {
  const { patientId } = Route.useParams();
  
  // Load patient and teeth into a shape matching DentalCase to reuse 3D components for now.
  const { data: patientData, isLoading } = useQuery({
    queryKey: ["patientData", patientId],
    queryFn: async () => {
      const [patientRes, teethRes] = await Promise.all([
        supabase.from("patients").select("*").eq("id", patientId).single(),
        supabase.from("teeth").select("*").eq("patient_id", patientId)
      ]);
      
      if (patientRes.error) throw patientRes.error;
      if (teethRes.error) throw teethRes.error;
      
      return { patient: patientRes.data, teeth: teethRes.data };
    }
  });

  const setActiveCase = useDentalStore((s) => s.setActiveCase);
  const addCase = useDentalStore((s) => s.addCase);

  useEffect(() => {
    if (patientData) {
      // Map DB teeth to DentalCase teeth shape
      const mappedTeeth = patientData.teeth.map((t: any) => ({
        fdi: String(t.fdi_number),
        condition: t.condition,
        severity: t.severity,
        shade: t.shade,
        surfaces_affected: t.surfaces_affected || [],
        mobility_grade: t.mobility_grade || 0,
        notes: "",
      }));

      const pseudoCase = {
        id: patientId,
        patient: patientData.patient.full_name,
        createdAt: new Date().toISOString(),
        mode: "natural" as const,
        arch: "both" as const,
        teeth: mappedTeeth,
        gingiva: [],
      };

      // Ensure it's in the store so Viewer3D can use it
      addCase(pseudoCase);
      setActiveCase(patientId);
    }
  }, [patientData, addCase, setActiveCase, patientId]);

  return (
    <div className="flex h-screen w-full flex-col bg-background text-foreground">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <PatientDetailSidebar patientId={patientId} />
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <Viewer3D />
          </div>
          <ToothChart />
        </main>
        <RightPanel />
      </div>
    </div>
  );
}
