import Link from "next/link";
import { ActivationForm } from "./activation-form";

export const metadata = { title: "Activate Studio", referrer: "no-referrer" };

export default function Activate() {
  return (
    <div className="login">
      <Link className="text-link" href="/admin/login">← Back to sign in</Link>
      <p className="eyebrow"><span /> Owner invitation</p>
      <h1>Activate Studio</h1>
      <ActivationForm />
    </div>
  );
}
