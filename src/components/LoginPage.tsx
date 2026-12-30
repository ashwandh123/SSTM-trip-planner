"use client";

import { FormEvent, useState } from "react";
import {
  AlertCircle,
  Link2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import type { AuthUser } from "@/lib/types";

interface LoginPageProps {
  apiBaseUrl: string;
  pendingJoinCode?: string | null;
  onAuthenticated: (user: AuthUser, token: string) => void;
}

export default function LoginPage({
  apiBaseUrl,
  pendingJoinCode,
  onAuthenticated,
}: LoginPageProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login"
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password };

      const response = await fetch(`${apiBaseUrl}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        user?: AuthUser;
        token?: string;
        error?: string;
      };

      if (!response.ok || !data.user || !data.token) {
        setError(data.error || "Authentication failed. Please try again.");
        return;
      }

      setName("");
      setPassword("");
      onAuthenticated(data.user, data.token);
    } catch {
      setError(
        `Could not connect to backend (${apiBaseUrl}). Make sure it is running (cd backend && npm run dev).`
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-transparent px-4 py-10 text-[#182825]">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#c7cfc6] bg-[#f2efe8] shadow-sm md:grid-cols-2">
        {/* Left Feature Panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-[#123333] via-[#1a4946] to-[#286159] p-8 text-white">
          <div>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/sstm-logo.png"
                alt="SSTM logo"
                width={52}
                height={52}
                className="h-13 w-13 shrink-0 rounded-2xl shadow-md"
              />
              <div>
                <h1 className="text-lg font-bold leading-tight text-white">SSTM</h1>
                <p className="text-xs text-[#cfe3dd]">
                  Smart Stay &amp; Travel Mate
                </p>
              </div>
            </div>

            <h2 className="mt-8 text-2xl font-bold leading-snug tracking-tight">
              Plan smarter trips across India and split every rupee privately.
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[#d7e8e3]">
              Sign in to access your AI trip companion, 13 curated destinations
              (including 6 Tamil Nadu gems &amp; Pondicherry), live weather,
              maps, and member-only group expense splitting.
            </p>

            <ul className="mt-6 space-y-3 text-xs text-[#edf5f2]">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#c85a32]" aria-hidden="true" />
                <span>39 verified real stays with exact addresses &amp; OSM maps</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#c85a32]" aria-hidden="true" />
                <span>Private trip groups with invite code or shareable link</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#c85a32]" aria-hidden="true" />
                <span>Only invited group members can see your trip &amp; bills</span>
              </li>
            </ul>
          </div>

          <p className="mt-8 text-[11px] text-[#c7ddd7]">
            100% free stack &bull; No credit card required &bull; Tip: open an
            Incognito window to test two accounts side-by-side.
          </p>
        </div>

        {/* Right Auth Form Panel */}
        <div className="flex flex-col justify-center p-7 sm:p-9">
          {pendingJoinCode && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#9ab5ad] bg-[#d6e6e1] px-3.5 py-2.5 text-xs text-[#143b3b]">
              <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c85a32]" aria-hidden="true" />
              <span>
                Sign in or create an account to join trip group{" "}
                <strong className="font-mono">{pendingJoinCode}</strong>.
              </span>
            </div>
          )}

          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#182825]">
              {mode === "login" ? "Sign in to continue" : "Create your account"}
            </h2>
            <p className="mt-1 text-xs text-[#576d67]">
              {mode === "login"
                ? "Enter your email and password to open SSTM."
                : "Takes 10 seconds — stored locally with hashed passwords."}
            </p>
          </div>

          {/* Toggle Tabs */}
          <div className="mt-5 grid grid-cols-2 rounded-xl bg-[#e3e9e4] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-[#1b4d4d] text-white shadow-xs"
                  : "text-[#576d67]"
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === "signup"
                  ? "bg-[#1b4d4d] text-white shadow-xs"
                  : "text-[#576d67]"
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === "signup" && (
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[#3a524c]">
                  Full Name
                </span>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#576d67]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Kumar"
                    className="h-10 w-full rounded-xl border border-[#c7cfc6] bg-[#e7e2d7] pl-9 pr-3 text-xs text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
                  />
                </div>
              </label>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[#3a524c]">
                Email Address
              </span>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#576d67]"
                  aria-hidden="true"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-xl border border-[#c7cfc6] bg-[#e7e2d7] pl-9 pr-3 text-xs text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[#3a524c]">
                Password
              </span>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#576d67]"
                  aria-hidden="true"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="h-10 w-full rounded-xl border border-[#c7cfc6] bg-[#e7e2d7] pl-9 pr-3 text-xs text-[#182825] focus:border-[#1b4d4d] focus:bg-[#e3e9e4] focus:outline-none focus:ring-2 focus:ring-[#1b4d4d]/20"
                />
              </div>
            </label>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-100 px-3 py-2 text-xs text-red-800"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#1b4d4d] py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#143b3b] disabled:opacity-50"
            >
              {submitting
                ? "Please wait..."
                : mode === "login"
                ? "Log In to SSTM"
                : "Create Account & Open App"}
            </button>
          </form>

          <p className="mt-5 text-center text-[10px] leading-relaxed text-[#576d67]">
            Local demo auth secured with salted <code>scrypt</code> password
            hashing on your Express backend. Sessions persist across restarts.
          </p>
        </div>
      </div>
    </div>
  );
}
