// Pass 44 (PLAN_ROADMAP_V2.md C6.2d): the address the outside world reaches
// this server at - what a "pay this invoice" link starts with. The server
// cannot know it from a request (the office may be on a LAN address while the
// customer needs the public one), so it is configuration: env APP_BASE_URL,
// an absolute http(s) URL with no path, e.g. https://app.example.com. Read at
// use, never cached, so a test can set it per process.

export const APP_BASE_URL_ENV = "APP_BASE_URL";

function parse(): { url: string | null; problem: string | null } {
  const raw = process.env[APP_BASE_URL_ENV]?.trim();
  if (!raw) {
    return { url: null, problem: "not set" };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { url: null, problem: "not a URL" };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { url: null, problem: "not an http(s) URL" };
  }
  if (parsed.pathname !== "/" || parsed.search || parsed.hash || parsed.username || parsed.password) {
    return { url: null, problem: "not a bare site address (no path, query or credentials)" };
  }
  return { url: parsed.origin, problem: null };
}

/** The site's origin ("https://app.example.com"), or null when APP_BASE_URL is missing or unusable. */
export function getAppBaseUrl(): string | null {
  return parse().url;
}

/** Why APP_BASE_URL cannot be used ("not set", "not a URL", ...), or null when it can. */
export function describeAppBaseUrlProblem(): string | null {
  return parse().problem;
}
