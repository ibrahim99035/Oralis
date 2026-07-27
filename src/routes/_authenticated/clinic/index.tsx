import { createFileRoute, redirect, useNavigate, Link } from "@tanstack/react-router";
import { useClinicStore } from "@/store/clinic-store";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Building2, Plus, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/clinic/")({
  component: ClinicHub,
});

function ClinicHub() {
  const navigate = useNavigate();
  const clinics = useClinicStore((s) => s.clinics);
  const loaded = useClinicStore((s) => s.loaded);
  const setActiveClinic = useClinicStore((s) => s.setActiveClinic);

  useEffect(() => {
    if (!loaded) return;
    if (clinics.length === 1) {
      setActiveClinic(clinics[0].id);
      navigate({ to: "/patients", replace: true });
    }
  }, [loaded, clinics, navigate, setActiveClinic]);

  if (!loaded) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/30">
            <Building2 className="h-6 w-6 text-primary" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Your Clinics</h1>
          <p className="mt-1 text-sm text-muted-foreground">Select a clinic to continue or create a new one.</p>
        </div>

        <div className="space-y-3">
          {clinics.map((clinic) => (
            <Card
              key={clinic.id}
              className="cursor-pointer transition-colors hover:bg-accent/50"
              onClick={() => {
                setActiveClinic(clinic.id);
                navigate({ to: "/patients", replace: true });
              }}
            >
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <div className="font-medium">{clinic.name}</div>
                  <div className="text-xs text-muted-foreground capitalize">{clinic.role}</div>
                </div>
                <div className="text-xs capitalize text-muted-foreground">{clinic.plan_tier}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {clinics.length === 0 && (
          <Card>
            <CardHeader>
              <CardTitle>No clinics yet</CardTitle>
              <CardDescription>Create your first clinic to get started.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full" asChild>
                <Link to="/clinic/new">
                  <Plus className="mr-2 h-4 w-4" /> Create Clinic
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {clinics.length > 0 && (
          <Button variant="outline" className="w-full" asChild>
            <Link to="/clinic/new">
              <Plus className="mr-2 h-4 w-4" /> Create Another Clinic
            </Link>
          </Button>
        )}

        <div className="text-center">
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/auth", replace: true });
            }}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-3 w-3" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
