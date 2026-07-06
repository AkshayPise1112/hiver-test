import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { waitForSlot, parseRetryDelayMs, resetSlot, isDailyQuotaExhausted } from "./rateLimiter.js";
import { formatGeminiError } from "./formatError.js";

dotenv.config();

export const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
export const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function askGemini(prompt, model = DEFAULT_MODEL, retries = 3) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    await waitForSlot();
    try {
      const response = await client.models.generateContent({
        model,
        contents: prompt,
      });
      return response.text;
    } catch (err) {
      lastErr = err;

      if (isDailyQuotaExhausted(err)) {
        throw new Error(formatGeminiError(err));
      }

      const isDenied = err.status === 403 || String(err.message).includes("403");
      if (isDenied) {
        throw new Error(formatGeminiError(err));
      }

      const isNetwork =
        err.message === "fetch failed" ||
        err.cause?.code === "UND_ERR_CONNECT_TIMEOUT" ||
        err.cause?.code === "ENOTFOUND";
      if (isNetwork) {
        throw new Error(formatGeminiError(err));
      }

      const isRateLimit = err.status === 429 || String(err.message).includes("429");
      if (isRateLimit && attempt < retries) {
        const wait = parseRetryDelayMs(err) + 2000 * attempt;
        console.warn(`\n  Rate limited — waiting ${Math.ceil(wait / 1000)}s before retry (${attempt + 1}/${retries})...`);
        await sleep(wait);
        resetSlot();
        continue;
      }

      throw new Error(formatGeminiError(err));
    }
  }
  throw new Error(formatGeminiError(lastErr));
}

export async function askGeminiJson(prompt, model = DEFAULT_MODEL) {
  const text = await askGemini(prompt, model);
  const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!match) throw new Error(`No JSON in model response: ${text.slice(0, 200)}`);
  return JSON.parse(match[0]);
}
