import { useDentalStore, activeCase } from "@/store/dental-store";
import { UPPER_ARCH, LOWER_ARCH_LR } from "@/lib/dental/fdi";
import { CONDITION_SWATCH } from "@/lib/dental/conditions";
import { cn } from "@/lib/utils";

export function ToothChart() {
  const c = useDentalStore(activeCase);
  const selected = useDentalStore((s) => s.selectedFdi);
  const select = useDentalStore((s) => s.selectTooth);
  if (!c) return null;

  const byFdi = new Map(c.teeth.map((t) => [t.fdi, t]));

  return (
    <div className="border-t border-border bg-card/60 px-4 py-3 backdrop-blur">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          FDI chart
        </span>
        <Legend />
      </div>
      <div className="space-y-1.5">
        <Row teeth={UPPER_ARCH} byFdi={byFdi} selected={selected} onSelect={select} />
        <Row teeth={LOWER_ARCH_LR} byFdi={byFdi} selected={selected} onSelect={select} />
      </div>
    </div>
  );
}

function Row({
  teeth,
  byFdi,
  selected,
  onSelect,
}: {
  teeth: string[];
  byFdi: Map<string, { condition: keyof typeof CONDITION_SWATCH }>;
  selected: string | null;
  onSelect: (f: string) => void;
}) {
  return (
    <div className="grid grid-cols-16 gap-1" style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}>
      {teeth.map((fdi) => {
        const t = byFdi.get(fdi);
        const color = t ? CONDITION_SWATCH[t.condition] : CONDITION_SWATCH.healthy;
        const isSelected = fdi === selected;
        return (
          <button
            key={fdi}
            onClick={() => onSelect(fdi)}
            title={`${fdi} · ${t?.condition ?? "healthy"}`}
            className={cn(
              "group relative flex aspect-square items-center justify-center rounded-sm border text-[10px] font-medium transition-all",
              isSelected
                ? "border-primary ring-2 ring-primary/40"
                : "border-border/60 hover:border-primary/60",
            )}
            style={{ backgroundColor: color + (t?.condition === "missing" ? "00" : "cc") }}
          >
            <span
              className={cn(
                "mix-blend-difference text-white/90",
                t?.condition === "missing" && "text-muted-foreground line-through",
              )}
            >
              {fdi}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Legend() {
  const items: { c: keyof typeof CONDITION_SWATCH; label: string }[] = [
    { c: "healthy", label: "Healthy" },
    { c: "caries_early", label: "Early caries" },
    { c: "caries_advanced", label: "Advanced" },
    { c: "filling", label: "Filling" },
    { c: "crown", label: "Crown" },
    { c: "implant", label: "Implant" },
    { c: "missing", label: "Missing" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-3">
      {items.map((i) => (
        <div key={i.c} className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-sm border border-border/60"
            style={{ backgroundColor: CONDITION_SWATCH[i.c] }}
          />
          <span className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
            {i.label}
          </span>
        </div>
      ))}
    </div>
  );
}
