import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClinicStore } from "@/store/clinic-store";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/patients/new")({
  component: NewPatient,
});

function NewPatient() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [medicalAlerts, setMedicalAlerts] = useState("");
  const activeClinicId = useClinicStore((s) => s.activeClinicId);

  const createPatient = useMutation({
    mutationFn: async () => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Not authenticated");

      const { data: dentist } = await supabase.from("dentists").select("id").eq("id", user.user.id).single();

      const { data, error } = await supabase
        .from("patients")
        .insert({
          full_name: fullName,
          phone: phone || null,
          dob: dob || null,
          medical_alerts: medicalAlerts || null,
          dentist_id: dentist?.id || user.user?.id,
          clinic_id: activeClinicId,
        })
        .select("id")
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.success("Patient created successfully");
      setFullName("");
      setPhone("");
      setDob("");
      setMedicalAlerts("");
      navigate({ to: `/patients/${data.id}` });
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create patient");
    },
  });

  return (
    <div className="flex h-full w-full flex-col bg-background p-6">
      <div className="mb-6">
        <Link to="/patients" className="mb-4 inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="mr-1 h-4 w-4" />
          Back to patients
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Add New Patient</h1>
      </div>

      <div className="max-w-md space-y-4 rounded-md border bg-card p-6">
        <div className="space-y-2">
          <Label htmlFor="fullName">Full Name</Label>
          <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="dob">Date of Birth</Label>
          <Input id="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="alerts">Medical Alerts</Label>
          <Input id="alerts" value={medicalAlerts} onChange={(e) => setMedicalAlerts(e.target.value)} placeholder="e.g. Penicillin allergy" />
        </div>
        
        <Button 
          className="w-full" 
          disabled={!fullName || createPatient.isPending}
          onClick={() => createPatient.mutate()}
        >
          {createPatient.isPending ? "Creating..." : "Create Patient"}
        </Button>
      </div>
    </div>
  );
}
