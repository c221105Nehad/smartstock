import { useState } from "react";
import { useNavigate } from "react-router";

import { useAuth } from "../features/auth/AuthContext.js";

export default function DashboardPage() {
  const { user, businesses, logout } = useAuth();

  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    setLoggingOut(true);
    setError("");

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      setError("Unable to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  const business = businesses[0];

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-blue-700">SmartStock</h1>
            <p className="text-xs text-slate-500">
              Inventory & Business Management
            </p>
          </div>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"
          >
            {loggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-sm font-medium text-blue-600">BUSINESS DASHBOARD</p>

        <h2 className="mt-2 text-3xl font-bold text-slate-900">
          Welcome, {user?.fullName}!
        </h2>

        <p className="mt-2 text-slate-500">
          Your SmartStock account is authenticated successfully.
        </p>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="font-semibold text-slate-800">Your account</h3>

            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-slate-500">Full name</dt>
                <dd className="font-medium">{user?.fullName}</dd>
              </div>

              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium">{user?.email}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="font-semibold text-slate-800">Your business</h3>

            {business ? (
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-slate-500">Business name</dt>
                  <dd className="font-medium">{business.businessName}</dd>
                </div>

                <div>
                  <dt className="text-slate-500">Role</dt>
                  <dd className="font-medium capitalize">{business.role}</dd>
                </div>

                <div>
                  <dt className="text-slate-500">Currency</dt>
                  <dd className="font-medium">{business.currency}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                No business membership found.
              </p>
            )}
          </section>
        </div>

        <section className="mt-8 rounded-xl border border-blue-100 bg-blue-50 p-6">
          <h3 className="font-semibold text-blue-900">
            Authentication successful!
          </h3>

          <p className="mt-2 text-sm text-blue-800">
            Your login, business membership and protected dashboard are
            connected. Inventory management will be added in the next
            development phase.
          </p>
        </section>
      </div>
    </main>
  );
}
