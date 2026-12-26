export default function AccountPage({ user }) {
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Profile
        </p>
        <h1 className="mt-1 text-3xl font-bold">Account</h1>
      </header>
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <dl className="space-y-5">
          <div>
            <dt className="text-sm text-slate-500">Full name</dt>
            <dd className="mt-1 font-medium">
              {user.first_name} {user.last_name}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Email</dt>
            <dd className="mt-1 font-medium">{user.email}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
