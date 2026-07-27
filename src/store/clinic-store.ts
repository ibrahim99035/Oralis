import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";

export interface ClinicInfo {
  id: string;
  name: string;
  role: string;
  plan_tier: string;
  subscription_status: string;
}

interface ClinicState {
  clinics: ClinicInfo[];
  activeClinicId: string | null;
  loading: boolean;
  loaded: boolean;

  loadClinics: () => Promise<void>;
  setActiveClinic: (id: string) => void;
  clear: () => void;
}

export const useClinicStore = create<ClinicState>((set, get) => ({
  clinics: [],
  activeClinicId: null,
  loading: false,
  loaded: false,

  loadClinics: async () => {
    set({ loading: true });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        set({ clinics: [], activeClinicId: null, loading: false, loaded: true });
        return;
      }

      const { data, error } = await supabase
        .from("clinic_members")
        .select("clinic_id, role, clinics(id, name, plan_tier, subscription_status)")
        .eq("user_id", user.id)
        .eq("is_active", true);

      if (error) throw error;

      const clinics: ClinicInfo[] = (data || []).map((m: any) => ({
        id: m.clinic_id,
        name: m.clinics?.name || "Unknown",
        role: m.role,
        plan_tier: m.clinics?.plan_tier || "trial",
        subscription_status: m.clinics?.subscription_status || "active",
      }));

      const stored = get().activeClinicId;
      const stillValid = stored && clinics.some((c) => c.id === stored);
      const activeClinicId = stillValid ? stored : clinics.length === 1 ? clinics[0].id : null;

      set({ clinics, activeClinicId, loading: false, loaded: true });
    } catch {
      set({ loading: false, loaded: true });
    }
  },

  setActiveClinic: (id) => set({ activeClinicId: id }),

  clear: () => set({ clinics: [], activeClinicId: null, loaded: false }),
}));
