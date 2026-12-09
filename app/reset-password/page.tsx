"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Terminal as TerminalIcon, Loader2 } from "lucide-react";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const schema = z
  .object({
    password: z.string().min(8, "At least 8 characters"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Passwords do not match", path: ["confirm"] });

type Form = z.infer<typeof schema>;

function ResetInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const resetPassword = useAuth((s) => s.resetPassword);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const { register, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: Form) => {
    setBusy(true);
    setError(null);
    const { error: err } = await resetPassword(token, data.password);
    setBusy(false);
    if (err) setError(err);
    else router.replace("/");
  };

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm border border-border bg-panel shadow-2xl shadow-black/60">
        <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-3">
          <span className="flex size-7 items-center justify-center bg-accent">
            <TerminalIcon className="size-4 text-black" strokeWidth={2.5} />
          </span>
          <div>
            <div className="text-sm font-black tracking-tight text-foreground">Set a new password</div>
            <div className="text-[9px] uppercase tracking-[0.2em] text-faint">TERMINAL·TRADING</div>
          </div>
        </div>
        <div className="p-4">
          {!token ? (
            <p className="text-xs text-negative">Missing or invalid reset token. Use the link from your reset email/server log.</p>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-2.5">
              <div>
                <Label htmlFor="rp-pass">New password</Label>
                <Input id="rp-pass" type="password" autoComplete="new-password" className="mt-0.5 h-8" {...register("password")} invalid={!!errors.password} />
                {errors.password && <p className="mt-0.5 text-[10px] text-negative">{errors.password.message}</p>}
              </div>
              <div>
                <Label htmlFor="rp-confirm">Confirm password</Label>
                <Input id="rp-confirm" type="password" autoComplete="new-password" className="mt-0.5 h-8" {...register("confirm")} invalid={!!errors.confirm} />
                {errors.confirm && <p className="mt-0.5 text-[10px] text-negative">{errors.confirm.message}</p>}
              </div>
              {error && <p className="text-[11px] text-negative">{error}</p>}
              <Button type="submit" variant="primary" size="md" className="w-full" disabled={busy}>
                {busy && <Loader2 className="size-3.5 animate-spin" />} Reset password & sign in
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense fallback={<div className="p-6 text-xs text-faint">Loading…</div>}>
      <ResetInner />
    </React.Suspense>
  );
}
