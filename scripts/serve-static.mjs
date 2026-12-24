/** Local release checks for the static output and the rules in vercel.json. */
import { createServer } from "node:http";
import { open, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzip } from "node:zlib";

const gzipAsync = promisify(gzip);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mimeTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".map": "application/json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif", ".jpg": "image/jpeg",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".pdf": "application/pdf", ".webmanifest": "application/manifest+json",
  ".mp4": "video/mp4", ".vtt": "text/vtt; charset=utf-8",
};

export const compileRoute = (source) => {
  const pattern = /^[\w./-]+$/.test(source)
    ? source.replaceAll(".", "\\.")
    : source.replace(/:[a-zA-Z]+\*/g, "(.*)").replace(/:[a-zA-Z]+/g, "([^/]+)");
  return new RegExp(`^${pattern}$`);
};

/** The `has` conditions of a rule; only query parameters are used here. */
export const meets = (rule, params) => (rule.has ?? []).every(({ type, key, value }) => type === "query" && params.has(key) && (value === undefined || params.get(key) === value));

export const isSafePathname = (pathname) =>
  pathname.startsWith("/") && !pathname.includes("\0") && !pathname.split("/").some((s) => s === "." || s === "..");

/** Parse RFC 9110 single byte-range (`bytes=start-end`, `bytes=start-`, `bytes=-suffix`). */
export const parseRange = (header, size) => {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2]) || size <= 0) return null;
  let start, end;
  if (!m[1]) {
    const suffix = Number(m[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  }
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && start < size && end >= start ? { start, end } : null;
};

export async function createStaticServer({
  dist = path.resolve(root, process.env.PORTFOLIO_DIST_DIR ?? "dist"),
  configPath = path.resolve(root, process.env.PORTFOLIO_CONFIG ?? "vercel.json"),
} = {}) {
  const config = JSON.parse(await readFile(configPath, "utf8"));
  const headerRules = (config.headers ?? []).map((r) => ({ re: compileRoute(r.source), headers: r.headers }));
  const redirectRules = (config.redirects ?? []).map((r) => ({ re: compileRoute(r.source), ...r }));
  const rewriteRules = (config.rewrites ?? []).map((r) => ({ re: compileRoute(r.source), ...r }));
  const gzipCache = new Map();

  const findFile = async (pathname) => {
    if (!isSafePathname(pathname)) return null;
    const candidate = path.resolve(dist, `.${pathname}`);
    if (!candidate.startsWith(`${dist}${path.sep}`) && candidate !== dist) return null;
    try {
      const s = await stat(candidate);
      if (s.isFile()) return { file: candidate, size: s.size };
      const index = path.join(candidate, "index.html"), is = await stat(index);
      return is.isFile() ? { file: index, size: is.size } : null;
    } catch { return null; }
  };

  return createServer(async (req, res) => {
    try {
      const rawUrl = req.url ?? "/";
      if (rawUrl.startsWith("//")) { res.writeHead(400); res.end("Bad request"); return; }
      const rawSegments = rawUrl.split(/[?#]/)[0].split("/");
      const url = new URL(rawUrl, "http://localhost");
      const pathname = decodeURIComponent(url.pathname);
      if (!isSafePathname(pathname) || rawSegments.some((s) => /^(?:%2e|\.){1,2}$/i.test(s))) {
        const body = await readFile(path.join(dist, "404.html"));
        res.writeHead(404, { "Content-Type": mimeTypes[".html"], "Content-Length": body.length });
        res.end(req.method === "HEAD" ? undefined : body);
        return;
      }

      const redirect = redirectRules.find((r) => r.re.test(pathname) && meets(r, url.searchParams));
      if (redirect) { res.writeHead(redirect.permanent ? 308 : 307, { Location: redirect.destination + url.search }); res.end(); return; }

      let found = await findFile(pathname);
      if (!found) {
        for (const rw of rewriteRules) {
          const match = meets(rw, url.searchParams) && rw.re.exec(pathname);
          if (match) { let i = 1; found = await findFile(rw.destination.replace(/:[a-zA-Z]+\*?/g, () => match[i++])); break; }
        }
      }

      const status = found ? 200 : 404;
      for (const rule of headerRules) {
        if (!rule.re.test(pathname)) continue;
        for (const h of rule.headers) if (status !== 404 || h.key.toLowerCase() !== "cache-control") res.setHeader(h.key, h.value);
      }

      const output = found?.file ?? path.join(dist, "404.html"), ext = path.extname(output);
      if (status === 200 && ext === ".mp4") {
        res.setHeader("Accept-Ranges", "bytes");
        if (req.headers.range) {
          const range = parseRange(req.headers.range, found.size);
          if (!range) { res.writeHead(416, { "Content-Range": `bytes */${found.size}` }); res.end(); return; }
          const len = range.end - range.start + 1;
          res.writeHead(206, { "Content-Type": "video/mp4", "Content-Range": `bytes ${range.start}-${range.end}/${found.size}`, "Content-Length": len });
          if (req.method === "HEAD") { res.end(); return; }
          const fh = await open(output, "r");
          try { const buf = Buffer.allocUnsafe(len); const { bytesRead } = await fh.read(buf, 0, len, range.start); res.end(buf.subarray(0, bytesRead)); }
          finally { await fh.close(); }
          return;
        }
      }

      let body = await readFile(output);
      if (process.env.PORTFOLIO_COMPRESSION === "gzip" && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "") && /\.(html|js|css|svg|json|xml|txt)$/.test(output)) {
        let pending = gzipCache.get(output);
        if (!pending) { pending = gzipAsync(body); gzipCache.set(output, pending); }
        body = await pending;
        res.setHeader("Content-Encoding", "gzip"); res.setHeader("Vary", "Accept-Encoding");
      }
      res.writeHead(status, { "Content-Type": mimeTypes[ext] ?? "application/octet-stream", "Content-Length": body.length });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch (error) {
      const code = error instanceof URIError ? 400 : error?.code === "ENOENT" ? 404 : 500;
      res.writeHead(code); res.end(code === 400 ? "Bad request" : code === 404 ? "Not found" : "Internal error");
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173), server = await createStaticServer();
  server.listen(port, "127.0.0.1", () => console.log(`Static release preview: http://127.0.0.1:${port}`));
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.close());
}
