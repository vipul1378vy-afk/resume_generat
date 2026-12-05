const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { promisify } = require("node:util");
const { db, initializeDatabase } = require("./database");

const PORT = Number(process.env.PORT) || 5000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 256 * 1024;
const TOKEN_LIMITS = { short: 150, medium: 350, long: 700 };
const scrypt = promisify(crypto.scrypt);
const BUILD_DIR = path.join(__dirname, "..", "build");
const rateBuckets = new Map();
const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-folio_session" : "folio_session";

function securityHeaders() {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    ...(process.env.NODE_ENV === "production" ? { "Strict-Transport-Security": "max-age=31536000" } : {}),
  };
}

function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...securityHeaders(),
    ...headers,
  });
  response.end(JSON.stringify(body));
}

function fail(response, status, message) {
  sendJson(response, status, { error: message });
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => {
    const separator = part.indexOf("=");
    if (separator < 0) return ["", ""];
    const name = part.slice(0, separator).trim();
    const rawValue = part.slice(separator + 1).trim();
    try { return [name, decodeURIComponent(rawValue)]; } catch { return [name, ""]; }
  }).filter(([name]) => name));
}

function cookieHeader(token, maxAge) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function publicUser(user) {
  return { id: user.id, displayName: user.display_name, email: user.email, createdAt: user.created_at };
}

async function setSession(userId, response) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await db.query("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)",
    [hashToken(token), userId, expiresAt, new Date().toISOString()]);
  response.setHeader("Set-Cookie", cookieHeader(token, Math.floor(SESSION_TTL_MS / 1000)));
}

function clearSessionCookie(response) {
  response.setHeader("Set-Cookie", cookieHeader("", 0));
}

async function currentUser(request) {
  const token = parseCookies(request.headers.cookie)[SESSION_COOKIE];
  if (!token) return null;
  const { rows } = await db.query(`
    SELECT users.id, users.display_name, users.email, users.created_at, sessions.token_hash
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = $1 AND sessions.expires_at > $2
  `, [hashToken(token), Date.now()]);
  const session = rows[0];
  return session || null;
}

function originIsAllowed(request) {
  let origin;
  try { origin = new URL(request.headers.origin).origin; } catch { return false; }
  if (process.env.NODE_ENV === "production") {
    const expectedOrigin = process.env.APP_ORIGIN || `https://${request.headers.host}`;
    try { return origin === new URL(expectedOrigin).origin; } catch { return false; }
  }
  const allowedOrigins = new Set([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
  ]);
  if (process.env.APP_ORIGIN) {
    try { allowedOrigins.add(new URL(process.env.APP_ORIGIN).origin); } catch { return false; }
  }
  return allowedOrigins.has(origin);
}

function consumeRateLimit(key, limit, windowMs) {
  const now = Date.now();
  if (rateBuckets.size > 10000) {
    for (const [bucketKey, value] of rateBuckets) {
      if (value.resetAt <= now) rateBuckets.delete(bucketKey);
    }
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (!bucket && rateBuckets.size >= 15000) return false;
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.status = 400;
    throw error;
  }
}

