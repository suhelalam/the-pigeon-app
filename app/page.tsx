import { Lexend } from "next/font/google";
import { connection } from "next/server";
import { Suspense } from "react";
import HomeScreen from "@/components/home/home-screen";
import { pageUser } from "@/lib/auth";
import { firstPaint, homeFor } from "@/lib/home/store";
import "./home.css";

// Drawn for easy reading, which matters from across a kitchen.
const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"] });

export default function Home() {
  return <div className={lexend.variable}><Suspense><Live /></Suspense></div>;
}

async function Live() {
  await connection();
  return <HomeScreen {...firstPaint(await homeFor(await pageUser()))} />;
}
