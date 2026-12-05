export async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return data;
}

export const getCurrentUser = async () => (await apiRequest("/api/auth/me")).user;

export const signIn = async (email, password) =>
  (await apiRequest("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) })).user;

export const signUp = async (displayName, email, password) =>
  (await apiRequest("/api/auth/register", { method: "POST", body: JSON.stringify({ displayName, email, password }) })).user;

export const signOut = () => apiRequest("/api/auth/logout", { method: "POST" });

export const updateAccount = async (displayName, email) =>
  (await apiRequest("/api/auth/profile", { method: "PATCH", body: JSON.stringify({ displayName, email }) })).user;

export const changePassword = (currentPassword, newPassword) =>
  apiRequest("/api/auth/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
