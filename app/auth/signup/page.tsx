import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";

export default function SignupPage() {
  return (
    <main className="px-4 py-12">
      <AuthForm mode="signup" />
      <p className="mt-4 text-center text-sm">
        Déjà inscrit ? <Link className="font-bold text-ocean-700" href="/auth/login">Connexion</Link>
      </p>
    </main>
  );
}
