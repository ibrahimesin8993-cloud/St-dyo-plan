import Link from "next/link";

export default function UpgradePage() {
  return (
    <>
      <header className="page-head">
        <h1 className="title">Upgrade</h1>
      </header>
      <section className="card account-card">
        <p className="empty-title">You&apos;ve used your free scans</p>
        <p className="empty-sub">
          Snapbite Pro gives you unlimited meal scans. Plans are coming very soon.
        </p>
        <Link href="/" className="btn btn-secondary btn-block">
          Back to Today
        </Link>
      </section>
    </>
  );
}
