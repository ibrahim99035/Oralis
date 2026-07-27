import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useClinicStore } from "@/store/clinic-store";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { TopBar } from "@/components/dental/TopBar";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });

    const { data: dentist } = await supabase
      .from("dentists")
      .select("is_active")
      .eq("id", data.user.id)
      .single();

    if (!dentist || !dentist.is_active) {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth" });
    }

    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
  const loadClinics = useClinicStore((s) => s.loadClinics);
  const loaded = useClinicStore((s) => s.loaded);
  const clinics = useClinicStore((s) => s.clinics);
  const activeClinicId = useClinicStore((s) => s.activeClinicId);

  useEffect(() => {
    if (!loaded) {
      loadClinics();
      return;
    }

    if (clinics.length === 1 && !activeClinicId) {
      useClinicStore.getState().setActiveClinic(clinics[0].id);
      return;
    }

    if (clinics.length > 0 && !activeClinicId) {
      navigate({ to: "/clinic", replace: true });
    }

    if (clinics.length === 0) {
      navigate({ to: "/clinic", replace: true });
    }
  }, [loaded, clinics, activeClinicId, navigate, loadClinics]);

  if (!loaded || (clinics.length > 0 && !activeClinicId)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <div className="flex flex-1 flex-col">
        <TopBar />
        <main className="flex-1 flex flex-col min-h-0">
          <Outlet />
        </main>
      </div>
    </SidebarProvider>
  );
}
