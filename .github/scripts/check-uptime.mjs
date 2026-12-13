// Revisa que la API y la página web respondan. Lo usa el flujo monitor.yml,
// y también se puede correr a mano:
//
//   node .github/scripts/check-uptime.mjs http://localhost:3000 http://localhost:4200
//
// Por cada servicio imprime una línea con el resultado. Si alguno falla, termina
// con código 1 y escribe el detalle en el archivo de GITHUB_OUTPUT (si existe).

import { appendFileSync } from "node:fs";

const TIMEOUT_MS = Number(process.env.MONITOR_TIMEOUT_MS ?? 10_000);
const ATTEMPTS = Number(process.env.MONITOR_ATTEMPTS ?? 3);
const RETRY_DELAY_MS = Number(process.env.MONITOR_RETRY_DELAY_MS ?? 10_000);

// Una sola revisión: la API debe responder /health con status "ok"; la web, con un 2xx.
async function checkOnce({ name, url, expectHealth }) {
  const started = Date.now();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const ms = Date.now() - started;
    if (!res.ok)
      return { name, url, ok: false, ms, detail: `respondió ${res.status}` };
    if (expectHealth) {
      const body = await res.json().catch(() => null);
      if (body?.status !== "ok") {
        return {
          name,
          url,
          ok: false,
          ms,
          detail: `estado "${body?.status ?? "ilegible"}"`,
        };
      }
    }
    return { name, url, ok: true, ms, detail: `respondió ${res.status}` };
  } catch (error) {
    const detail =
      error?.name === "TimeoutError"
        ? `sin respuesta en ${TIMEOUT_MS} ms`
        : String(error?.cause?.code ?? error?.message ?? error);
    return { name, url, ok: false, ms: Date.now() - started, detail };
  }
}

// Reintenta antes de dar un servicio por caído, para no avisar por un fallo pasajero.
async function check(target) {
  let result;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    result = await checkOnce(target);
    if (result.ok) return result;
    if (attempt < ATTEMPTS)
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
  }
  return result;
}

const [
  apiUrl = process.env.MONITOR_API_URL,
  webUrl = process.env.MONITOR_WEB_URL,
] = process.argv.slice(2);

const targets = [];
if (apiUrl) {
  targets.push({
    name: "API",
    url: `${apiUrl.replace(/\/+$/, "")}/health`,
    expectHealth: true,
  });
}
if (webUrl) targets.push({ name: "Web", url: webUrl, expectHealth: false });

if (targets.length === 0) {
  console.log(
    "No hay direcciones para revisar (MONITOR_API_URL o MONITOR_WEB_URL).",
  );
} else {
  const results = await Promise.all(targets.map(check));
  for (const r of results) {
    console.log(
      `${r.ok ? "OK   " : "CAÍDO"} ${r.name} ${r.url} (${r.detail}, ${r.ms} ms)`,
    );
  }

  const failed = results.filter((r) => !r.ok);
  if (process.env.GITHUB_OUTPUT) {
    const summary = failed
      .map((r) => `- **${r.name}** \`${r.url}\`: ${r.detail}`)
      .join("\n");
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `down=${failed.length > 0}\nsummary<<FIN\n${summary}\nFIN\n`,
    );
  }
  if (failed.length > 0) process.exitCode = 1;
}
