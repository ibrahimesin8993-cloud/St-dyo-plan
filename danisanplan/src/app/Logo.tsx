import Link from "next/link";
export default function Logo({ dark = false }: { dark?: boolean }) {
  return <Link href="/" className="logo" style={dark ? { color: "var(--plum)" } : undefined}>Danışan<b>Plan</b></Link>;
}
