export default function StoreNotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="font-display text-6xl font-extrabold text-ink-200">404</p>
        <h1 className="mt-2 text-2xl font-bold">No store lives at this address</h1>
        <p className="mx-auto mt-2 max-w-sm text-ink-500">The store may not be approved yet, may have been suspended, or the address may be mistyped.</p>
      </div>
    </main>
  );
}