function validEmail(email) {
  return typeof email === "string" && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPassword(password) {
  return typeof password === "string" && password.length >= 12 && password.length <= 128;
}

async function createPasswordHash(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

async function checkPassword(password, encoded) {
  const [saltHex, derivedHex] = encoded.split(":");
  const expected = Buffer.from(derivedHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length, {
    N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024,
  });
  return crypto.timingSafeEqual(expected, actual);
}

function cleanString(value, maxLength, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : fallback;
}

function validateResume(payload) {
  const formData = payload?.formData;
  const generatedData = payload?.generatedData;
  const arrays = ["summary", "experience", "skills", "certifications"];
  if (!formData || typeof formData !== "object" || !generatedData || typeof generatedData !== "object") return null;
  for (const key of arrays) {
    if (!Array.isArray(formData[key]) || formData[key].length > 50 || formData[key].some((value) => typeof value !== "string")) return null;
  }
  for (const key of ["experienceText", "skillsText"]) {
    if (!Array.isArray(generatedData[key]) || generatedData[key].length > 50 || generatedData[key].some((value) => typeof value !== "string")) return null;
  }
  if (typeof generatedData.summaryText !== "string") return null;
  const photo = formData.photo === undefined ? "" : formData.photo;
  if (typeof photo !== "string" || (photo && (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo) || Buffer.byteLength(photo) > 140 * 1024))) return null;
  const workExperience = Array.isArray(formData.workExperience)
    ? formData.workExperience.slice(0, 20).filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry)).map((entry) => ({
      role: cleanString(entry.role, 120),
      company: cleanString(entry.company, 160),
      startDate: cleanString(entry.startDate, 20),
      endDate: cleanString(entry.endDate, 20),
      isCurrent: Boolean(entry.isCurrent),
      details: cleanString(entry.details, 1000),
    }))
    : [];
  const experienceEntries = Array.isArray(generatedData.experienceEntries)
    ? generatedData.experienceEntries.slice(0, 20).filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry)).map((entry) => ({
      role: cleanString(entry.role, 120),
      company: cleanString(entry.company, 160),
      startDate: cleanString(entry.startDate, 20),
      endDate: cleanString(entry.endDate, 20),
      bullets: Array.isArray(entry.bullets) ? entry.bullets.slice(0, 10).filter((value) => typeof value === "string").map((value) => cleanString(value, 1500)) : [],
    }))
    : [];

  const safeForm = {
    name: cleanString(formData.name, 120),
    photo,
    jobTitle: cleanString(formData.jobTitle, 120),
    experienceDetails: cleanString(formData.experienceDetails, 2000),
    location: cleanString(formData.location, 160),
    email: cleanString(formData.email, 254),
    phone: cleanString(formData.phone, 60),
    linkedin: cleanString(formData.linkedin, 300),
    summary: formData.summary.slice(0, 50).map((value) => cleanString(value, 300)),
    experience: formData.experience.slice(0, 50).map((value) => cleanString(value, 500)),
    skills: formData.skills.slice(0, 50).map((value) => cleanString(value, 120)),
    workExperience,
    skillsEducationDetails: cleanString(formData.skillsEducationDetails, 2000),
    certifications: formData.certifications.slice(0, 50).map((value) => cleanString(value, 200)),
    education: cleanString(formData.education, 500),
    cgpa: cleanString(formData.cgpa, 80),
  };
  const safeGenerated = {
    summaryText: cleanString(generatedData.summaryText, 8000),
    experienceText: generatedData.experienceText.slice(0, 50).map((value) => cleanString(value, 1500)),
    experienceEntries,
    skillsText: generatedData.skillsText.slice(0, 50).map((value) => cleanString(value, 800)),
  };
  const template = ["classic", "modern", "minimal", "executive", "editorial", "split", "green-sidebar", "timeline", "simple-serif", "compact"].includes(payload.template) ? payload.template : "classic";
  const coverLetter = cleanString(payload.coverLetter, 12000);
  if (Buffer.byteLength(JSON.stringify({ safeForm, safeGenerated, coverLetter })) > 220 * 1024) return null;
  return { formData: safeForm, generatedData: safeGenerated, template, coverLetter };
}

function resumeFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    template: row.template,
    formData: JSON.parse(row.form_data),
    generatedData: JSON.parse(row.generated_data),
    coverLetter: row.cover_letter,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function sendResumeList(response, userId) {
  const { rows } = await db.query("SELECT id, title, template, form_data, generated_data, cover_letter, created_at, updated_at FROM resumes WHERE user_id = $1 ORDER BY updated_at DESC", [userId]);
  sendJson(response, 200, { resumes: rows.map(resumeFromRow) });
}

async function handleOpenAI(request, response) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return fail(response, 503, "The server is missing OPENAI_API_KEY. Add it to .env and restart the server.");

  let body;
  try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
  const { messages, length, responseFormat } = body;
  const validMessages = Array.isArray(messages) && messages.length > 0 && messages.length <= 20 &&
    messages.every((message) => message && ["system", "user", "assistant"].includes(message.role) && typeof message.content === "string" && message.content.length <= 12000);
  if (!validMessages || !Object.hasOwn(TOKEN_LIMITS, length) || !["text", "json_object"].includes(responseFormat || "text")) return fail(response, 400, "Invalid generation request.");
  if (!consumeRateLimit(`ai:${request.user.id}`, 15, 60 * 1000)) return fail(response, 429, "Too many AI requests. Wait a minute and try again.");

  try {
    const providerResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: "gpt-4o-mini", messages, temperature: 0.7, max_tokens: TOKEN_LIMITS[length], ...(responseFormat === "json_object" ? { response_format: { type: "json_object" } } : {}) }),
    });
    const data = await providerResponse.json();
    if (!providerResponse.ok) {
      const providerError = data.error || {};
      const errorCode = providerError.code || providerError.type || "unknown";
      console.error("OpenAI request failed:", providerResponse.status, errorCode);
      if (providerResponse.status === 429) {
        const billingCodes = new Set(["insufficient_quota", "credit_balance_exhausted", "organization_usage_limit_exceeded", "organization_spend_limit_exceeded", "project_spend_limit_exceeded", "api_key_spend_limit_exceeded"]);
        const message = billingCodes.has(errorCode)
          ? "OpenAI API credits or a spending limit are blocking this request. Check API billing and project limits."
          : "OpenAI rate limit reached. Wait a little and try again, or check your API rate limits.";
        return sendJson(response, 429, { error: message, code: errorCode });
      }
      if (providerResponse.status === 401) return fail(response, 502, "OpenAI rejected the API key. Check the key in .env and restart the API server.");
      return fail(response, 502, "The AI service could not complete the request.");
    }
    const text = data.choices?.[0]?.message?.content;
    if (typeof text !== "string") return fail(response, 502, "The AI service returned an unexpected response.");
    return sendJson(response, 200, { text });
  } catch (error) {
    console.error("Resume generation request failed:", error.message);
    return fail(response, 500, "Resume generation failed. Please try again.");
  }
}

