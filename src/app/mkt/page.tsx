import Logo from "@/components/Logo";
import Nav, { Arrow } from "@/components/marketing/Nav";
import RevealOnScroll from "@/components/marketing/Reveal";
import { appUrl } from "@/lib/routes";

const base = appUrl();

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

const steps = [
  { n: "01", t: "Open your store", d: "Register, pick a shop name and get your own kinyo address in a minute.", c: "bg-marigold-100 border-marigold-400/40", dot: "bg-marigold-500" },
  { n: "02", t: "Add your products", d: "Photos, prices in rupees, and a stock count for every size and colour.", c: "bg-magenta-100 border-magenta-600/15", dot: "bg-magenta-600" },
  { n: "03", t: "Share one link", d: "Put your store address in your bio and your messages instead of answering every price question.", c: "bg-leaf-100 border-leaf-600/15", dot: "bg-leaf-600" },
  { n: "04", t: "Take real orders", d: "Customers order, stock updates itself, and every order shows up in your dashboard.", c: "bg-ink-100 border-ink-300/60", dot: "bg-ink-700" },
];

const categories = ["Kurta & suruwal", "Pashmina", "Dhaka topi", "Thangka art", "Ilam tea", "Handmade jewellery", "Sneakers", "Skincare", "Books", "Home décor", "Felt crafts", "Momo masala"];

const compare = [
  ["Price questions", "Answered one DM at a time", "On every product page"],
  ["Stock", "Kept in your head", "Counted per size and colour"],
  ["Orders", "Scattered across chats and a notebook", "One list, four clear stages"],
  ["Totals", "Worked out by hand", "Calculated on the server, every time"],
  ["Order status", "“Mero order kaha pugyo?”", "Customers track it themselves"],
  ["Helpers", "Share your phone", "Their own login with limited access"],
];

const faqs = [
  ["Do my customers need to pay online?", "No. Kinyo is built around cash on delivery, which is how most of your customers already pay. No card details are ever collected."],
  ["Is the subscription charged in dollars?", "No. There is no dollar subscription. Your prices, delivery charges and totals are all in rupees."],
  ["Can I use my own domain?", "Yes. Every store gets a free kinyo address, and you can connect your own domain after a quick DNS check."],
  ["What if two people order the last piece?", "They can't. Stock is reserved the moment an order is placed, so the last piece can only be sold once."],
  ["Can someone help me run the shop?", "Yes. Add teammates as managers or staff. Staff can update stock and orders without touching your prices."],
  ["How do customers know where their order is?", "Every order has a tracking page, so customers can check its stage themselves instead of messaging you."],
];

