"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Terminal as TerminalIcon, Database, Loader2 } from "lucide-react";
import { useAuth } from "@/store/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const credentialsSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z.string().min(8, "At least 8 characters"),
  name: z.string().min(2, "Name required").optional(),
});

type CredentialsForm = z.infer<typeof credentialsSchema>;

export default function LoginPage() {
  const router = useRouter();
  const auth = useAuth();
  const [busy, setBusy] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [resetInfo, setResetInfo] = React.useState<{ resetUrl?: string; delivery?: string } | null>(null);

  const { register, handleSubmit, getValues, formState: { errors } } = useForm<CredentialsForm>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: "", password: "", name: "" },
  });

  const initialize = useAuth((s) => s.initialize);
  const status = useAuth((s) => s.status);

  React.useEffect(() => {
    void initialize();
  }, [initialize]);

  React.useEffect(() => {
    if (status === "authenticated") router.replace("/");
  }, [status, router]);

  const onSignIn = async (data: CredentialsForm) => {
    setBusy(true);
    setFormError(null);
    const { error } = await auth.signIn(data.email, data.password);
    setBusy(false);
    if (error) setFormError(error);
    else router.replace("/");
  };

  const onSignUp = async (data: CredentialsForm) => {
    setBusy(true);
    setFormError(null);
    const { error } = await auth.signUp(data.email, data.password, data.name ?? "");
    setBusy(false);
    if (error) setFormError(error);
    else router.replace("/");
  };

  const onReset = async () => {
    const email = getValues("email");
    if (!email) {
      setFormError("Enter your email above first, then click Forgot password.");
      return;
    }
    setBusy(true);
    setFormError(null);
    const { error, resetUrl, delivery } = await auth.requestPasswordReset(email);
    setBusy(false);
    if (error) setFormError(error);
    else setResetInfo({ resetUrl, delivery });
  };

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background p-4">
      {/* backdrop grid */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(var(--foreground) 1px, transparent 1px), linear-gradient(90deg, var(--foreground) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      <div className="relative w-full max-w-sm border border-border bg-panel shadow-2xl shadow-black/60">
        <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-3">
          <span className="flex size-7 items-center justify-center bg-accent">
            <TerminalIcon className="size-4 text-black" strokeWidth={2.5} />
          </span>
          <div>
            <div className="text-sm font-black tracking-tight text-foreground">
              TERMINAL<span className="text-accent">·</span>TRADING
            </div>
            <div className="text-[9px] uppercase tracking-[0.2em] text-faint">Financial Workstation</div>
          </div>
        </div>

        <div className="p-4">
          <div className="mb-3 flex items-start gap-2 border border-border bg-surface p-2 text-[10px] leading-4 text-muted">
            <Database className="mt-0.5 size-3.5 shrink-0 text-accent" />
            <span>
              Accounts are stored in the terminal&apos;s <strong>SQLite database</strong> on this server
              (<span className="num">data/terminal.db</span>). Sessions use httpOnly cookies; your workspaces,
              watchlists, alerts and paper account sync to your account.
            </span>
          </div>

          <Tabs defaultValue="signin">
            <TabsList className="w-full">
              <TabsTrigger className="flex-1" value="signin">Sign In</TabsTrigger>
              <TabsTrigger className="flex-1" value="signup">Register</TabsTrigger>
            </TabsList>

            <div className="mt-3">
              <TabsContent value="signin">
                <form onSubmit={handleSubmit(onSignIn)} className="space-y-2.5">
                  <div>
                    <Label htmlFor="si-email">Email</Label>
                    <Input id="si-email" type="email" autoComplete="email" className="num mt-0.5 h-8" {...register("email")} invalid={!!errors.email} />
                    {errors.email && <p className="mt-0.5 text-[10px] text-negative">{errors.email.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="si-pass">Password</Label>
                    <Input id="si-pass" type="password" autoComplete="current-password" className="mt-0.5 h-8" {...register("password")} invalid={!!errors.password} />
                    {errors.password && <p className="mt-0.5 text-[10px] text-negative">{errors.password.message}</p>}
                  </div>
                  {formError && <p className="text-[11px] text-negative">{formError}</p>}
                  {resetInfo && (
                    <div className="border border-positive/40 bg-positive/10 p-2 text-[11px] leading-4 text-positive">
                      <p>Reset link generated{resetInfo.delivery ? ` (${resetInfo.delivery})` : ""}.</p>
                      {resetInfo.resetUrl && (
                        <a href={resetInfo.resetUrl} className="num mt-1 block break-all text-accent underline">
                          {resetInfo.resetUrl}
                        </a>
                      )}
                      {!resetInfo.resetUrl && <p className="mt-1 text-muted">Check the server log for the link (no SMTP configured).</p>}
                    </div>
                  )}
                  <Button type="submit" variant="primary" size="md" className="w-full" disabled={busy}>
                    {busy && <Loader2 className="size-3.5 animate-spin" />} Sign In
                  </Button>
                  <button type="button" onClick={onReset} className="w-full text-center text-[10px] text-faint hover:text-accent">
                    Forgot password?
                  </button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSubmit(onSignUp)} className="space-y-2.5">
                  <div>
                    <Label htmlFor="su-name">Display name</Label>
                    <Input id="su-name" className="mt-0.5 h-8" {...register("name")} invalid={!!errors.name} />
                    {errors.name && <p className="mt-0.5 text-[10px] text-negative">{errors.name.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="su-email">Email</Label>
                    <Input id="su-email" type="email" autoComplete="email" className="num mt-0.5 h-8" {...register("email")} invalid={!!errors.email} />
                    {errors.email && <p className="mt-0.5 text-[10px] text-negative">{errors.email.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="su-pass">Password</Label>
                    <Input id="su-pass" type="password" autoComplete="new-password" className="mt-0.5 h-8" {...register("password")} invalid={!!errors.password} />
                    {errors.password && <p className="mt-0.5 text-[10px] text-negative">{errors.password.message}</p>}
                  </div>
                  {formError && <p className="text-[11px] text-negative">{formError}</p>}
                  <Button type="submit" variant="primary" size="md" className="w-full" disabled={busy}>
                    {busy && <Loader2 className="size-3.5 animate-spin" />} Create Account
                  </Button>
                </form>
              </TabsContent>
            </div>
          </Tabs>

          <div className="my-3 flex items-center gap-2 text-[9px] uppercase tracking-widest text-faint">
            <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
          </div>

          <Button
            variant="outline"
            size="md"
            className="w-full"
            onClick={() => {
              auth.continueAsDemo();
              router.replace("/");
            }}
          >
            Continue in Demo Mode
          </Button>
          <p className="mt-2 text-center text-[9px] leading-3 text-faint">
            Demo mode keeps watchlists, workspaces, alerts and the paper-trading account in this browser only.
            No account is created on the server.
          </p>
        </div>
      </div>
    </div>
  );
}
