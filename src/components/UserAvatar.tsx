import { User, mediaUrl } from "@/lib/api";

export const initialsOf = (name: string) => name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";

/** The account's photo, or its initials on the brand colour. */
export default function UserAvatar({ user, size = 36, className = "" }: { user: Pick<User, "full_name" | "avatar_url">; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) };
  return user.avatar_url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={mediaUrl(user.avatar_url)} alt="" style={style} className={`shrink-0 rounded-full object-cover ${className}`} />
    : <span style={style} className={`grid shrink-0 place-items-center rounded-full bg-marigold-500 font-extrabold text-ink-950 ${className}`} aria-hidden>{initialsOf(user.full_name)}</span>;
}
