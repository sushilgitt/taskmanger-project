"use client";

import { useState, useTransition, type FormEvent } from "react";
import { logIn, logOut, requestPasswordReset, signUp, updatePassword } from "@/app/actions";

function valueOf(form: HTMLFormElement, name: string): string {
  const el = form.elements.namedItem(name);
  return el instanceof HTMLInputElement ? el.value : "";
}

export function SignupForm({ next, prefillEmail }: { next?: string; prefillEmail?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const result = await signUp({
        name: valueOf(form, "name"),
        email: valueOf(form, "email"),
        password: valueOf(form, "password"),
        next,
      });
      if (result?.error) setError(result.error);
      else if (result?.info) setInfo(result.info);
    });
  }

  if (info) return <p className="notice">{info}</p>;

  return (
    <form onSubmit={onSubmit} className="stack">
      {error && <p className="error">{error}</p>}
      <label>
        Name
        <input name="name" required maxLength={80} autoComplete="name" />
      </label>
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" defaultValue={prefillEmail} />
      </label>
      <label>
        Password (min. 8 characters)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}

export function LoginForm({ next, prefillEmail }: { next?: string; prefillEmail?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await logIn({
        email: valueOf(form, "email"),
        password: valueOf(form, "password"),
        next,
      });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="stack">
      {error && <p className="error">{error}</p>}
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" defaultValue={prefillEmail} />
      </label>
      <label>
        Password
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Logging in..." : "Log in"}
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [info, setInfo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    startTransition(async () => {
      const result = await requestPasswordReset({ email: valueOf(form, "email") });
      setInfo(result?.info ?? null);
    });
  }

  if (info) return <p className="notice">{info}</p>;

  return (
    <form onSubmit={onSubmit} className="stack">
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await updatePassword({ password: valueOf(form, "password") });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="stack">
      {error && <p className="error">{error}</p>}
      <label>
        New password (min. 8 characters)
        <input name="password" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save new password"}
      </button>
    </form>
  );
}

export function LogoutButton() {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="ghost"
      disabled={pending}
      onClick={() => startTransition(() => logOut())}
    >
      Log out
    </button>
  );
}
