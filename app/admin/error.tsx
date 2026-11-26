"use client";
export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <section className="panel">
      <h2>Admin workspace unavailable</h2>
      <p className="muted">
        Check the database connection, role assignment and migrations, then
        retry.
      </p>
      <button className="button" onClick={reset}>
        Retry
      </button>
    </section>
  );
}
