// Golden Hero — small back end. No dependencies: `node server/server.js`.
// Serves ../site and stores every form submission as one JSON line in
// server/data/submissions.txt. Uploaded CVs go to server/data/uploads/.

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "goldenhero";
const SITE = path.join(__dirname, "..", "site");
const DATA = process.env.DATA_DIR || path.join(__dirname, "data");
const FILE = path.join(DATA, "submissions.txt");
const UPLOADS = path.join(DATA, "uploads");
const MAX_BODY = 8 * 1024 * 1024; // 5 MB file as base64, plus the form
const TYPES = { enquiry: "E", assessment: "A", application: "C" };
const STATUSES = ["new", "in-review", "replied", "archived"];
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".json": "application/json",
  ".txt": "text/plain; charset=utf-8", ".ico": "image/x-icon",
};

fs.mkdirSync(UPLOADS, { recursive: true });
if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, "");

function readAll() {
  return fs.readFileSync(FILE, "utf8").split("\n").filter(Boolean).map((line) => {
    try { return JSON.parse(line); } catch { return null; }
  }).filter(Boolean);
}
function writeAll(records) {
  const tmp = FILE + ".tmp";
  fs.writeFileSync(tmp, records.map((r) => JSON.stringify(r)).join("\n") + (records.length ? "\n" : ""));
  fs.renameSync(tmp, FILE);
}

function send(res, status, body, headers = {}) {
  const json = typeof body === "object" && !Buffer.isBuffer(body);
  res.writeHead(status, { "content-type": json ? "application/json; charset=utf-8" : "text/plain; charset=utf-8", "x-content-type-options": "nosniff", ...headers });
  res.end(json ? JSON.stringify(body) : body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error("That upload is too large."), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}); }
      catch { reject(Object.assign(new Error("The request was not valid JSON."), { status: 400 })); }
    });
    req.on("error", reject);
  });
}
function isAdmin(req) {
  const given = Buffer.from(String(req.headers["x-admin-key"] || ""));
  const want = Buffer.from(ADMIN_KEY);
  return given.length === want.length && crypto.timingSafeEqual(given, want);
}
// Keep only plain strings, booleans and short string lists; cap lengths.
function clean(data) {
  const out = {};
  for (const [k, v] of Object.entries(data || {}).slice(0, 30)) {
    const key = String(k).slice(0, 40);
    if (typeof v === "string") out[key] = v.slice(0, 4000);
    else if (typeof v === "boolean") out[key] = v;
    else if (Array.isArray(v)) out[key] = v.slice(0, 20).map((x) => String(x).slice(0, 200));
  }
  return out;
}

async function api(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean); // ["api", ...]
  const [, resource, id] = parts;

  if (resource === "health" && req.method === "GET") return send(res, 200, { ok: true, storage: "submissions.txt" });

  if (resource === "login" && req.method === "POST") {
    const body = await readBody(req);
    req.headers["x-admin-key"] = body.key;
    return isAdmin(req) ? send(res, 200, { ok: true }) : send(res, 401, { error: "That passcode is not right." });
  }

  if (resource === "submissions" && req.method === "POST" && !id) {
    const body = await readBody(req);
    if (!TYPES[body.type]) return send(res, 400, { error: "Unknown form type." });
    const data = clean(body.data);
    if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) return send(res, 400, { error: "A valid email address is required." });
    const record = {
      id: Date.now().toString(36) + crypto.randomBytes(4).toString("hex"),
      ref: `GH-${TYPES[body.type]}${String(new Date().getFullYear()).slice(2)}-${crypto.randomInt(1000, 10000)}`,
      type: body.type, status: "new", note: "", createdAt: new Date().toISOString(), data, file: null,
    };
    if (body.file && body.file.base64) {
      const ext = path.extname(String(body.file.name || "")).toLowerCase();
      if (![".pdf", ".doc", ".docx", ".rtf", ".txt"].includes(ext)) return send(res, 400, { error: "Attach a PDF or Word file." });
      const buf = Buffer.from(String(body.file.base64), "base64");
      if (buf.length > 5 * 1024 * 1024) return send(res, 413, { error: "That file is larger than 5 MB." });
      const stored = record.id + ext;
      fs.writeFileSync(path.join(UPLOADS, stored), buf);
      record.file = { name: path.basename(String(body.file.name)).slice(0, 120), size: buf.length, stored };
    }
    fs.appendFileSync(FILE, JSON.stringify(record) + "\n");
    return send(res, 201, { record });
  }

  // Everything below is the back office.
  if (!isAdmin(req)) return send(res, 401, { error: "Sign in to the back office first." });

  if (resource === "submissions" && req.method === "GET" && !id) return send(res, 200, { records: readAll() });

  if (resource === "submissions" && id && req.method === "PATCH") {
    const body = await readBody(req);
    const all = readAll();
    const rec = all.find((r) => r.id === id);
    if (!rec) return send(res, 404, { error: "That entry no longer exists." });
    if (typeof body.status === "string" && STATUSES.includes(body.status)) rec.status = body.status;
    if (typeof body.note === "string") rec.note = body.note.slice(0, 4000);
    writeAll(all);
    return send(res, 200, { record: rec });
  }

  if (resource === "submissions" && id && req.method === "DELETE") {
    const all = readAll();
    const rec = all.find((r) => r.id === id);
    if (!rec) return send(res, 404, { error: "That entry no longer exists." });
    if (rec.file && rec.file.stored) fs.rmSync(path.join(UPLOADS, path.basename(rec.file.stored)), { force: true });
    writeAll(all.filter((r) => r.id !== id));
    return send(res, 200, { ok: true });
  }

  if (resource === "uploads" && id && req.method === "GET") {
    const file = path.join(UPLOADS, path.basename(decodeURIComponent(id)));
    if (!fs.existsSync(file)) return send(res, 404, { error: "File not found." });
    res.writeHead(200, { "content-type": "application/octet-stream", "content-disposition": "attachment", "x-content-type-options": "nosniff" });
    return fs.createReadStream(file).pipe(res);
  }

  return send(res, 404, { error: "Not found." });
}

function serveStatic(req, res, url) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { return send(res, 400, "Bad request"); }
  let file = path.normalize(path.join(SITE, rel));
  if (file !== SITE && !file.startsWith(SITE + path.sep)) return send(res, 403, "Forbidden");
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!url.pathname.endsWith("/")) { res.writeHead(301, { location: url.pathname + "/" + url.search }); return res.end(); }
    file = path.join(file, "index.html");
  }
  if (!fs.existsSync(file)) return send(res, 404, "Not found");
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache", "x-content-type-options": "nosniff" });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    api(req, res, url).catch((err) => send(res, err.status || 500, { error: err.status ? err.message : "Something went wrong on the server." }));
  } else if (req.method === "GET" || req.method === "HEAD") {
    serveStatic(req, res, url);
  } else {
    send(res, 405, "Method not allowed");
  }
}).listen(PORT, () => {
  console.log(`Golden Hero running at http://localhost:${PORT}`);
  console.log(`Back office:  http://localhost:${PORT}/admin/  (passcode: ${process.env.ADMIN_KEY ? "from ADMIN_KEY" : ADMIN_KEY})`);
  console.log(`Submissions:  ${FILE}`);
});
