"use client";

import { FirebaseError, getApps, initializeApp } from "firebase/app";
import {
  browserPopupRedirectResolver, connectAuthEmulator, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, initializeAuth, inMemoryPersistence,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type User,
} from "firebase/auth";
import { useState } from "react";
import type { PublicFirebaseConfig } from "@/lib/firebase-admin";

/** Sign-in lives in memory only. Once the server has set its cookie, nothing is left in the browser for a script to steal. */
function firebaseAuth({ emulator, ...config }: PublicFirebaseConfig) {
  const [existing] = getApps();
  if (existing) return getAuth(existing);
  const auth = initializeAuth(initializeApp(config), { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  if (emulator) connectAuthEmulator(auth, `http://${emulator}`, { disableWarnings: true });
  return auth;
}

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "That email and password don’t match.",
  "auth/wrong-password": "That email and password don’t match.",
  "auth/user-not-found": "That email and password don’t match.",
  "auth/email-already-in-use": "Couldn’t create that account. Try signing in or resetting the password.",
  "auth/weak-password": "Choose a longer password.",
  "auth/password-does-not-meet-requirements": "Choose a stronger password.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes.",
  "auth/network-request-failed": "Can’t reach Google. Check the internet connection.",
  "auth/popup-blocked": "The browser blocked Google’s window. Allow pop-ups and try again.",
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/unauthorized-domain": "Add this address to Authorized domains in Firebase to use Google here.",
  "auth/operation-not-allowed": "Turn on this sign-in method in Firebase first.",
};

export default function LoginForm({ config }: { config: PublicFirebaseConfig }) {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ text: "", good: false });

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setStatus({ text: "", good: false });
    try {
      await work();
    } catch (error) {
      setStatus({ text: error instanceof FirebaseError ? MESSAGES[error.code] ?? "Sign-in failed. Try again." : (error as Error).message, good: false });
    }
    setBusy(false);
  };

  const enter = async (user: User) => {
    const auth = firebaseAuth(config);
    try {
      if (!user.emailVerified) {
        await sendEmailVerification(user);
        setCreating(false);
        setPassword("");
        setStatus({ text: "Check your email and open the link, then sign in here.", good: true });
        return;
      }
      const response = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: await user.getIdToken(true) }) });
      if (!response.ok) throw new Error((await response.json()).message);
    } finally {
      await signOut(auth);
    }
    window.location.replace("/");
    await new Promise(() => {}); // stay busy until the page changes
  };

  const submit = () => attempt(async () => {
    const auth = firebaseAuth(config);
    const result = creating ? await createUserWithEmailAndPassword(auth, email, password) : await signInWithEmailAndPassword(auth, email, password);
    await enter(result.user);
  });
  const google = () => attempt(async () => enter((await signInWithPopup(firebaseAuth(config), new GoogleAuthProvider())).user));
  const reset = () => attempt(async () => {
    if (!email) throw new Error("Type your email first.");
    // Same answer either way, so this can't be used to find out who has an account.
    await sendPasswordResetEmail(firebaseAuth(config), email).catch(error => { if (error.code !== "auth/user-not-found") throw error; });
    setStatus({ text: "If that address has an account, a reset link is on its way.", good: true });
  });

  return (
    <form className="pg-login-form" onSubmit={e => { e.preventDefault(); void submit(); }}>
      <h1>{creating ? "Create your home" : "Welcome home"}</h1>
      <button type="button" disabled={busy} onClick={google}>Continue with Google</button>
      <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" required minLength={creating ? 10 : undefined} autoComplete={creating ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} /></label>
      <p role="status" data-good={status.good}>{status.text}</p>
      <button className="pg-login-main" disabled={busy}>{busy ? "One moment…" : creating ? "Create account" : "Sign in"}</button>
      <button type="button" className="pg-login-link" disabled={busy} onClick={() => { setCreating(!creating); setStatus({ text: "", good: false }); }}>{creating ? "I already have an account" : "Create an account"}</button>
      {!creating && <button type="button" className="pg-login-link" disabled={busy} onClick={reset}>Forgot password</button>}
    </form>
  );
}
