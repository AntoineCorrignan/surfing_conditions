import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";

export default function LoginPage() {
  return (
    <main className="px-4 py-12">
      <AuthForm mode="login" />
      <p className="mt-4 text-center text-sm">
        Pas encore de compte ? <Link className="font-bold text-ocean-700" href="/auth/signup">Inscription</Link>
      </p>
    </main>
  );
}
