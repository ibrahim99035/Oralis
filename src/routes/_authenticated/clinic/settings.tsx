import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClinicStore } from "@/store/clinic-store";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, Copy, Check } from "lucide-react";

export const Route = createFileRoute("/_authenticated/clinic/settings")({
  beforeLoad: async () => {
    const { data: role } = await supabase.rpc("current_role");
    if (role !== "admin") {
      throw redirect({ to: "/patients" });
    }
  },
  component: ClinicSettings,
});

function ClinicSettings() {
  const queryClient = useQueryClient();
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const clinics = useClinicStore((s) => s.clinics);
  const currentClinic = clinics.find((c) => c.id === activeClinicId);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "dentist" | "assistant">("dentist");
  const [copied, setCopied] = useState(false);

  const { data: members } = useQuery({
    queryKey: ["clinicMembers", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      const { data } = await supabase
        .from("clinic_members")
        .select("*, dentists(full_name, email)")
        .eq("clinic_id", activeClinicId!)
        .eq("is_active", true);
      return data || [];
    },
  });

  const db = supabase as any;

  const { data: invites } = useQuery({
    queryKey: ["clinicInvites", activeClinicId],
    enabled: !!activeClinicId,
    queryFn: async () => {
      const { data } = await db
        .from("clinic_invites")
        .select("*")
        .eq("clinic_id", activeClinicId!)
        .gt("expires_at", new Date().toISOString());
      return data || [];
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: dentist } = await supabase
        .from("dentists")
        .select("id")
        .eq("id", user.id)
        .single();

      const { data, error } = await db
        .from("clinic_invites")
        .insert({
          clinic_id: activeClinicId!,
          email: inviteEmail,
          role: inviteRole,
          created_by: dentist?.id || user.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteEmail("");
      queryClient.invalidateQueries({ queryKey: ["clinicInvites", activeClinicId] });
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to send invitation");
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await db.from("clinic_invites").delete().eq("id", inviteId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Invitation revoked");
      queryClient.invalidateQueries({ queryKey: ["clinicInvites", activeClinicId] });
    },
  });

  const copyInviteLink = (token: string) => {
    const url = `${window.location.origin}/invite/${token}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Invite link copied");
  };

  return (
    <div className="flex h-screen w-full flex-col bg-background text-foreground overflow-y-auto p-6">
      <div className="mb-6 flex items-center gap-2">
        <a
          href="/patients"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="mr-1 h-4 w-4" /> Back
        </a>
        <div className="mx-2 h-4 w-px bg-border" />
        <h1 className="text-2xl font-bold">Clinic Settings</h1>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Members</CardTitle>
            <CardDescription>Team members in {currentClinic?.name || "your clinic"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {members?.map((m: any) => (
              <div key={m.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                <div>
                  <div className="font-medium">{m.dentists?.full_name || "Unknown"}</div>
                  <div className="text-xs text-muted-foreground">{m.dentists?.email} · {m.role}</div>
                </div>
              </div>
            ))}
            {!members?.length && (
              <div className="text-sm text-muted-foreground">No members found.</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invite Member</CardTitle>
            <CardDescription>Send an invitation to join your clinic.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="inviteEmail">Email address</Label>
              <Input
                id="inviteEmail"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@clinic.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="inviteRole">Role</Label>
              <Select value={inviteRole} onValueChange={(v: any) => setInviteRole(v)}>
                <SelectTrigger id="inviteRole">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dentist">Dentist</SelectItem>
                  <SelectItem value="assistant">Assistant</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              className="w-full"
              disabled={!inviteEmail || inviteMutation.isPending}
              onClick={() => inviteMutation.mutate()}
            >
              {inviteMutation.isPending ? "Sending..." : "Send Invitation"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {invites && invites.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Pending Invitations</CardTitle>
            <CardDescription>These invitations have been sent but not yet accepted.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {invites.map((inv: any) => (
              <div key={inv.id} className="flex items-center justify-between rounded-md border border-border p-3 text-sm">
                <div>
                  <div className="font-medium">{inv.email}</div>
                  <div className="text-xs text-muted-foreground capitalize">
                    {inv.role} · Expires {new Date(inv.expires_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyInviteLink(inv.token)}
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => revokeMutation.mutate(inv.id)}
                    disabled={revokeMutation.isPending}
                  >
                    Revoke
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
