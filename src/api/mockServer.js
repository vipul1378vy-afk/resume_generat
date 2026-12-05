// src/api/mockServer.js
export async function loginUser(username, password) {
  // pretend backend verification
  if (username === "admin" && password === "1234") {
    const fakeToken = btoa(
      JSON.stringify({
        username,
        exp: Date.now() + 300 * 1000, // expires in 5 minute
      })
    );
    return { token: fakeToken };
  } else {
    throw new Error("Invalid credentials");
  }
}

export function verifyToken(token) {
  try {
    const decoded = JSON.parse(atob(token));
    if (decoded.exp > Date.now()) return decoded;
    else throw new Error("Token expired");
  } catch (err) {
    return null;
  }
}
