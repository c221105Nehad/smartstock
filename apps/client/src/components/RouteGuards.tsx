import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router";

import { useAuth } from "../features/auth/AuthContext.js";

function AuthLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <p className="text-slate-600">
        Checking your session...
      </p>
    </div>
  );
}

function AuthError({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">
          Unable to verify your session
        </h1>
        <p className="mt-2 text-slate-600">{message}</p>
        <p className="mt-3 text-sm text-slate-500">
          Check that the SmartStock backend is running, then reload.
        </p>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { user, isLoading, error } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoading />;
  }

  if (error) {
    return <AuthError message={error} />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { user, isLoading, error } = useAuth();

  if (isLoading) {
    return <AuthLoading />;
  }

  if (error) {
    return <AuthError message={error} />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}