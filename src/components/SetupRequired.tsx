// Production builds without Supabase settings show this instead of the site
// (never demo data).
export default function SetupRequired() {
  return (
    <div className="min-h-screen bg-sand-50 flex items-center justify-center px-6">
      <div className="card max-w-lg p-8 sm:p-10 text-center">
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink-900">
          This website isn't connected to its database yet.
        </h1>
        <p className="text-sm text-ink-600 mt-4">
          Site owner: add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your hosting environment variables, then
          redeploy.
        </p>
      </div>
    </div>
  );
}
