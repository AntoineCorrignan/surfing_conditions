import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";

export default async function LoginPage({ searchParams }: { searchParams?: Promise<{ reason?: string }> }) {
  const params = await searchParams;
  const message = params?.reason === "timeout" ? "Votre session a expiré après 20 minutes d’inactivité." : null;

  return (
    <main className="px-4 py-12">
      <AuthForm mode="login" initialMessage={message} />
      <p className="mt-4 text-center text-sm">
        Pas encore de compte ? <Link className="font-bold text-ocean-700" href="/auth/signup">Inscription</Link>
      </p>
    </main>
  );
}
