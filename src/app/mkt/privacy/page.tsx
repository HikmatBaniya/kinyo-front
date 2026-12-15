import Nav from "@/components/marketing/Nav";
import Logo from "@/components/Logo";
import { appUrl, marketingUrl } from "@/lib/routes";

const base = appUrl();

const sections = [
  {
    title: "1. Who We Are & Scope",
    body: [
      "Kinyo is a multi-tenant e-commerce platform based in Kathmandu, Nepal, built for independent sellers, small businesses, and local brands. This Privacy Policy explains how we collect, use, store, and protect information when you visit our marketing site, register or manage a Kinyo seller account, or place an order on a storefront powered by Kinyo.",
      "Because Kinyo hosts independent storefronts, each seller acts as the primary merchant for their own shop. We process storefront customer data on behalf of the respective seller to fulfill orders, manage inventory, and provide order tracking.",
    ],
  },
  {
    title: "2. Information We Collect",
    body: [
      "Seller Account Information: When you create a seller account, we collect your full name, email address, and password (stored using one-way cryptographic hashing). If you sign in with Google, we receive your name, email address, and profile identifier from Google OAuth.",
      "Store & Catalogue Data: We store your store name, slug, custom domain configuration, product titles, descriptions, prices in Nepalese Rupees (NPR), variants, stock counts, and uploaded product or brand images.",
      "Customer & Order Information: When a customer places an order on a Kinyo storefront, we collect the details needed to fulfill cash-on-delivery (COD) orders—such as customer name, phone number, delivery address, city/district, order items, and order notes.",
      "Usage & Technical Data: We automatically record basic request metadata such as IP address, browser type, device information, and timestamps for security, rate limiting, fraud prevention, and service reliability.",
    ],
  },
  {
    title: "3. Payment & Financial Information",
    body: [
      "Kinyo is designed around Cash on Delivery (COD) for storefront orders. We do not collect, process, or store customer credit card, debit card, or bank account numbers during storefront checkout.",
      "For seller subscription or plan billing (where applicable), any payment verification or transaction reference is handled through our designated payment channels and recorded solely for billing reconciliation and account status.",
    ],
  },
  {
    title: "4. How We Use Your Information",
    body: [
      "To provide, operate, and maintain your Kinyo dashboard, storefront, inventory reservation, and order tracking pages.",
      "To authenticate users, manage team member permissions (owners, managers, and staff), and protect accounts against unauthorized access.",
      "To send essential transactional communications, such as password reset emails, team invitations, and order status updates.",
      "To monitor platform health, prevent abuse, enforce our Terms of Service, and comply with applicable laws in Nepal.",
    ],
  },
  {
    title: "5. Cookies & Authentication Tokens",
    body: [
      "We use essential cookies and browser storage to keep you signed in to your seller dashboard, remember storefront cart or wishlist state, and support preview modes in the site editor.",
      "We do not sell your personal data or use third-party advertising trackers to profile you across unrelated websites.",
    ],
  },
  {
    title: "6. Data Sharing & Third-Party Services",
    body: [
      "We do not sell, rent, or trade your personal information. We share data only with trusted infrastructure providers necessary to run Kinyo—such as cloud hosting, object storage for product images, transactional email delivery, and Google OAuth when you choose to sign in with Google.",
      "Storefront order details are visible to the store owner and authorized team members of that specific store so they can confirm, pack, and deliver the order.",
    ],
  },
  {
    title: "7. Data Retention & Security",
    body: [
      "We retain your account and store data for as long as your account remains active or as needed to provide our services, resolve disputes, and meet legal or accounting obligations.",
      "We apply industry-standard security measures, including encrypted HTTPS connections, hashed passwords, role-based access controls, and strict tenant isolation between stores.",
    ],
  },
  {
    title: "8. Your Rights & Choices",
    body: [
      "You may access, update, or correct your seller profile and store details at any time from your Kinyo dashboard.",
      "You may request deletion of your seller account or ask questions about your personal data by contacting us. Note that certain order records may be retained where required for legal or tax compliance.",
    ],
  },
  {
    title: "9. Changes to This Policy & Contact",
    body: [
      "We may update this Privacy Policy from time to time to reflect improvements to Kinyo or changes in applicable law. The effective date at the top of this page indicates the latest revision.",
      "If you have any questions or requests regarding this Privacy Policy, please reach out to the Kinyo team in Kathmandu, Nepal via our support channels.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-ink-50 text-ink-900">
      <Nav base={base} />

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-3xl border border-ink-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="text-xs font-bold uppercase tracking-widest text-marigold-600">Legal</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Privacy Policy</h1>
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
            <a href={marketingUrl("/privacy")} className="font-semibold text-ink-900">Privacy Policy</a>
            <a href={marketingUrl("/terms")} className="hover:text-ink-900">Terms of Service</a>
            <a href={marketingUrl()} className="hover:text-ink-900">Home</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
