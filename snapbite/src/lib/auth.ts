import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./profile";

/**
 * Accounts use Supabase Auth (email + password), so an account works on any device.
 * If Supabase keys are not set yet, a device-only demo mode is used so the app can still be tried.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const CLOUD_AUTH = Boolean(URL && KEY);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!CLOUD_AUTH) return null;
  if (!client) client = createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

/** Data kept on the account (Supabase user metadata). */
export type AccountData = { profile?: Profile; scansUsed?: number };

export type AuthUser = { id: string; email: string; data: AccountData };

export type AuthResult = { ok: true; user: AuthUser } | { ok: true; needsConfirm: true } | { ok: false; error: string };

// ---------- demo mode (this device only) ----------
type DemoAccount = { id: string; email: string; pw: string; data: AccountData };
const K_DEMO_ACCOUNTS = "snapbite.demoAccounts.v1";
const K_DEMO_SESSION = "snapbite.demoSession.v1";

async function hashPw(pw: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("snapbite:" + pw));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
function demoAccounts(): DemoAccount[] {
  try {
    return JSON.parse(localStorage.getItem(K_DEMO_ACCOUNTS) || "[]");
  } catch {
    return [];
  }
}
function saveDemoAccounts(a: DemoAccount[]) {
  localStorage.setItem(K_DEMO_ACCOUNTS, JSON.stringify(a));
}

// ---------- public API ----------
function toUser(u: { id: string; email?: string; user_metadata?: Record<string, unknown> }): AuthUser {
  const m = u.user_metadata ?? {};
  return {
    id: u.id,
    email: u.email ?? "",
    data: { profile: m.profile as Profile | undefined, scansUsed: Number(m.scansUsed ?? 0) },
  };
}

function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Wrong email or password.";
  if (m.includes("already registered") || m.includes("already been registered")) return "This email already has an account. Sign in instead.";
  if (m.includes("email not confirmed")) return "Please confirm your email first. Check your inbox.";
  if (m.includes("rate limit")) return "Too many tries. Please wait a minute and try again.";
  return message;
}

export async function currentUser(): Promise<AuthUser | null> {
  const sb = supabase();
  if (sb) {
    const { data } = await sb.auth.getSession();
    return data.session ? toUser(data.session.user) : null;
  }
  const id = localStorage.getItem(K_DEMO_SESSION);
  const acc = demoAccounts().find((a) => a.id === id);
  return acc ? { id: acc.id, email: acc.email, data: acc.data } : null;
}

export async function signUp(email: string, password: string, data: AccountData): Promise<AuthResult> {
  const sb = supabase();
  if (sb) {
    const { data: res, error } = await sb.auth.signUp({
      email,
      password,
      options: { data, emailRedirectTo: window.location.origin },
    });
    if (error) return { ok: false, error: friendly(error.message) };
    // Supabase returns a user with no identities when the email is already taken.
    if (res.user && res.user.identities && res.user.identities.length === 0) {
      return { ok: false, error: "This email already has an account. Sign in instead." };
    }
    if (!res.session) return { ok: true, needsConfirm: true };
    return { ok: true, user: toUser(res.session.user) };
  }
  const accounts = demoAccounts();
  if (accounts.some((a) => a.email === email)) {
    return { ok: false, error: "This email already has an account. Sign in instead." };
  }
  const acc: DemoAccount = { id: crypto.randomUUID(), email, pw: await hashPw(password), data };
  saveDemoAccounts([...accounts, acc]);
  localStorage.setItem(K_DEMO_SESSION, acc.id);
  return { ok: true, user: { id: acc.id, email, data } };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const sb = supabase();
  if (sb) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: friendly(error.message) };
    return { ok: true, user: toUser(data.user) };
  }
  const pw = await hashPw(password);
  const acc = demoAccounts().find((a) => a.email === email && a.pw === pw);
  if (!acc) return { ok: false, error: "Wrong email or password." };
  localStorage.setItem(K_DEMO_SESSION, acc.id);
  return { ok: true, user: { id: acc.id, email: acc.email, data: acc.data } };
}

export async function signOut(): Promise<void> {
  const sb = supabase();
  if (sb) await sb.auth.signOut();
  else localStorage.removeItem(K_DEMO_SESSION);
}

export async function saveAccountData(data: AccountData): Promise<void> {
  const sb = supabase();
  if (sb) {
    await sb.auth.updateUser({ data });
    return;
  }
  const id = localStorage.getItem(K_DEMO_SESSION);
  saveDemoAccounts(demoAccounts().map((a) => (a.id === id ? { ...a, data: { ...a.data, ...data } } : a)));
}

export function onAuthChange(cb: (u: AuthUser | null) => void): () => void {
  const sb = supabase();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_e, session) => cb(session ? toUser(session.user) : null));
  return () => data.subscription.unsubscribe();
}
