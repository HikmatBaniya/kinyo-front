const app = process.env.PLATFORM_APP_HOST ?? "app.localhost";

export default function Marketing() {
  const base = `http://${app}:3000`;
  return (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center">
      <h1 className="text-5xl font-bold tracking-tight">Kinyo</h1>
      <p className="mt-4 text-lg text-gray-600">
        Open your own branded online store in minutes. Catalogue, stock, orders and your own domain, with cash on delivery.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <a href={`${base}/register`} className="rounded-md bg-gray-900 px-5 py-3 text-white">Start selling</a>
        <a href={`${base}/login`} className="rounded-md border border-gray-300 px-5 py-3">Seller login</a>
      </div>
    </main>
  );
}
