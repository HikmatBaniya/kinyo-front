/** Admin activity log entries, as /admin/activity returns them, and how to word them. */

export type Activity = {
  id: string; actor_name: string; action: string; target_type: "store" | "plan" | "user" | "settings";
  target_id: string | null; target_label: string; details: Record<string, unknown>; created_at: string;
};

const VERBS: Record<string, string> = {
  "store.approve": "approved store", "store.suspend": "suspended store", "store.reinstate": "reinstated store",
  "store.plan": "changed the plan of", "plan.create": "created plan", "plan.update": "edited plan",
  "user.deactivate": "deactivated", "user.activate": "reactivated", "user.make_admin": "made platform admin:",
  "user.remove_admin": "removed platform admin from", "settings.update": "changed",
};

export const verb = (a: Activity) => VERBS[a.action] ?? a.action;

/** Short extra line, e.g. the new plan or which settings changed. */
export function detail(a: Activity): string {
  const d = a.details;
  if (a.action === "store.plan") return [`now ${d.plan}`, d.expires_at ? `until ${new Date(String(d.expires_at)).toLocaleDateString()}` : ""].filter(Boolean).join(" ");
  if (Array.isArray(d.changed) && d.changed.length) return `changed: ${d.changed.join(", ").replace(/_/g, " ")}`;
  if (typeof d.before === "string") return `was ${d.before}`;
  return "";
}

export const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
