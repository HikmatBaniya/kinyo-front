import Logo from "@/components/Logo";

const app = process.env.PLATFORM_APP_HOST ?? "app.localhost";
const base = `http://${app}:3000`;

const thread = [
  { me: false, t: "dai yo kurta ko price kati ho?" },
  { me: true, t: "1500, M size matra bhayo" },
  { me: false, t: "L cha? photo pathaidinu" },
  { me: false, t: "mero order ta aaena abhi samma??" },
  { me: true, t: "ek chin, notebook ma herchu…" },
];
const stages = [
  ["Pending", "Order placed, stock reserved the same moment"],
  ["Confirmed", "You check the order and the delivery address"],
  ["Out for delivery", "On its way to your customer"],
  ["Delivered, cash collected", "You record the payment, the order closes"],
];
const ledger = [
  ["Your own address", "A free kinyo address for your shop, or your own domain after a quick DNS check."],
  ["Stock that counts itself", "Every size and colour has its own count. Nobody can order the last piece twice."],
  ["Prices in rupees", "No dollar subscription. Prices, delivery charges and totals are worked out on the server, so they never differ between customers."],
  ["Cash on delivery first", "Built around how your customers already pay. No card details are ever collected."],
  ["Your team, your rules", "Owner, manager and staff roles, so a helper can update stock without touching prices."],
];

export default function Marketing() {
  return (
    <div className="bg-ink-50">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-5 text-sm font-semibold">
          <a href={`${base}/login`} className="text-ink-700 hover:text-ink-900">Log in</a>
          <a href={`${base}/register`} className="rounded-lg bg-ink-900 px-4 py-2 text-white hover:bg-ink-700">Open a store</a>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-24 pt-10 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <h1 className="text-5xl font-extrabold leading-[1.05] sm:text-6xl">Stop selling from the inbox.</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-600">
            Kinyo gives every independent seller in Nepal a real online store: a catalogue that shows what is in stock, orders that get written down, and delivery you collect in cash.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={`${base}/register`} className="rounded-xl bg-marigold-500 px-6 py-3.5 font-bold text-ink-950 hover:bg-marigold-400">Open your store</a>
            <a href="#how" className="rounded-xl border border-ink-200 bg-white px-6 py-3.5 font-semibold hover:bg-ink-100">See how an order works</a>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md" aria-hidden>
          <div className="rounded-3xl bg-ink-900 p-4 shadow-xl">
            <div className="space-y-2.5 rounded-2xl bg-ink-800 p-4">
              {thread.map((m, i) => (
                <div key={i} className={`flex ${m.me ? "justify-end" : ""}`}>
                  <p className="bubble max-w-[80%] rounded-2xl px-3.5 py-2 text-sm" style={{ animationDelay: `${0.3 + i * 0.45}s`, background: m.me ? "#F2A900" : "#2d3370", color: m.me ? "#0f1230" : "#fff" }}>{m.t}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="reveal absolute -bottom-10 -right-2 w-64 rotate-2 rounded-2xl border border-ink-200 bg-white p-4 shadow-2xl sm:-right-8">
            <div className="flex items-center justify-between"><p className="font-display font-extrabold text-magenta-600">Himal Kurta</p><span className="rounded-full bg-leaf-100 px-2 py-0.5 text-xs font-semibold text-leaf-600">In stock</span></div>
            <div className="mt-3 grid grid-cols-4 gap-1.5">{["S", "M", "L", "XL"].map((s, i) => <span key={s} className={`rounded-md border py-1 text-center text-xs font-semibold ${i === 2 ? "border-ink-900 bg-ink-900 text-white" : i === 3 ? "text-ink-300 line-through" : "border-ink-200"}`}>{s}</span>)}</div>
            <p className="tnum mt-3 font-display text-2xl font-bold">Rs. 1,500.00</p>
            <p className="text-xs text-ink-500">Order #1042 · Pending</p>
          </div>
        </div>
      </section>

      <section id="how" className="bg-ink-900 py-24 text-white">
        <div className="mx-auto grid max-w-6xl gap-14 px-6 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="text-4xl font-bold leading-tight">Every order has a place to be.</h2>
            <p className="mt-4 max-w-md text-ink-300">No more “did I reply to that one?” Each order moves through the same four stages, and you and your customer can both see where it stands.</p>
          </div>
          <ol className="relative space-y-7 border-l-2 border-ink-700 pl-8">
            {stages.map(([name, text], i) => (
              <li key={name} className="relative">
                <span className="absolute -left-[43px] grid h-7 w-7 place-items-center rounded-full bg-marigold-500 text-sm font-bold text-ink-950">{i + 1}</span>
                <p className="font-display text-xl font-bold">{name}</p>
                <p className="mt-0.5 text-ink-300">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="max-w-xl text-4xl font-bold leading-tight">What a small shop actually needs</h2>
        <dl className="mt-10 divide-y divide-ink-200 border-y border-ink-200">
          {ledger.map(([k, v]) => (
            <div key={k} className="grid gap-2 py-6 md:grid-cols-[320px_1fr]">
              <dt className="font-display text-xl font-bold">{k}</dt>
              <dd className="max-w-xl text-ink-600">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="px-6 pb-24">
        <div className="mx-auto max-w-6xl rounded-3xl bg-marigold-500 px-8 py-14 text-center">
          <h2 className="text-4xl font-extrabold text-ink-950">Your shop deserves its own address.</h2>
          <a href={`${base}/register`} className="mt-7 inline-block rounded-xl bg-ink-900 px-7 py-3.5 font-bold text-white hover:bg-ink-700">Open your store</a>
        </div>
      </section>
      <footer className="border-t border-ink-200 py-8 text-center text-sm text-ink-500">Kinyo, a multi-tenant store platform for independent sellers. Kathmandu.</footer>
    </div>
  );
}
