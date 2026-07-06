/**
 * Global rate limiter for Gemini free tier (~5 requests/min per model).
 * Proactively spaces requests instead of only reacting to 429s.
 */

const MIN_INTERVAL_MS = Number(process.env.GEMINI_MIN_INTERVAL_MS || 13000);
let lastRequestAt = 0;

export function resetSlot() {
  lastRequestAt = 0;
}

export async function waitForSlot() {
  const now = Date.now();
  const elapsed = now - lastRequestAt;
  if (elapsed < MIN_INTERVAL_MS) {
    const wait = MIN_INTERVAL_MS - elapsed;
    process.stdout.write(`  (waiting ${Math.ceil(wait / 1000)}s for rate limit) `);
    await sleep(wait);
  }
  lastRequestAt = Date.now();
}

export function parseRetryDelayMs(err) {
  try {
    const raw = err.message || "";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const body = JSON.parse(jsonMatch[0]);
      const details = body?.error?.details || [];
      for (const d of details) {
        if (d["@type"]?.includes("RetryInfo") && d.retryDelay) {
          const sec = parseFloat(String(d.retryDelay).replace("s", ""));
          if (!isNaN(sec)) return Math.ceil(sec * 1000) + 1000;
        }
      }
      const msg = body?.error?.message || "";
      const retryIn = msg.match(/retry in ([\d.]+)s/i);
      if (retryIn) return Math.ceil(parseFloat(retryIn[1]) * 1000) + 1000;
    }
  } catch {
    // fall through
  }
  return 20000;
}

/** Returns true when the daily quota is exhausted (retrying won't help until tomorrow). */
export function isDailyQuotaExhausted(err) {
  const msg = String(err.message || "");
  return msg.includes("PerDay") || msg.includes("PerDayPerProject");
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
