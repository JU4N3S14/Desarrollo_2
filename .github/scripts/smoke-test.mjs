// Prueba rápida de la app publicada. La usa el flujo smoke-test.yml y también
// se puede correr a mano:
//
//   node .github/scripts/smoke-test.mjs https://mi-api.onrender.com https://mi-web.vercel.app
//
// Si se define EXPECTED_COMMIT, primero espera a que la API publique ese commit.
// Termina con código 1 si alguna comprobación falla.

const ATTEMPTS = Number(process.env.SMOKE_ATTEMPTS ?? 6);
const RETRY_DELAY_MS = Number(process.env.SMOKE_RETRY_DELAY_MS ?? 10_000);
const DEPLOY_WAIT_MS = Number(process.env.SMOKE_DEPLOY_WAIT_MS ?? 25 * 60_000);
const TIMEOUT_MS = 30_000;

const [api, web] = [
  process.argv[2] ?? process.env.MONITOR_API_URL,
  process.argv[3] ?? process.env.MONITOR_WEB_URL,
].map((url) => url?.replace(/\/+$/, ""));

if (!api || !web) {
  console.error("Faltan las direcciones de la API y de la web.");
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, headers = {}) {
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${url} respondió ${res.status}`);
  return res;
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

/** Espera a que Render termine de publicar el commit indicado. */
async function waitForCommit(expected) {
  const deadline = Date.now() + DEPLOY_WAIT_MS;
  let current = "sin respuesta";
  while (Date.now() < deadline) {
    try {
      current = (await (await get(`${api}/version`)).json()).commit;
      if (expected.startsWith(current)) return;
    } catch {
      // La API puede estar reiniciando: se vuelve a intentar.
    }
    await sleep(RETRY_DELAY_MS);
  }
  throw new Error(
    `la API no publicó ${expected.slice(0, 7)} a tiempo (sigue en ${current})`,
  );
}

/** Dirección de la API que quedó compilada dentro de la web. */
async function apiUrlInWeb() {
  const scripts = (text) => text.match(/[\w-]+\.js\b/g) ?? [];
  const pending = scripts(await (await get(web)).text());
  const seen = new Set();
  while (pending.length > 0) {
    const name = pending.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    const code = await (await get(`${web}/${name}`)).text();
    const found = code.match(/apiUrl:\s*["'`]([^"'`]+)/);
    if (found) return found[1];
    pending.push(...scripts(code).filter((s) => /^(main|chunk)-/.test(s)));
  }
  return "ninguna";
}

const checks = {
  "La API y la base de datos responden": async () => {
    const { status } = await (await get(`${api}/health`)).json();
    expect(status === "ok", `/health dice "${status}"`);
  },
  "El catálogo tiene habitaciones": async () => {
    const catalog = await (await get(`${api}/catalog`)).json();
    expect(JSON.stringify(catalog).includes("pricePerNight"), "está vacío");
  },
  "La web abre": async () => {
    const html = await (await get(web)).text();
    expect(html.includes("<app-root"), "no es la página de la app");
  },
  "Recargar una ruta interna no da 404": async () => {
    await get(`${web}/admin/recepcion`);
  },
  "La web apunta a la API correcta": async () => {
    const url = await apiUrlInWeb();
    expect(url === api, `usa ${url} y debería usar ${api}`);
  },
  "La API autoriza a la web (CORS)": async () => {
    const res = await get(`${api}/health`, { Origin: web });
    const allowed = res.headers.get("access-control-allow-origin");
    expect(
      allowed === web,
      `autoriza a ${allowed ?? "nadie"}; revisa CORS_ORIGIN`,
    );
  },
};

/** Reintenta, porque en el plan gratis la API tarda en despertar. */
async function run(check) {
  for (let attempt = 1; ; attempt++) {
    try {
      await check();
      return null;
    } catch (error) {
      if (attempt >= ATTEMPTS) return error.cause?.code ?? error.message;
      await sleep(RETRY_DELAY_MS);
    }
  }
}

let failed = 0;
const report = (name, error) => {
  if (error) failed++;
  console.log(error ? `FALLA ${name}: ${error}` : `OK    ${name}`);
};

if (process.env.EXPECTED_COMMIT) {
  const error = await waitForCommit(process.env.EXPECTED_COMMIT).then(
    () => null,
    (e) => e.message,
  );
  report("La API publicó el commit nuevo", error);
}
for (const [name, check] of Object.entries(checks)) {
  report(name, await run(check));
}
if (failed > 0) process.exitCode = 1;
