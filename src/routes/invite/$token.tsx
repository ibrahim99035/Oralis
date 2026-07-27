import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { useClinicStore } from "@/store/clinic-store";

export const Route = createFileRoute("/invite/$token")({
  component: AcceptInvite,
});

function AcceptInvite() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const loadClinics = useClinicStore((s) => s.loadClinics);
  const [status, setStatus] = useState<"checking" | "signin" | "accepting" | "done" | "error">("checking");
  const [message, setMessage] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setStatus("accepting");
        acceptInvite();
      } else {
        setStatus("signin");
      }
    });
  }, []);

  const acceptInvite = async () => {
    setStatus("accepting");
    try {
      const { data, error } = await (supabase.rpc as any)("accept_clinic_invite", {
        invite_token: token,
      });

      if (error) throw error;

      await loadClinics();
      setStatus("done");
      setMessage("You've joined the clinic successfully!");
    } catch (err: any) {
      setStatus("error");
      setMessage(err.message || "Invalid or expired invitation.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/30">
            {status === "done" ? (
              <CheckCircle2 className="h-6 w-6 text-green-500" />
            ) : status === "error" ? (
              <XCircle className="h-6 w-6 text-destructive" />
            ) : (
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            )}
          </div>
          <CardTitle className="text-xl font-semibold tracking-tight">
            {status === "checking" && "Checking invitation..."}
            {status === "signin" && "Sign in to accept invitation"}
            {status === "accepting" && "Accepting invitation..."}
            {status === "done" && "Invitation Accepted!"}
            {status === "error" && "Invitation Error"}
          </CardTitle>
          <CardDescription>
            {status === "signin" && "You need to sign in or create an account before accepting this invitation."}
            {status === "done" && message}
            {status === "error" && message}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {status === "signin" && (
            <>
              <Button className="w-full" onClick={() => navigate({ to: "/auth" })}>
                Sign In
              </Button>
              <Button variant="outline" className="w-full" onClick={() => navigate({ to: "/auth" })}>
                Create Account
              </Button>
            </>
          )}
          {status === "done" && (
            <Button className="w-full" onClick={() => navigate({ to: "/patients" })}>
              Go to Workspace
            </Button>
          )}
          {status === "error" && (
            <Button variant="outline" className="w-full" onClick={() => navigate({ to: "/auth" })}>
              Back to Sign In
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
