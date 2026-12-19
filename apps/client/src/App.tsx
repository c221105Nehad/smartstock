import { useEffect, useState } from "react";

interface HealthResponse {
  success: boolean;
  message: string;
  application: string;
  environment: string;
}

function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/health")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("API request failed");
        }

        return response.json() as Promise<HealthResponse>;
      })
      .then(setHealth)
      .catch(() => {
        setError("Could not connect to the backend.");
      });
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-8 shadow-sm space-y-5">
        <h1 className="text-4xl font-bold">SmartStock</h1>

        <p className="text-gray-500">
          Inventory & Business Management Platform
        </p>

        {health ? (
          <div className="rounded-lg bg-green-50 p-4 text-green-800">
            <p className="font-semibold">Backend connected!</p>
            <p>{health.message}</p>
            <p className="text-sm">
              Environment: {health.environment}
            </p>
          </div>
        ) : error ? (
          <div className="rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </div>
        ) : (
          <p className="text-gray-500">Connecting to backend...</p>
        )}
      </div>
    </main>
  );
}

export default App;