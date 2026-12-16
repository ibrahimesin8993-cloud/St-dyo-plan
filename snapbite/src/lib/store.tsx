"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { estimateMeal, OfflineError } from "./estimate";
import * as auth from "./auth";
import { FREE_SCANS, type Profile } from "./profile";
import type { Estimate, Macros, Meal, PendingMeal } from "./types";

type User = auth.AuthUser | null;

type Store = {
  ready: boolean;
  meals: Meal[];
  pending: PendingMeal[];
  user: User;
  online: boolean;
  addMeal: (estimate: Estimate, thumb: string) => Meal;
  removeMeal: (id: string) => void;
  queuePending: (p: Omit<PendingMeal, "id">) => void;
  /** Onboarding answers (kept on the device until an account exists, then on the account). */
  profile: Profile | null;
  setProfile: (p: Profile) => void;
  scansUsed: number;
  scansLeft: number;
  countScan: () => void;
  signUp: (email: string, password: string) => Promise<auth.AuthResult>;
  signIn: (email: string, password: string) => Promise<auth.AuthResult>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

const K_MEALS = "snapbite.meals.v1";
const K_PENDING = "snapbite.pending.v1";
const K_PROFILE = "snapbite.profile.v1";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full: keep working in memory.
  }
}

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

export function sumMacros(meals: Meal[]): Macros & { kcal: number } {
  return meals.reduce(
    (t, m) => ({
      kcal: t.kcal + m.kcal,
      protein: t.protein + m.macros.protein,
      carbs: t.carbs + m.macros.carbs,
      fat: t.fat + m.macros.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [pending, setPending] = useState<PendingMeal[]>([]);
  const [user, setUser] = useState<User>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [scansUsed, setScansUsed] = useState(0);
  const [online, setOnline] = useState(true);
  const syncing = useRef(false);
  const scansRef = useRef(0);
  useEffect(() => {
    scansRef.current = scansUsed;
  }, [scansUsed]);

  /** One successful scan used from the free allowance (saved on the account). */
  const countScan = useCallback(() => {
    const next = scansRef.current + 1;
    scansRef.current = next;
    setScansUsed(next);
    void auth.saveAccountData({ scansUsed: next });
  }, []);

  /** Takes the signed-in account's data; pushes local onboarding answers if the account has none. */
  const adopt = useCallback((u: User) => {
    setUser(u);
    if (!u) {
      setScansUsed(0);
      return;
    }
    setScansUsed(u.data.scansUsed ?? 0);
    if (u.data.profile) {
      setProfileState(u.data.profile);
      write(K_PROFILE, u.data.profile);
    } else {
      const local = read<Profile | null>(K_PROFILE, null);
      if (local) void auth.saveAccountData({ profile: local, scansUsed: u.data.scansUsed ?? 0 });
    }
  }, []);

  useEffect(() => {
    setMeals(read<Meal[]>(K_MEALS, []));
    setPending(read<PendingMeal[]>(K_PENDING, []));
    setProfileState(read<Profile | null>(K_PROFILE, null));
    setOnline(navigator.onLine);
    let alive = true;
    auth
      .currentUser()
      .then((u) => alive && adopt(u))
      .finally(() => alive && setReady(true));
    const unsub = auth.onAuthChange((u) => {
      if (u) adopt(u);
    });
    return () => {
      alive = false;
      unsub();
    };
  }, [adopt]);

  useEffect(() => {
    if (ready) write(K_MEALS, meals);
  }, [meals, ready]);
  useEffect(() => {
    if (ready) write(K_PENDING, pending);
  }, [pending, ready]);

  const addMeal = useCallback((estimate: Estimate, thumb: string) => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    const meal: Meal = { ...estimate, id: uid(), day: `${y}-${m}-${d}`, createdAt: now.toISOString(), thumb };
    setMeals((ms) => [meal, ...ms]);
    return meal;
  }, []);

  const removeMeal = useCallback((id: string) => setMeals((ms) => ms.filter((m) => m.id !== id)), []);

  const queuePending = useCallback((p: Omit<PendingMeal, "id">) => {
    setPending((ps) => [...ps, { ...p, id: uid() }]);
  }, []);

  // When the connection comes back, estimate and save meals taken offline.
  const flush = useCallback(async (items: PendingMeal[]) => {
    if (syncing.current || items.length === 0 || !navigator.onLine) return;
    syncing.current = true;
    try {
      for (const p of items) {
        try {
          const res = await estimateMeal(p.photo, p.stats);
          if (res.ok) {
            countScan();
            const meal: Meal = { ...res.estimate, id: p.id, day: p.day, createdAt: p.createdAt, thumb: p.thumb };
            setMeals((ms) => [meal, ...ms].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
          }
          // Unrecognized photos are dropped; there is nothing to save.
          setPending((ps) => ps.filter((x) => x.id !== p.id));
        } catch (e) {
          if (e instanceof OfflineError) break;
        }
      }
    } finally {
      syncing.current = false;
    }
  }, [countScan]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (ready && online) void flush(pending);
  }, [ready, online, pending, flush]);

  const setProfile = useCallback(
    (p: Profile) => {
      setProfileState(p);
      write(K_PROFILE, p);
      if (user) void auth.saveAccountData({ profile: p });
    },
    [user],
  );


  const signUp = useCallback(
    async (email: string, password: string) => {
      const res = await auth.signUp(email, password, { profile: read<Profile | null>(K_PROFILE, null) ?? undefined, scansUsed: 0 });
      if (res.ok && "user" in res) adopt(res.user);
      return res;
    },
    [adopt],
  );
  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await auth.signIn(email, password);
      if (res.ok && "user" in res) adopt(res.user);
      return res;
    },
    [adopt],
  );
  const signOut = useCallback(async () => {
    await auth.signOut();
    adopt(null);
  }, [adopt]);

  const scansLeft = Math.max(0, FREE_SCANS - scansUsed);

  const value = useMemo(
    () => ({
      ready, meals, pending, user, online, addMeal, removeMeal, queuePending,
      profile, setProfile, scansUsed, scansLeft, countScan, signUp, signIn, signOut,
    }),
    [ready, meals, pending, user, online, addMeal, removeMeal, queuePending,
      profile, setProfile, scansUsed, scansLeft, countScan, signUp, signIn, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
