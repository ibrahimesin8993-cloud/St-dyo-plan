"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { ACTIVITIES, GOALS } from "@/lib/profile";
import { CLOUD_AUTH } from "@/lib/auth";

export default function AccountPage() {
  const { ready, user, profile, scansLeft, signOut } = useStore();

  return (
    <>
      <header className="page-head">
        <h1 className="title">Account</h1>
      </header>

      {ready && !user && (
        <section className="card account-card">
          <p className="empty-title">You&apos;re not signed in</p>
          <p className="empty-sub">Sign in to save your meals and use them on any device.</p>
          <Link href="/signin" className="btn btn-primary btn-block">
            Sign in
          </Link>
          <Link href={profile ? "/signup" : "/onboarding"} className="btn btn-secondary btn-block">
            Create account
          </Link>
        </section>
      )}

      {ready && user && (
        <section className="card account-card">
          <span className="label">Signed in as</span>
          <p className="account-email">{user.email}</p>
          <p className="empty-sub">
            {scansLeft} free scan{scansLeft === 1 ? "" : "s"} left
          </p>
          <button type="button" className="btn btn-secondary btn-block" onClick={() => void signOut()}>
            Sign out
          </button>
        </section>
      )}

      {ready && profile && (
        <section className="card account-card">
          <div className="row-between">
            <span className="label">Daily target</span>
            <Link href="/onboarding" className="link">
              Change
            </Link>
          </div>
          <p className="account-target">
            {profile.targetKcal.toLocaleString("en-US")} <small>kcal</small>
          </p>
          <p className="empty-sub">
            {GOALS.find((g) => g.id === profile.goal)?.label} · {ACTIVITIES.find((a) => a.id === profile.activity)?.label}
          </p>
        </section>
      )}

      <p className="upgrade-link">
        <Link href="/upgrade" className="link">
          Upgrade
        </Link>
      </p>
      {ready && !CLOUD_AUTH && <p className="demo-note">Demo mode: accounts are kept on this device only.</p>}
    </>
  );
}
