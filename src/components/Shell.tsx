"use client";
import { setToken, useUser } from "@/lib/client";

export default function Shell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
  const user = useUser();
  if (!user) return <p className="p-10 text-gray-500">Loading…</p>;
  return (
    <>
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
          <a href="/" className="text-lg font-bold">Kinyo</a>
          <div className="flex items-center gap-4 text-sm">
            {user.is_platform_admin && <a href="/admin" className="underline">Admin</a>}
            <span className="text-gray-600">{user.full_name}</span>
            <button className="underline" onClick={() => { setToken(null); window.location.href = "/login"; }}>Log out</button>
          </div>
        </div>
        {nav}
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </>
  );
}
