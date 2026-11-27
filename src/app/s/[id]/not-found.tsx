import Link from "next/link";

export const metadata = { title: "Link not available · Charge", robots: { index: false, follow: false } };

export default function SharedGone() {
  return (
    <div className="card mx-auto max-w-xl p-8 text-center">
      <h1 className="h3 mb-3">This link doesn&apos;t work any more</h1>
      <p className="mb-6">It was deleted by the person who shared it, taken down after reports, or the link was copied wrong. Ask them to send it again.</p>
      <Link href="/" className="btn btn-primary">Go to Charge</Link>
    </div>
  );
}
