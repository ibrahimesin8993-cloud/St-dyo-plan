import Link from "next/link";
export default function Logo({ dark = false }: { dark?: boolean }) {
  return <Link href="/" className="logo" style={dark ? { color: "var(--plum)" } : undefined}>Kuaför<b>Plan</b></Link>;
}
