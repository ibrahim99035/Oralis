import { useDentalStore, activeCase } from "@/store/dental-store";
import { useClinicStore } from "@/store/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Download, LogOut, Building2, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, Link, useLocation } from "@tanstack/react-router";

const MODES = [
  { id: "natural", label: "Natural" },
  { id: "denture", label: "Denture" },
  { id: "both", label: "Both" },
] as const;

const ARCHES = [
  { id: "upper", label: "Upper" },
  { id: "lower", label: "Lower" },
  { id: "both", label: "Both" },
] as const;

export function TopBar() {
  const mode = useDentalStore((s) => s.mode);
  const setMode = useDentalStore((s) => s.setMode);
  const arch = useDentalStore((s) => s.arch);
  const setArch = useDentalStore((s) => s.setArch);
  const current = useDentalStore(activeCase);
  const navigate = useNavigate();

  const location = useLocation();
  const isPatientChart = /^\/patients\/[^/]+$/.test(location.pathname);

  const clinics = useClinicStore((s) => s.clinics);
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const setActiveClinic = useClinicStore((s) => s.setActiveClinic);
  const currentClinic = clinics.find((c) => c.id === activeClinicId);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const exportJson = () => {
    if (!current) return;
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${current.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card/50 px-4 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
            <path d="M7 2c-2 0-3 1.5-3 4 0 2 .5 4 1 6s1 5 1.5 7c.3 1.3 1 2 2 2s1.5-.8 1.7-2c.3-1.5.5-3 .8-3s.5 1.5.8 3c.2 1.2.7 2 1.7 2s1.7-.7 2-2c.5-2 1-5 1.5-7s1-4 1-6c0-2.5-1-4-3-4-1.5 0-2.5.7-3 1.5C11.5 2.7 10.5 2 9 2H7z" />
          </svg>
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight">Oralis</div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Dental Clinic
          </div>
        </div>

        {/* Clinic Switcher */}
        {clinics.length > 1 && (
          <>
            <div className="mx-2 h-6 w-px bg-border" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs font-normal">
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                  {currentClinic?.name || "Select clinic"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel>Switch Clinic</DropdownMenuLabel>
                {clinics.map((clinic) => (
                  <DropdownMenuItem
                    key={clinic.id}
                    onClick={() => setActiveClinic(clinic.id)}
                    className={clinic.id === activeClinicId ? "bg-accent" : ""}
                  >
                    <Building2 className="mr-2 h-4 w-4" />
                    {clinic.name}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/clinic/new">
                    <Building2 className="mr-2 h-4 w-4" />
                    New Clinic
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>

      {isPatientChart && (
        <div className="flex items-center gap-2">
          <SegGroup label="Mode" value={mode} options={MODES} onChange={setMode} />
          <div className="mx-2 h-6 w-px bg-border" />
          <SegGroup label="Arch" value={arch} options={ARCHES} onChange={setArch} />
        </div>
      )}

      <div className="flex items-center gap-2">
        {currentClinic && (
          <Button size="sm" variant="ghost" asChild>
            <Link to="/clinic/settings">
              <Settings className="h-3.5 w-3.5" />
            </Link>
          </Button>
        )}
        {isPatientChart && (
          <Button size="sm" variant="secondary" onClick={exportJson} disabled={!current}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export JSON
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={signOut} title="Sign out">
          <LogOut className="h-3.5 w-3.5" />
        </Button>
      </div>
    </header>
  );
}

function SegGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</span>
      <div className="flex rounded-md border border-border bg-background p-0.5">
        {options.map((o) => (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className={cn(
              "rounded px-2.5 py-1 text-xs font-medium transition-colors",
              value === o.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
