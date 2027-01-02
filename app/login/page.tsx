import type { Metadata } from "next";
import { Lexend } from "next/font/google";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getUser, transport } from "@/lib/auth";
import { firebaseReady, publicFirebaseConfig } from "@/lib/firebase-admin";
import LoginForm from "@/components/login-form";
import "../home.css";
import "./login.css";

const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"] });

export const metadata: Metadata = { title: "Sign in | The Pigeon App" };

export default function Login() {
  return (
    <div className={lexend.variable}>
      <main className="pg pg-login" data-theme="day">
        <div className="pg-login-card">
          <span className="pg-login-mascot"><span className="pg-sheen" /><Image src="/pigeon-mascot.png" alt="" width={256} height={256} unoptimized priority /></span>
          <Suspense><Panel /></Suspense>
        </div>
      </main>
    </div>
  );
}

async function Panel() {
  const { safe } = await transport();
  if (!firebaseReady()) return <Notice title="Firebase isn’t set up yet">Add the FIREBASE_ settings from the README to .env.local, then restart the app.</Notice>;
  if (!safe) return <Notice title="This connection isn’t private">Others on this network could read your sign-in. Open the panel over https, as the README describes.</Notice>;
  if (await getUser()) redirect("/");
  return <LoginForm config={publicFirebaseConfig()} />;
}

const Notice = ({ title, children }: { title: string; children: string }) => <div className="pg-login-form"><h1>{title}</h1><p>{children}</p></div>;
