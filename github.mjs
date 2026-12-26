// Public metadata only. No file contents, commit text, names or credentials
// are copied into an exhibit. Never follow an API URL supplied by a response.
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 12000;
const modes = new Map([
  ["100644", "blob"], ["100755", "blob"], ["120000", "blob"],
  ["040000", "tree"], ["160000", "commit"],
]);

function requireValue(ok, code = "format") {
  if (!ok) throw new Error(code);
}

export function parseRepo(value) {
  requireValue(typeof value === "string", "url");
  const match = /^https:\/\/github\.com\/([a-zA-Z0-9][a-zA-Z0-9_-]{0,38})\/([a-zA-Z0-9_.-]+)\/?$/.exec(value.trim());
  requireValue(match, "url");
  const name = match[2].replace(/\.git$/, "");
  requireValue(name && name.length <= 100 && name !== "." && name !== "..", "url");
  return match[1] + "/" + name;
}

function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
}

async function getJSON(url, fetcher, signal) {
  checkAbort(signal);
  let response;
  try {
    response = await fetcher(url, {
      headers: { Accept: "application/vnd.github+json" },
      credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
      cache: "no-store", signal,
    });
  } catch {
    checkAbort(signal);
    throw new Error("network");
  }
  if (!response.ok || signal?.aborted || Number(response.headers.get("Content-Length")) > MAX_BYTES) {
    response.body?.cancel().catch(() => {});
    checkAbort(signal);
    const status = response.status;
    if (status === 403 || status === 429) {
      const error = new Error("rate");
      const reset = response.headers.get("x-ratelimit-reset");
      if (response.headers.get("x-ratelimit-remaining") === "0" && /^\d{10}$/.test(reset)) {
        const delay = Number(reset) * 1000 - Date.now();
        if (delay > 0 && delay <= 86400000) error.resetAt = Number(reset) * 1000;
      }
      throw error;
    }
    if (status === 404 || status === 401) throw new Error("private");
    if (status === 409) throw new Error("empty");
    throw new Error(response.ok ? "size" : "network");
  }
  requireValue(response.status === 200 && response.body);
  // The header can be absent, or count compressed rather than decoded bytes.
  const reader = response.body.getReader();
  const cancel = () => reader.cancel().catch(() => {});
  signal?.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0, text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read().catch(() => {
        checkAbort(signal);
        throw new Error("network");
      });
      checkAbort(signal);
      if (done) break;
      bytes += value.byteLength;
      requireValue(bytes <= MAX_BYTES, "size");
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    cancel();
    checkAbort(signal);
    if (error instanceof SyntaxError || error instanceof TypeError) throw new Error("format");
    throw error;
  } finally {
    signal?.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

function oid(value) {
  requireValue(typeof value === "string" && /^[0-9a-f]{40}$/.test(value));
  return value;
}

function utcDay(value) {
  requireValue(typeof value === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value));
  const time = Date.parse(value);
  requireValue(Number.isFinite(time) &&
    new Date(value.slice(0, 10)).toISOString().slice(0, 10) === value.slice(0, 10));
  return new Date(time).toISOString().slice(0, 10);
}

function firstParents(rows, limit) {
  requireValue(Array.isArray(rows) && rows.length <= 100);
  requireValue(rows.length, "empty");
  const commits = new Map();
  for (const row of rows) {
    const sha = oid(row?.sha);
    requireValue(!commits.has(sha) && Array.isArray(row.parents));
    const parent = row.parents.length ? oid(row.parents[0]?.sha) : null;
    requireValue(parent !== sha);
    commits.set(sha, {
      sha, parent, tree: oid(row.commit?.tree?.sha),
      date: utcDay(row.commit?.committer?.date),
    });
  }
  // The list interleaves branches. Follow IDs, never timestamps or adjacency.
  const chain = [], seen = new Set();
  let current = rows[0].sha;
  while (commits.has(current) && chain.length < limit) {
    seen.add(current);
    const frame = commits.get(current);
    chain.push(frame);
    current = frame.parent;
    requireValue(!seen.has(current));
  }
  const stop = chain.length === limit ? "limit" : current === null ? "root" : "gap";
  return { frames: chain.reverse(), stop };
}

function filesOf(data, tree, sizes) {
  requireValue(data?.truncated !== true, "truncated");
  requireValue(data?.truncated === false && data.sha === tree && Array.isArray(data.tree));
  const files = [], paths = new Map();
  for (const entry of data.tree) {
    const path = entry?.path;
    requireValue(typeof path === "string" && !paths.has(path) &&
      !/[\x00-\x1f\x7f\\\ud800-\udfff]/u.test(path) &&
      path.split("/").every(part => part && part !== "." && part !== ".."));
    requireValue(modes.has(entry.mode) && modes.get(entry.mode) === entry.type);
    paths.set(path, entry.type);
    const sha = oid(entry.sha);
    if (entry.mode !== "100644" && entry.mode !== "100755") continue;
    requireValue(files.length < MAX_FILES, "size");
    requireValue(Number.isSafeInteger(entry.size) && entry.size >= 0);
    requireValue(!sizes.has(sha) || sizes.get(sha) === entry.size);
    sizes.set(sha, entry.size);
    files.push([path, entry.size, sha]);
  }
  for (const path of paths.keys()) {
    const i = path.lastIndexOf("/");
    if (i !== -1) requireValue(paths.get(path.slice(0, i)) === "tree");
  }
  return files.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}

/** One commit-list request and one request per distinct root tree, at most 13.
 * A gap is a shorter continuous exhibit, never an invented parent edge.
 */
export async function collect(url, {
  limit = 8, signal, previousLive, onProgress = () => {}, fetcher = globalThis.fetch,
} = {}) {
  const slug = parseRepo(url);
  requireValue(Number.isInteger(limit) && limit >= 3 && limit <= 12, "limit");
  const get = path => getJSON("https://api.github.com/repos/" + slug + path, fetcher, signal);
  const { frames, stop } = firstParents(await get("/commits?per_page=100"), limit);
  const trees = new Map(), sizes = new Map();
  // Always refresh the commit chain. Reuse only matching live trees on it.
  if (previousLive?.slug === slug) {
    const needed = new Set(frames.map(frame => frame.tree));
    for (const {tree, files} of previousLive.frames) {
      if (!needed.has(tree)) continue;
      trees.set(tree, files);
      for (const [, size, sha] of files) sizes.set(sha, size);
    }
  }
  let done = 0;
  for (const frame of frames) {
    checkAbort(signal);
    if (!trees.has(frame.tree)) {
      const data = await get("/git/trees/" + frame.tree + "?recursive=1");
      trees.set(frame.tree, filesOf(data, frame.tree, sizes));
    }
    frame.files = trees.get(frame.tree);
    onProgress(++done, frames.length);
  }
  checkAbort(signal);
  return { slug, frames, stop };
}
