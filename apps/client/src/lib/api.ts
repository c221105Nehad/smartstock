
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const excludedRefreshPaths = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/refresh",
  "/api/auth/logout",
]);

async function executeRequest(
  path: string,
  options: RequestInit
): Promise<Response> {
  const headers = new Headers(options.headers);

  if (
    options.body &&
    typeof options.body === "string"
  ) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  let response = await executeRequest(path, options);

  if (
    response.status === 401 &&
    !excludedRefreshPaths.has(path)
  ) {
    const refreshResponse = await executeRequest(
      "/api/auth/refresh",
      { method: "POST" }
    );

    if (refreshResponse.ok) {
      response = await executeRequest(path, options);
    }
  }

  const responseData: unknown = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    const message =
      typeof responseData === "object" &&
      responseData !== null &&
      "message" in responseData &&
      typeof responseData.message === "string"
        ? responseData.message
        : "Something went wrong. Please try again.";

    throw new ApiError(message, response.status);
  }

  return responseData as T;
}
