import { connection } from "next/server";
import { Suspense } from "react";
import PigeonApp, { type Page } from "@/components/pigeon-app";
import { pageUser } from "@/lib/auth";
import { firstPaint, homeFor } from "@/lib/home/store";

const PAGES: Page[] = ["Devices", "Kitchen", "Calendar", "Routines", "Settings"];

export default function Manage({ searchParams }: PageProps<"/manage">) {
  return <Suspense><Live searchParams={searchParams} /></Suspense>;
}

async function Live({ searchParams }: Pick<PageProps<"/manage">, "searchParams">) {
  await connection();
  const { page } = await searchParams;
  const user = await pageUser();
  return <PigeonApp {...firstPaint(await homeFor(user))} account={{ name: user.name, email: user.email }} startPage={PAGES.find(p => p === page) ?? "Devices"} />;
}
