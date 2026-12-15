import Nav from "@/components/marketing/Nav";
import Logo from "@/components/Logo";
import { appUrl, marketingUrl } from "@/lib/routes";

const base = appUrl();

const sections = [
  {
    title: "1. Acceptance of Terms",
    body: [
      "By accessing or using Kinyo—including our marketing website, seller dashboard, and hosted storefronts—you agree to be bound by these Terms of Service. If you are using Kinyo on behalf of a business or shop, you represent that you have the authority to bind that entity to these terms.",
    ],
  },
  {
    title: "2. Eligibility & Account Registration",
    body: [
      "You must provide accurate, complete information when creating a Kinyo account and keep your contact details up to date. You are responsible for safeguarding your password and for all activity that occurs under your account.",
      "If you invite team members (such as managers or staff) to your store, you are responsible for their actions within your store dashboard.",
    ],
  },
  {
    title: "3. Your Store & Seller Responsibilities",
    body: [
      "Kinyo provides the software platform for you to list products, manage stock, and receive orders. You retain full ownership of your brand, product photos, descriptions, and customer relationships.",
      "As a seller, you are solely responsible for the accuracy of your product listings, pricing in Nepalese Rupees (NPR), stock availability, order confirmation, delivery fulfillment, cash-on-delivery (COD) collection, and any applicable local taxes or business registrations.",
    ],
  },
  {
    title: "4. Acceptable Use",
    body: [
      "You agree not to use Kinyo to sell illegal, counterfeit, stolen, or prohibited goods, or to engage in fraudulent, misleading, or abusive practices.",
      "You may not attempt to interfere with platform security, probe or bypass tenant isolation, scrape other stores' data, or overload our infrastructure.",
    ],
  },
  {
    title: "5. Orders, Inventory & Cash on Delivery",
    body: [
      "When a customer places an order on your storefront, Kinyo reserves the corresponding product stock and records the order in your dashboard. Order totals are calculated on the server based on your configured product prices and delivery charges.",
      "Kinyo facilitates order tracking and status updates (Pending, Confirmed, Out for delivery, Delivered), but Kinyo is not a party to the sale between you and your customers and does not guarantee payment collection or physical delivery.",
    ],
  },
  {
    title: "6. Custom Domains & Subdomains",
    body: [
      "Every store receives a Kinyo address. Where custom domain support is enabled, you are responsible for maintaining your domain registration and DNS records. We may suspend or reclaim store slugs or domains that infringe on third-party trademarks or violate these terms.",
    ],
  },
  {
    title: "7. Plans, Availability & Modifications",
    body: [
      "We strive to keep Kinyo reliable and available, but we do not guarantee uninterrupted, error-free operation. We may update features, modify plan limits, or perform maintenance with reasonable notice where practicable.",
      "We reserve the right to suspend or terminate accounts that violate these Terms of Service or pose a security or legal risk to the platform.",
    ],
  },
  {
    title: "8. Limitation of Liability",
    body: [
      "To the maximum extent permitted by applicable law, Kinyo is provided on an \"as is\" and \"as available\" basis. Kinyo shall not be liable for any indirect, incidental, special, or consequential damages, including lost profits, lost data, or failed deliveries arising from your use of the platform.",
    ],
  },
  {
    title: "9. Governing Law & Contact",
    body: [
      "These Terms of Service are governed by the laws of Nepal. Any disputes arising from these terms or your use of Kinyo shall be subject to the jurisdiction of the courts in Kathmandu, Nepal.",
      "If you have questions about these Terms of Service, please contact the Kinyo team through our official support channels.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-dvh bg-ink-50 text-ink-900">
      <Nav base={base} />

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-3xl border border-ink-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="text-xs font-bold uppercase tracking-widest text-marigold-600">Legal</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Terms of Service</h1>
          <p className="mt-2 text-sm text-ink-500">Last updated: December 15, 2026 · Kinyo (Kathmandu, Nepal)</p>

          <div className="mt-8 space-y-8 border-t border-ink-100 pt-8">
            {sections.map((section) => (
              <section key={section.title} className="space-y-3">
                <h2 className="text-lg font-bold text-ink-900 sm:text-xl">{section.title}</h2>
                {section.body.map((paragraph, idx) => (
                  <p key={idx} className="text-sm leading-relaxed text-ink-600 sm:text-base">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </div>
      </main>

      <footer className="border-t border-ink-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-ink-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span>© {new Date().getFullYear()} Kinyo. Kathmandu, Nepal.</span>
          </div>
          <div className="flex items-center gap-5">
            <a href={marketingUrl("/privacy")} className="hover:text-ink-900">Privacy Policy</a>
            <a href={marketingUrl("/terms")} className="font-semibold text-ink-900">Terms of Service</a>
            <a href={marketingUrl()} className="hover:text-ink-900">Home</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
