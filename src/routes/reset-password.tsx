import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { user, ready, changePassword } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!ready) return <p className="p-8 text-center">Loading…</p>;

  if (!user) {
    return (
      <div className="mx-auto max-w-sm space-y-4 p-8 text-center">
        <p>This reset link is invalid or has expired.</p>
        <Link to="/auth" className="text-primary underline">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <form
      className="mx-auto max-w-sm space-y-4 p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        const password = String(new FormData(e.currentTarget).get("password"));
        setBusy(true);
        const res = await changePassword(password);
        setBusy(false);
        if (!res.ok) return setError(res.error ?? "Could not update the password.");
        toast("Password updated ✅");
        navigate({ to: "/" });
      }}
    >
      <h1 className="font-display text-4xl">New password</h1>
      <div className="space-y-1.5">
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" minLength={6} required />
      </div>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" className="w-full" disabled={busy}>
        Update password
      </Button>
    </form>
  );
}
