"use client";
import Link from "next/link";

export default function StudioError({ reset }: { reset: () => void }) {
  return <div className="login">
    <Link className="text-link" href="/">← Back to portfolio</Link>
    <h1>Studio is unavailable.</h1>
    <p>Your existing content has not been changed. The draft could not be loaded. Check the database connection before making further edits.</p>
    <div className="hero-actions"><button type="button" className="button primary" onClick={reset}>Try again</button><Link className="button" href="/admin/login">Back to sign in</Link></div>
  </div>;
}