export default function Marketing() {
  return (
    <div id="top" className="relative overflow-x-clip bg-ink-50">
      <RevealOnScroll />
      <div className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-[900px]" aria-hidden />
      <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-marigold-400/20 blur-[120px]" aria-hidden />

      <Nav base={base} />

      {/* ---------------- HERO ---------------- */}
      <section className="relative mx-auto max-w-6xl px-6 pb-10 pt-14 text-center sm:pt-20">
        <a href="#how" data-reveal className="inline-flex items-center gap-2 rounded-full border border-ink-200 bg-white/80 py-1 pl-1 pr-3 text-xs font-semibold text-ink-600 shadow-sm backdrop-blur hover:border-ink-300">
          <span className="rounded-full bg-ink-900 px-2 py-0.5 text-[10px] uppercase tracking-wider text-marigold-400">New</span>
          Online stores for independent sellers in Nepal
          <Arrow className="text-ink-400" />
        </a>

        <h1 data-reveal style={{ ["--d" as string]: ".08s" }} className="mx-auto mt-7 max-w-4xl text-[2.6rem] font-extrabold leading-[1.02] sm:text-6xl lg:text-7xl">
          Stop selling from the{" "}
          <span className="whitespace-nowrap">
            <span className="mr-2 inline-grid align-[0.05em] h-[0.95em] w-[0.95em] -rotate-6 place-items-center rounded-[0.24em] bg-ink-900 text-[0.5em] shadow-lg" aria-hidden>
              <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="#F2A900" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
            </span>
            inbox.
          </span>
          <span className="mt-2 block text-ink-900">
            Start selling from{" "}
            <span className="relative whitespace-nowrap">
              <span className="relative z-10">your store.</span>
              <svg className="absolute -bottom-1 left-0 z-0 h-[0.38em] w-full" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden>
                <path d="M3 14C60 5 160 3 297 10" stroke="#F2A900" strokeWidth="9" strokeLinecap="round" fill="none" />
              </svg>
            </span>
          </span>
        </h1>

        <p data-reveal style={{ ["--d" as string]: ".16s" }} className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-ink-600">
          Kinyo gives every independent seller in Nepal a real online store: a catalogue that shows what is in stock, orders that get written down, and delivery you collect in cash.
        </p>

        <div data-reveal style={{ ["--d" as string]: ".24s" }} className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href={`${base}/register`} className="group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-marigold-500 py-2 pl-6 pr-2 font-bold text-ink-950 shadow-[0_12px_30px_-10px_rgba(242,169,0,0.7)] transition hover:bg-marigold-400 sm:w-auto">
            Open your store — it&apos;s free
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink-900 text-white transition-transform group-hover:translate-x-0.5"><Arrow /></span>
          </a>
          <a href="#orders" className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-ink-200 bg-white px-6 py-4 font-semibold transition hover:border-ink-300 hover:bg-ink-50 sm:w-auto">
            See how an order works
          </a>
        </div>

        <ul data-reveal style={{ ["--d" as string]: ".32s" }} className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-ink-500">
          {["No card needed", "Prices in rupees", "Cash on delivery built in"].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5"><Check /> {t}</li>
          ))}
        </ul>
      </section>

      {/* ---------------- HERO VISUAL ---------------- */}
      <section className="relative mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div data-reveal style={{ ["--d" as string]: ".4s" }} className="relative grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          {/* Browser storefront */}
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-ink-900 via-ink-800 to-ink-700 p-4 sm:p-8">
            <div className="bg-grid-dark absolute inset-0 opacity-60" aria-hidden />
            <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-marigold-500/25 blur-3xl" aria-hidden />
            <div className="relative overflow-hidden rounded-2xl bg-white shadow-2xl" aria-hidden>
              <div className="flex items-center gap-3 border-b border-ink-100 bg-ink-50 px-4 py-2.5">
                <div className="flex gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#ff6159]" /><i className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" /><i className="h-2.5 w-2.5 rounded-full bg-[#28c941]" /></div>
                <div className="flex flex-1 items-center gap-1.5 truncate rounded-lg bg-white px-3 py-1 text-left text-[11px] text-ink-500 ring-1 ring-ink-100">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                  himal-kurta.kinyo.app
                </div>
              </div>
              <div className="p-4 text-left sm:p-5">
                <div className="flex items-center justify-between">
                  <p className="font-display text-lg font-extrabold text-magenta-600">Himal Kurta</p>
                  <div className="flex items-center gap-3 text-[11px] font-medium text-ink-500"><span className="hidden sm:inline">Shop</span><span className="hidden sm:inline">Track order</span><span className="rounded-full bg-ink-900 px-2.5 py-1 text-white">Cart · 2</span></div>
                </div>
                <div className="mt-4 grid grid-cols-[1.4fr_1fr] gap-3">
                  <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-magenta-100 to-marigold-100 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-magenta-600">Dashain edit</p>
                    <p className="mt-1 font-display text-xl font-extrabold leading-tight sm:text-2xl">Festive kurtas<br />from Rs. 1,200</p>
                    <span className="mt-3 inline-block rounded-md bg-ink-900 px-2.5 py-1 text-[10px] font-semibold text-white">Shop now</span>
                    <div className="absolute -bottom-6 -right-4 h-24 w-24 rounded-full bg-magenta-600/15" />
                    <div className="absolute -bottom-2 right-6 h-14 w-10 rounded-t-full bg-magenta-600/70" />
                  </div>
                  <div className="grid gap-3">
                    <div className="rounded-xl bg-leaf-100 p-3"><p className="text-[10px] font-semibold text-leaf-600">In stock</p><p className="font-display text-sm font-bold">Pashmina shawl</p></div>
                    <div className="rounded-xl bg-ink-100 p-3"><p className="text-[10px] font-semibold text-ink-500">New</p><p className="font-display text-sm font-bold">Dhaka topi</p></div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2.5">
                  {[["#fde3ee", "Rs. 1,500"], ["#fff1cc", "Rs. 2,200"], ["#dcf3e7", "Rs. 850"], ["#ecedf4", "Rs. 3,400"]].map(([bg, p], i) => (
                    <div key={i} className={i === 3 ? "hidden sm:block" : ""}>
                      <div className="aspect-square rounded-lg" style={{ background: bg }} />
                      <div className="mt-1.5 h-1.5 w-3/4 rounded bg-ink-100" />
                      <p className="tnum mt-1 text-[11px] font-bold">{p}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Floating order card (from the original hero) */}
            <div className="floaty absolute bottom-6 right-6 hidden w-60 rounded-2xl border border-ink-200 bg-white p-4 text-left shadow-2xl sm:block" style={{ ["--r" as string]: "2deg" }} aria-hidden>
              <div className="flex items-center justify-between"><p className="font-display font-extrabold text-magenta-600">Himal Kurta</p><span className="rounded-full bg-leaf-100 px-2 py-0.5 text-xs font-semibold text-leaf-600">In stock</span></div>
              <div className="mt-3 grid grid-cols-4 gap-1.5">{["S", "M", "L", "XL"].map((s, i) => <span key={s} className={`rounded-md border py-1 text-center text-xs font-semibold ${i === 2 ? "border-ink-900 bg-ink-900 text-white" : i === 3 ? "text-ink-300 line-through" : "border-ink-200"}`}>{s}</span>)}</div>
              <p className="tnum mt-3 font-display text-2xl font-bold">Rs. 1,500.00</p>
              <p className="flex items-center gap-1.5 text-xs text-ink-500"><span className="pulse-dot h-1.5 w-1.5 rounded-full bg-leaf-600" />Order #1042 · Pending</p>
            </div>
          </div>

          {/* Phone: the inbox it replaces */}
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-marigold-100 via-white to-magenta-100 p-6 sm:p-8">
            <p className="text-left text-xs font-bold uppercase tracking-widest text-ink-500">Before kinyo</p>
            <div className="relative mx-auto mt-4 w-full max-w-[290px] rounded-[2.2rem] bg-ink-950 p-2.5 shadow-2xl" aria-hidden>
              <div className="absolute left-1/2 top-3.5 z-10 h-4 w-20 -translate-x-1/2 rounded-full bg-black" />
              <div className="overflow-hidden rounded-[1.8rem] bg-ink-800">
                <div className="flex items-center gap-2 border-b border-white/5 px-4 pb-3 pt-9">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-magenta-600 text-[11px] font-bold text-white">S</span>
                  <div className="text-left"><p className="text-xs font-semibold text-white">Sita · customer</p><p className="text-[10px] text-ink-400">online</p></div>
                </div>
                <div className="space-y-2 p-3.5 text-left">
                  {thread.map((m, i) => (
                    <div key={i} className={`flex ${m.me ? "justify-end" : ""}`}>
                      <p className="bubble max-w-[82%] rounded-2xl px-3 py-1.5 text-[13px]" style={{ animationDelay: `${0.6 + i * 0.45}s`, background: m.me ? "#F2A900" : "#2d3370", color: m.me ? "#0f1230" : "#fff" }}>{m.t}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-5 text-left text-sm text-ink-600">Every price question, every “L cha?”, every lost order — answered by hand.</p>
          </div>
        </div>
      </section>

      {/* ---------------- CATEGORY MARQUEE ---------------- */}
      <section className="border-y border-ink-200/70 bg-white py-8">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-ink-400">Made for shops that sell</p>
        <div className="marquee-wrap relative mt-5 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_10%,#000_90%,transparent)]">
          <div className="marquee flex w-max gap-3">
            {[...categories, ...categories].map((c, i) => (
              <span key={i} className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-ink-200 bg-ink-50 px-4 py-2 text-sm font-medium text-ink-700">
                <span className={`h-1.5 w-1.5 rounded-full ${["bg-marigold-500", "bg-magenta-600", "bg-leaf-600", "bg-ink-700"][i % 4]}`} />{c}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- FEATURES ---------------- */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-24 sm:py-28">
        <SectionHead eyebrow="Features" title="What a small shop actually needs" text="Nothing you'll never use. Everything a shop that sells on Instagram, TikTok and Messenger has been doing by hand." />

        <div className="mt-14 grid gap-4 md:grid-cols-6">
          <Feature cls="md:col-span-4" d=".0s" title="Your own address" text="A free kinyo address for your shop, or your own domain after a quick DNS check.">
            <div className="mt-6 space-y-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 font-mono text-sm"><span className="text-ink-400">https://</span><span className="font-semibold text-ink-900">himal-kurta</span><span className="text-ink-400">.kinyo.app</span><span className="ml-auto rounded-full bg-leaf-100 px-2 py-0.5 font-sans text-xs font-semibold text-leaf-600">Live</span></div>
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-ink-300 px-4 py-3 font-mono text-sm"><span className="text-ink-400">https://</span><span className="font-semibold text-ink-900">himalkurta.com</span><span className="ml-auto rounded-full bg-marigold-100 px-2 py-0.5 font-sans text-xs font-semibold text-marigold-600">DNS check</span></div>
            </div>
          </Feature>

          <Feature cls="md:col-span-2" d=".08s" title="Stock that counts itself" text="Every size and colour has its own count. Nobody can order the last piece twice.">
            <div className="mt-6 grid grid-cols-4 gap-1.5">
              {[["S", 4], ["M", 2], ["L", 1], ["XL", 0]].map(([s, n]) => (
                <div key={s} className={`rounded-lg border p-2 text-center ${n === 0 ? "border-ink-100 text-ink-300" : "border-ink-200"}`}>
                  <p className="text-xs font-bold">{s}</p><p className={`tnum text-[11px] ${n === 1 ? "font-bold text-magenta-600" : ""}`}>{n === 0 ? "—" : `${n} left`}</p>
                </div>
              ))}
            </div>
          </Feature>

          <Feature cls="md:col-span-2" d=".0s" title="Prices in rupees" text="No dollar subscription. Prices, delivery charges and totals are worked out on the server, so they never differ between customers.">
            <div className="tnum mt-6 space-y-1.5 rounded-xl bg-ink-50 p-4 text-sm">
              <p className="flex justify-between text-ink-600"><span>Kurta × 2</span><span>Rs. 3,000</span></p>
              <p className="flex justify-between text-ink-600"><span>Delivery</span><span>Rs. 100</span></p>
              <p className="flex justify-between border-t border-ink-200 pt-1.5 font-bold"><span>Total</span><span>Rs. 3,100</span></p>
            </div>
          </Feature>

          <Feature cls="md:col-span-2" d=".08s" title="Cash on delivery first" text="Built around how your customers already pay. No card details are ever collected.">
            <div className="mt-6 flex items-center gap-3 rounded-xl bg-leaf-100 p-4">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-leaf-600 text-white"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></svg></span>
              <div><p className="text-sm font-bold text-leaf-600">Cash collected</p><p className="text-xs text-ink-600">Order #1042 closed</p></div>
            </div>
          </Feature>

          <Feature cls="md:col-span-2" d=".16s" title="Your team, your rules" text="Owner, manager and staff roles, so a helper can update stock without touching prices.">
            <div className="mt-6 flex flex-wrap gap-2">
              {[["Owner", "bg-ink-900 text-white"], ["Manager", "bg-marigold-100 text-marigold-600"], ["Staff", "bg-magenta-100 text-magenta-600"]].map(([r, c]) => <span key={r} className={`rounded-full px-3 py-1.5 text-xs font-bold ${c}`}>{r}</span>)}
            </div>
          </Feature>

          <Feature cls="md:col-span-6" d=".0s" title="See what's actually selling" text="Store visits, orders and best sellers in your dashboard, so you know what to restock before Dashain, not after.">
            <div className="mt-6 flex h-28 items-end gap-2 sm:gap-3" aria-hidden>
              {[30, 45, 38, 60, 52, 74, 66, 88, 70, 95, 82, 100].map((h, i) => (
                <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-ink-200 to-ink-300 transition-colors hover:from-marigold-500 hover:to-marigold-400" style={{ height: `${h}%` }} />
              ))}
            </div>
          </Feature>
        </div>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section id="how" className="relative bg-white py-24 sm:py-28">
        <div className="mx-auto grid max-w-6xl gap-14 px-6 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
          <div className="lg:sticky lg:top-32 lg:self-start" data-reveal>
            <p className="text-sm font-bold uppercase tracking-widest text-marigold-600">How it works</p>
            <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Step up, stand out, sell properly.</h2>
            <p className="mt-5 max-w-md text-lg text-ink-600">From your first product to your first delivered order in an afternoon. No developer, no dollar card, no notebook.</p>
            <a href={`${base}/register`} className="group mt-8 inline-flex items-center gap-2 rounded-xl bg-ink-900 px-5 py-3 font-semibold text-white transition hover:bg-ink-700">
              Open your store <Arrow className="transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
          <ol className="relative space-y-4">
            <span className="absolute bottom-8 left-[27px] top-8 w-px bg-gradient-to-b from-marigold-400 via-magenta-600/40 to-ink-300 sm:left-[31px]" aria-hidden />
            {steps.map((s, i) => (
              <li key={s.n} data-reveal style={{ ["--d" as string]: `${i * 0.08}s` }} className="relative flex gap-5">
                <span className="relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-ink-200 bg-white font-display text-lg font-extrabold shadow-sm sm:h-16 sm:w-16">
                  {s.n}
                  <i className={`absolute -right-1 -top-1 h-3 w-3 rounded-full ring-2 ring-white ${s.dot}`} />
                </span>
                <div className={`lift flex-1 rounded-2xl border p-6 ${s.c}`}>
                  <h3 className="text-xl font-bold">{s.t}</h3>
                  <p className="mt-1.5 text-ink-600">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- ORDER LIFECYCLE ---------------- */}
      <section id="orders" className="relative overflow-hidden bg-ink-900 py-24 text-white sm:py-28">
        <div className="bg-grid-dark absolute inset-0" aria-hidden />
        <div className="absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-marigold-500/15 blur-[100px]" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-6 lg:grid-cols-2">
          <div data-reveal>
            <p className="text-sm font-bold uppercase tracking-widest text-marigold-400">Orders</p>
            <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Every order has a place to be.</h2>
            <p className="mt-5 max-w-md text-lg text-ink-300">No more “did I reply to that one?” Each order moves through the same four stages, and you and your customer can both see where it stands.</p>

            <ol className="mt-10 space-y-1">
              {stages.map(([name, text], i) => (
                <li key={name} data-reveal style={{ ["--d" as string]: `${0.1 + i * 0.1}s` }} className="group relative flex gap-4 rounded-2xl p-3 transition-colors hover:bg-white/5">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold ${i === 3 ? "bg-leaf-600 text-white" : "bg-marigold-500 text-ink-950"}`}>
                    {i === 3 ? <Check white /> : i + 1}
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold">{name}</p>
                    <p className="text-sm text-ink-300">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* tracking card */}
          <div data-reveal style={{ ["--d" as string]: ".15s" }} className="relative mx-auto w-full max-w-md" aria-hidden>
            <div className="rounded-3xl border border-white/10 bg-white/5 p-3 backdrop-blur">
              <div className="rounded-2xl bg-white p-6 text-ink-900 shadow-2xl">
                <div className="flex items-start justify-between">
                  <div><p className="text-xs font-semibold uppercase tracking-wider text-ink-400">Track your order</p><p className="tnum mt-1 font-display text-2xl font-extrabold">#1042</p></div>
                  <span className="rounded-full bg-marigold-100 px-3 py-1 text-xs font-bold text-marigold-600">Out for delivery</span>
                </div>
                <div className="mt-6 flex items-center gap-3 rounded-xl bg-ink-50 p-3">
                  <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-magenta-100 to-marigold-100" />
                  <div className="flex-1"><p className="text-sm font-bold">Himal Kurta · L</p><p className="text-xs text-ink-500">Qty 1 · Cash on delivery</p></div>
                  <p className="tnum text-sm font-bold">Rs. 1,600</p>
                </div>
                <ol className="mt-6 space-y-4">
                  {stages.map(([name], i) => (
                    <li key={name} className="flex items-center gap-3 text-sm">
                      <span className={`grid h-6 w-6 place-items-center rounded-full ${i < 2 ? "bg-leaf-600 text-white" : i === 2 ? "bg-marigold-500 ring-4 ring-marigold-100" : "border-2 border-ink-200"}`}>{i < 2 && <Check white small />}</span>
                      <span className={i <= 2 ? "font-semibold" : "text-ink-400"}>{name}</span>
                      {i === 2 && <span className="ml-auto text-xs text-ink-400">Today</span>}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
            <div className="floaty absolute -left-6 -top-6 hidden rounded-2xl bg-marigold-500 px-4 py-3 text-ink-950 shadow-xl sm:block" style={{ ["--r" as string]: "-4deg" }}>
              <p className="text-xs font-semibold">Stock reserved</p><p className="font-display font-extrabold">L · 0 left</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- FACTS ---------------- */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-ink-200 bg-ink-200 lg:grid-cols-4">
          {[["Rs. 0", "charged in dollars"], ["4", "clear stages for every order"], ["3", "team roles: owner, manager, staff"], ["1", "link to share instead of a hundred DMs"]].map(([n, l], i) => (
            <div key={l} data-reveal style={{ ["--d" as string]: `${i * 0.07}s` }} className="bg-white p-6 sm:p-8">
              <p className="tnum font-display text-4xl font-extrabold sm:text-5xl">{n}</p>
              <p className="mt-2 text-sm text-ink-500">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- COMPARE ---------------- */}
      <section id="compare" className="mx-auto max-w-6xl px-6 pb-24 sm:pb-28">
        <SectionHead eyebrow="Inbox vs. kinyo" title="The same shop, without the chaos" text="You already have customers. Kinyo just gives their orders somewhere to go." />
        <div data-reveal className="mt-12 overflow-hidden rounded-3xl border border-ink-200 bg-white">
          <div className="grid grid-cols-[1fr_1fr] border-b border-ink-200 bg-ink-50 text-sm font-bold sm:grid-cols-[0.8fr_1fr_1fr]">
            <span className="hidden p-4 text-ink-500 sm:block sm:px-6"> </span>
            <span className="p-4 text-ink-500 sm:px-6">Selling from the inbox</span>
            <span className="flex items-center gap-2 bg-marigold-100/60 p-4 sm:px-6"><Logo className="!text-base" /></span>
          </div>
          {compare.map(([k, a, b]) => (
            <div key={k} className="grid grid-cols-[1fr_1fr] border-b border-ink-100 text-sm last:border-0 sm:grid-cols-[0.8fr_1fr_1fr]">
              <span className="col-span-2 px-4 pt-4 font-display font-bold sm:col-span-1 sm:p-4 sm:px-6">{k}</span>
              <span className="flex items-start gap-2 p-4 text-ink-500 sm:px-6"><Cross /> {a}</span>
              <span className="flex items-start gap-2 bg-marigold-100/30 p-4 font-medium sm:px-6"><Check /> {b}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- FAQ ---------------- */}
      <section id="faq" className="border-t border-ink-200/70 bg-white py-24 sm:py-28">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-[1fr_1.6fr]">
          <div data-reveal>
            <p className="text-sm font-bold uppercase tracking-widest text-marigold-600">FAQ</p>
            <h2 className="mt-3 text-4xl font-bold leading-tight">Questions sellers ask us</h2>
            <p className="mt-4 text-ink-600">Still unsure? Open a store and look around — it costs nothing to try.</p>
          </div>
          <div className="divide-y divide-ink-200 border-y border-ink-200">
            {faqs.map(([q, a], i) => (
              <details key={q} data-reveal style={{ ["--d" as string]: `${i * 0.05}s` }} className="group py-5" open={i === 0}>
                <summary className="flex items-center justify-between gap-6 font-display text-lg font-bold">
                  {q}
                  <span className="faq-plus grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ink-200 text-ink-600 transition-transform duration-300 group-hover:border-ink-400">
                    <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 1v10M1 6h10" /></svg>
                  </span>
                </summary>
                <p className="mt-3 max-w-xl pr-12 text-ink-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="px-4 py-20 sm:px-6">
        <div data-reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-marigold-500 px-8 py-16 text-center sm:py-20">
          <div className="absolute inset-0 opacity-[0.12] [background-image:radial-gradient(#14183a_1.2px,transparent_1.2px)] [background-size:18px_18px]" aria-hidden />
          <div className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-marigold-400 blur-2xl" aria-hidden />
          <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-[#ffd36b] blur-2xl" aria-hidden />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-4xl font-extrabold leading-tight text-ink-950 sm:text-5xl">Your shop deserves its own address.</h2>
            <p className="mx-auto mt-4 max-w-lg text-lg text-ink-800">Open your store today. Share one link tomorrow. Stop answering “price kati ho?” forever.</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a href={`${base}/register`} className="group inline-flex items-center gap-2 rounded-xl bg-ink-900 px-7 py-4 font-bold text-white transition hover:bg-ink-700">
                Open your store <Arrow className="transition-transform group-hover:translate-x-0.5" />
              </a>
              <a href={`${base}/login`} className="rounded-xl border border-ink-900/20 px-7 py-4 font-semibold text-ink-950 transition hover:bg-ink-900/5">I already have one</a>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- FOOTER ---------------- */}
      <footer className="bg-ink-950 text-ink-300">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">A multi-tenant store platform for independent sellers. Your own online store, without the monthly bill in dollars.</p>          </div>
          <FooterCol title="Product" links={[["Features", "#features"], ["How it works", "#how"], ["Orders", "#orders"], ["Inbox vs. kinyo", "#compare"]]} />
          <FooterCol title="Sellers" links={[["Open a store", `${base}/register`], ["Log in", `${base}/login`], ["FAQ", "#faq"]]} />
          <FooterCol title="Built for" links={[["Cash on delivery", "#faq"], ["Rupee pricing", "#features"], ["Small teams", "#features"]]} />
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 py-6 text-xs text-ink-400 sm:flex-row">
            <p>© {new Date().getFullYear()} Kinyo. Kathmandu, Nepal.</p>
            <div className="flex items-center gap-5">
              <a href="/privacy" className="hover:text-white">Privacy Policy</a>
              <a href="/terms" className="hover:text-white">Terms of Service</a>
              <a href="#top" className="hover:text-white">Back to top ↑</a>
            </div>
          </div>
        </div>
      </footer>
      <script
          src="https://resolveai.verboid.com/widget.js"
          data-key="wk_10LqkiTdpaq_YSKE8GpuXDwI"
          async
        ></script>
    </div>
  );
}

function SectionHead({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <div data-reveal className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-marigold-600">{eyebrow}</p>
      <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">{title}</h2>
      <p className="mt-4 text-lg text-ink-600">{text}</p>
    </div>
  );
}

function Feature({ cls, d, title, text, children }: { cls: string; d: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <div data-reveal style={{ ["--d" as string]: d }} className={`lift rounded-3xl border border-ink-200 bg-white p-7 hover:border-ink-300 ${cls}`}>
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="mt-2 max-w-lg text-ink-600">{text}</p>
      {children}
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: string[][] }) {
  return (
    <div>
      <p className="text-sm font-semibold text-white">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map(([l, h]) => <li key={l}><a href={h} className="transition-colors hover:text-marigold-400">{l}</a></li>)}
      </ul>
    </div>
  );
}

function Check({ white = false, small = false }: { white?: boolean; small?: boolean }) {
  const s = small ? 11 : 15;
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" fill="none" aria-hidden className="mt-0.5 shrink-0">
      {!white && <circle cx="8" cy="8" r="8" fill="#dcf3e7" />}
      <path d="M4.5 8.2l2.3 2.3 4.7-4.9" stroke={white ? "#fff" : "#1f7a4d"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Cross() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden className="mt-0.5 shrink-0">
      <circle cx="8" cy="8" r="8" fill="#fde3ee" />
      <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="#b8145a" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
