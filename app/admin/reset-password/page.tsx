import Link from "next/link";
import { ActivationForm } from "../activate/activation-form";

export const metadata = { title: "Reset Studio password", referrer: "no-referrer" };

export default function ResetPassword() {
  return (
    <div className="login">
      <Link className="text-link" href="/admin/login">← Back to sign in</Link>
      <p className="eyebrow"><span /> Portfolio Studio</p>
      <h1>Reset password</h1>
      <ActivationForm flow="recovery" />
    </div>
  );
}
