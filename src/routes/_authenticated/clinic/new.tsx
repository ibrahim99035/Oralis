import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, ChevronLeft } from "lucide-react";
import { useClinicStore } from "@/store/clinic-store";

export const Route = createFileRoute("/_authenticated/clinic/new")({
  component: NewClinic,
});

function NewClinic() {
  const navigate = useNavigate();
  const loadClinics = useClinicStore((s) => s.loadClinics);
  const setActiveClinic = useClinicStore((s) => s.setActiveClinic);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || loading) return;

    setLoading(true);
    try {
      const { data, error } = await (supabase.rpc as any)("create_clinic_with_owner", {
        clinic_name: name.trim(),
      });

      if (error) throw error;

      const result = data as unknown as { clinic_id: string; name: string; role: string };
      setActiveClinic(result.clinic_id);
      await loadClinics();
      toast.success(`Clinic "${result.name}" created!`);
      navigate({ to: "/patients", replace: true });
    } catch (err: any) {
      toast.error(err.message || "Failed to create clinic");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <Link
            to="/clinic"
            className="mb-2 inline-flex items-center text-xs text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="mr-1 h-3 w-3" /> Back to clinics
          </Link>
          <CardTitle className="text-2xl font-semibold tracking-tight">Create Clinic</CardTitle>
          <CardDescription>Set up your dental clinic in Oralis.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Clinic Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Smile Care Dental"
                required
                autoFocus
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Your clinic will be created with a 14-day free trial.
            </p>
            <Button type="submit" className="w-full" disabled={loading || !name.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Clinic
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
