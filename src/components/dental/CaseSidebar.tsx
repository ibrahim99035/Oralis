import { useDentalStore, activeCase } from "@/store/dental-store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Search, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export function CaseSidebar() {
  const open = useDentalStore((s) => s.sidebarOpen);
  const toggle = useDentalStore((s) => s.toggleSidebar);
  const cases = useDentalStore((s) => s.cases);
  const activeId = useDentalStore((s) => s.activeCaseId);
  const setActive = useDentalStore((s) => s.setActiveCase);
  const search = useDentalStore((s) => s.search);
  const setSearch = useDentalStore((s) => s.setSearch);
  const addCase = useDentalStore((s) => s.addCase);
  const current = useDentalStore(activeCase);

  const filtered = cases.filter(
    (c) =>
      !search ||
      c.patient.toLowerCase().includes(search.toLowerCase()) ||
      c.id.toLowerCase().includes(search.toLowerCase()) ||
      c.diagnosis?.toLowerCase().includes(search.toLowerCase()),
  );

  const newCase = () => {
    const id = `case-${Date.now()}`;
    addCase({
      id,
      patient: "New patient",
      createdAt: new Date().toISOString(),
      mode: "natural",
      arch: "both",
      teeth: [],
      gingiva: [
        { arch: "upper", condition: "healthy", severity: 0 },
        { arch: "lower", condition: "healthy", severity: 0 },
      ],
    });
  };

  if (!open) {
    return (
      <div className="flex h-full w-12 flex-col items-center border-r border-border bg-sidebar">
        <Button variant="ghost" size="icon" onClick={toggle} className="mt-3">
          <PanelLeftOpen className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <aside className="flex h-full w-72 flex-col border-r border-border bg-sidebar">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <div className="text-sm font-semibold tracking-tight">Case Library</div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {cases.length} cases
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={toggle}>
          <PanelLeftClose className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-2 border-b border-border p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search cases…"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <Button size="sm" variant="default" className="w-full" onClick={newCase}>
          <Plus className="mr-1 h-3.5 w-3.5" />
          New case
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          {filtered.map((c) => {
            const isActive = c.id === activeId;
            return (
              <button
                key={c.id}
                onClick={() => setActive(c.id)}
                className={cn(
                  "mb-1 w-full rounded-md border border-transparent px-3 py-2 text-left transition-colors",
                  isActive
                    ? "border-primary/40 bg-primary/10"
                    : "hover:border-border hover:bg-muted/50",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{c.patient}</span>
                  <span className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    {c.id.replace("case-", "#")}
                  </span>
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {c.diagnosis ?? "—"}
                </div>
              </button>
            );
          })}
        </div>
      </ScrollArea>

      {current && (
        <div className="border-t border-border px-4 py-3">
          <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Active
          </div>
          <div className="text-sm font-medium">{current.patient}</div>
          <div className="text-xs text-muted-foreground">
            {new Date(current.createdAt).toLocaleDateString()}
          </div>
        </div>
      )}
    </aside>
  );
}
