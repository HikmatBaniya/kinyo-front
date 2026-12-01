import { ButtonHTMLAttributes, InputHTMLAttributes } from "react";

export function Button({ className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={`rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50 ${className}`} />;
}

export function Input({ label, className = "", ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-gray-700">{label}</span>
      <input {...p} className={`w-full rounded-md border border-gray-300 bg-white px-3 py-2 ${className}`} />
    </label>
  );
}

export const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-lg border border-gray-200 bg-white p-5 ${className}`}>{children}</div>
);

export const ErrorText = ({ children }: { children?: string }) =>
  children ? <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p> : null;

const badge = { pending: "bg-amber-100 text-amber-800", active: "bg-green-100 text-green-800", suspended: "bg-red-100 text-red-800", draft: "bg-gray-100 text-gray-700", published: "bg-green-100 text-green-800", archived: "bg-gray-200 text-gray-600" } as Record<string, string>;
export const Badge = ({ v }: { v: string }) => <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge[v] ?? "bg-gray-100"}`}>{v}</span>;
