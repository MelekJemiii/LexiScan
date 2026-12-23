import Link from 'next/link';

export default function Logo({ href = '/' }: { href?: string }) {
  return <Link href={href} className="logo">Lexi<span>Scan</span></Link>;
}