function serveStatic(request, response) {
  if (request.method !== "GET" || !fs.existsSync(path.join(BUILD_DIR, "index.html"))) {
    return fail(response, 404, "Not found");
  }
  const pathname = new URL(request.url, "http://localhost").pathname;
  const requestedPath = pathname === "/" ? "index.html" : pathname.slice(1);
  const target = path.resolve(BUILD_DIR, requestedPath);
  if (!target.startsWith(`${path.resolve(BUILD_DIR)}${path.sep}`) && target !== path.join(BUILD_DIR, "index.html")) {
    return fail(response, 404, "Not found");
  }
  const file = fs.existsSync(target) && fs.statSync(target).isFile() ? target : path.join(BUILD_DIR, "index.html");
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json; charset=utf-8" };
  response.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", ...securityHeaders(), "Cache-Control": file.endsWith("index.html") ? "no-cache" : "public, max-age=31536000, immutable" });
  fs.createReadStream(file).pipe(response);
}

async function handle(request, response) {
  if (request.url.startsWith("/api/") && ["POST", "PUT", "PATCH", "DELETE"].includes(request.method) && !originIsAllowed(request)) {
    return fail(response, 403, "Request origin is not allowed.");
  }

  const url = new URL(request.url, "http://localhost");
  const pathname = url.pathname;
  const method = request.method;
  await db.query("DELETE FROM sessions WHERE expires_at <= $1", [Date.now()]);

  if (method === "GET" && pathname === "/api/health") return sendJson(response, 200, { status: "ok" });

  if (method === "POST" && pathname === "/api/auth/register") {
    const ip = request.socket.remoteAddress || "unknown";
    if (!consumeRateLimit(`register:${ip}`, 8, 60 * 60 * 1000)) return fail(response, 429, "Too many accounts created from this connection. Try again later.");
    let body;
    try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
    const displayName = cleanString(body.displayName, 100);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = body.password;
    if (displayName.length < 2 || !validEmail(email) || !validPassword(password)) {
      return fail(response, 400, "Enter your name, a valid email, and a password of at least 12 characters.");
    }
    try {
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const passwordHash = await createPasswordHash(password);
      await db.query("INSERT INTO users (id, display_name, email, password_hash, created_at) VALUES ($1, $2, $3, $4, $5)", [id, displayName, email, passwordHash, createdAt]);
      await setSession(id, response);
      return sendJson(response, 201, { user: { id, displayName, email, createdAt } });
    } catch (error) {
      if (error.code === "23505") return fail(response, 409, "An account with this email already exists.");
      console.error("Account creation failed:", error.message);
      return fail(response, 500, "Could not create your account. Please try again.");
    }
  }

  if (method === "POST" && pathname === "/api/auth/login") {
    let body;
    try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const ip = request.socket.remoteAddress || "unknown";
    const key = `login:${ip}:${email.slice(0, 254)}`;
    if (!consumeRateLimit(`login-ip:${ip}`, 100, 15 * 60 * 1000)) return fail(response, 429, "Too many sign-in attempts from this connection. Try again later.");
    if (!consumeRateLimit(key, 8, 15 * 60 * 1000)) return fail(response, 429, "Too many sign-in attempts. Wait 15 minutes and try again.");
    const result = validEmail(email) ? await db.query("SELECT * FROM users WHERE email = $1", [email]) : { rows: [] };
    const user = result.rows[0] || null;
    const passwordMatches = user && password.length <= 128 ? await checkPassword(password, user.password_hash) : false;
    if (!passwordMatches) return fail(response, 401, "Email or password is incorrect.");
    rateBuckets.delete(key);
    await setSession(user.id, response);
    return sendJson(response, 200, { user: publicUser(user) });
  }

  if (method === "GET" && pathname === "/api/auth/me") {
    const user = await currentUser(request);
    return user ? sendJson(response, 200, { user: publicUser(user) }) : fail(response, 401, "Sign in to continue.");
  }

  if (method === "POST" && pathname === "/api/auth/logout") {
    const user = await currentUser(request);
    if (user) await db.query("DELETE FROM sessions WHERE token_hash = $1", [user.token_hash]);
    clearSessionCookie(response);
    return sendJson(response, 200, { ok: true });
  }

  // The React app and its static assets must be reachable before a user signs in.
  if (!pathname.startsWith("/api/")) return serveStatic(request, response);

  const user = await currentUser(request);
  if (!user) return fail(response, 401, "Your session expired. Sign in again.");
  request.user = user;

  if (method === "PATCH" && pathname === "/api/auth/profile") {
    let body;
    try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
    const displayName = cleanString(body.displayName, 100);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (displayName.length < 2 || !validEmail(email)) return fail(response, 400, "Enter a name and valid email address.");
    try {
      await db.query("UPDATE users SET display_name = $1, email = $2 WHERE id = $3", [displayName, email, user.id]);
      const { rows } = await db.query("SELECT id, display_name, email, created_at FROM users WHERE id = $1", [user.id]);
      const updated = rows[0];
      return sendJson(response, 200, { user: publicUser(updated) });
    } catch (error) {
      if (error.code === "23505") return fail(response, 409, "Another account already uses this email.");
      return fail(response, 500, "Could not update your account.");
    }
  }

  if (method === "POST" && pathname === "/api/auth/password") {
    let body;
    try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
    try {
      if (!validPassword(body.newPassword)) return fail(response, 400, "Your new password must be at least 12 characters.");
      const lookup = await db.query("SELECT password_hash FROM users WHERE id = $1", [user.id]);
      const stored = lookup.rows[0];
      if (!stored) return fail(response, 401, "Your account could not be found. Sign in again.");
      if (typeof body.currentPassword !== "string" || !await checkPassword(body.currentPassword, stored.password_hash)) return fail(response, 401, "Current password is incorrect.");
      const nextHash = await createPasswordHash(body.newPassword);
      const nextToken = crypto.randomBytes(32).toString("base64url");
      const expiresAt = Date.now() + SESSION_TTL_MS;
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        await client.query("UPDATE users SET password_hash = $1 WHERE id = $2", [nextHash, user.id]);
        await client.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
        await client.query("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)", [hashToken(nextToken), user.id, expiresAt, new Date().toISOString()]);
        await client.query("COMMIT");
      } catch (error) {
        try { await client.query("ROLLBACK"); } catch { /* No active transaction to roll back. */ }
        throw error;
      } finally {
        client.release();
      }
      return sendJson(response, 200, { ok: true }, { "Set-Cookie": cookieHeader(nextToken, Math.floor(SESSION_TTL_MS / 1000)) });
    } catch (error) {
      console.error("Password change failed:", error.message);
      return fail(response, 500, "Could not change your password. Please try again.");
    }
  }

  if (method === "GET" && pathname === "/api/resumes") return sendResumeList(response, user.id);

  if (method === "POST" && pathname === "/api/resumes") {
    let body;
    try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
    const safe = validateResume(body);
    if (!safe || !safe.generatedData.summaryText) return fail(response, 400, "Generate a resume before saving it.");
    const id = crypto.randomUUID();
    const timestamp = new Date().toISOString();
    const title = cleanString(body.title, 120) || safe.formData.name || "Untitled resume";
    await db.query("INSERT INTO resumes (id, user_id, title, template, form_data, generated_data, cover_letter, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)", [id, user.id, title, safe.template, JSON.stringify(safe.formData), JSON.stringify(safe.generatedData), safe.coverLetter, timestamp, timestamp]);
    const { rows } = await db.query("SELECT * FROM resumes WHERE id = $1 AND user_id = $2", [id, user.id]);
    const row = rows[0];
    return sendJson(response, 201, { resume: resumeFromRow(row) });
  }

  const resumeMatch = pathname.match(/^\/api\/resumes\/([0-9a-f-]{36})$/i);
  if (resumeMatch) {
    const id = resumeMatch[1];
    if (method === "GET") {
      const { rows } = await db.query("SELECT * FROM resumes WHERE id = $1 AND user_id = $2", [id, user.id]);
      const row = rows[0];
      return row ? sendJson(response, 200, { resume: resumeFromRow(row) }) : fail(response, 404, "Resume not found.");
    }
    if (method === "PUT") {
      let body;
      try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
      const safe = validateResume(body);
      if (!safe || !safe.generatedData.summaryText) return fail(response, 400, "Generate a resume before saving it.");
      const timestamp = new Date().toISOString();
      const title = cleanString(body.title, 120) || safe.formData.name || "Untitled resume";
      const result = await db.query("UPDATE resumes SET title = $1, template = $2, form_data = $3, generated_data = $4, cover_letter = $5, updated_at = $6 WHERE id = $7 AND user_id = $8", [title, safe.template, JSON.stringify(safe.formData), JSON.stringify(safe.generatedData), safe.coverLetter, timestamp, id, user.id]);
      if (!result.rowCount) return fail(response, 404, "Resume not found.");
      const { rows } = await db.query("SELECT * FROM resumes WHERE id = $1 AND user_id = $2", [id, user.id]);
      const row = rows[0];
      return sendJson(response, 200, { resume: resumeFromRow(row) });
    }
    if (method === "DELETE") {
      const result = await db.query("DELETE FROM resumes WHERE id = $1 AND user_id = $2", [id, user.id]);
      return result.rowCount ? sendJson(response, 200, { ok: true }) : fail(response, 404, "Resume not found.");
    }
  }

  if (method === "GET" && pathname === "/api/cover-letters") {
    const { rows: letters } = await db.query("SELECT id, title, company, body, created_at AS \"createdAt\", updated_at AS \"updatedAt\" FROM cover_letters WHERE user_id = $1 ORDER BY updated_at DESC", [user.id]);
    return sendJson(response, 200, { coverLetters: letters });
  }

  if (method === "POST" && pathname === "/api/cover-letters") {
    let body;
    try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
    const letterBody = cleanString(body.body, 12000);
    if (!letterBody) return fail(response, 400, "Write or generate a cover letter before saving it.");
    const id = crypto.randomUUID();
    const timestamp = new Date().toISOString();
    const title = cleanString(body.title, 120) || "Untitled cover letter";
    const company = cleanString(body.company, 160);
    await db.query("INSERT INTO cover_letters (id, user_id, title, company, body, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7)", [id, user.id, title, company, letterBody, timestamp, timestamp]);
    return sendJson(response, 201, { coverLetter: { id, title, company, body: letterBody, createdAt: timestamp, updatedAt: timestamp } });
  }

  const letterMatch = pathname.match(/^\/api\/cover-letters\/([0-9a-f-]{36})$/i);
  if (letterMatch) {
    const id = letterMatch[1];
    if (method === "PUT") {
      let body;
      try { body = await readJson(request); } catch (error) { return fail(response, error.status || 400, error.message); }
      const letterBody = cleanString(body.body, 12000);
      if (!letterBody) return fail(response, 400, "Cover letter text is required.");
      const timestamp = new Date().toISOString();
      const title = cleanString(body.title, 120) || "Untitled cover letter";
      const company = cleanString(body.company, 160);
      const result = await db.query("UPDATE cover_letters SET title = $1, company = $2, body = $3, updated_at = $4 WHERE id = $5 AND user_id = $6", [title, company, letterBody, timestamp, id, user.id]);
      if (!result.rowCount) return fail(response, 404, "Cover letter not found.");
      return sendJson(response, 200, { coverLetter: { id, title, company, body: letterBody, updatedAt: timestamp } });
    }
    if (method === "DELETE") {
      const result = await db.query("DELETE FROM cover_letters WHERE id = $1 AND user_id = $2", [id, user.id]);
      return result.rowCount ? sendJson(response, 200, { ok: true }) : fail(response, 404, "Cover letter not found.");
    }
  }

  if (method === "POST" && pathname === "/api/generate") return handleOpenAI(request, response);
  if (pathname.startsWith("/api/")) return fail(response, 404, "Not found");
  return serveStatic(request, response);
}

const server = require("node:http").createServer((request, response) => {
  handle(request, response).catch((error) => {
    console.error("Request failed:", error.message);
    if (!response.headersSent) fail(response, 500, "Something went wrong. Please try again.");
    else response.destroy();
  });
});

initializeDatabase().then(() => {
  server.listen(PORT, () => console.log(`QuickResume server listening on port ${PORT}`));
}).catch((error) => {
  console.error("Could not initialize PostgreSQL:", error.message);
  process.exit(1);
});

function shutdown() {
  server.close(() => {
    db.end().finally(() => process.exit(0));
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
