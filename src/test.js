import dotenv from "dotenv";
dotenv.config();

const key = process.env.GEMINI_API_KEY;

console.log("=== Gemini API Diagnostics ===\n");

// 1. Key present?
if (!key) {
  console.error("FAIL: GEMINI_API_KEY is missing in .env");
  process.exit(1);
}
console.log(`✓ API key found (${key.slice(0, 6)}...${key.slice(-4)})`);
console.log(`  Key type: ${key.startsWith("AQ.") ? "Auth key (AQ.) — normal for new keys" : key.startsWith("AIza") ? "Standard key (AIza)" : "Unknown format"}`);

// 2. Can we reach Google?
console.log("\nChecking network to Google API...");
try {
  const res = await fetch("https://generativelanguage.googleapis.com/", {
    signal: AbortSignal.timeout(10000),
  });
  console.log(`✓ Can reach generativelanguage.googleapis.com (HTTP ${res.status})`);
} catch (err) {
  console.error("FAIL: Cannot reach Google API — network/firewall/VPN issue");
  console.error(`  ${err.cause?.code || err.message}`);
  console.error("\nFix: turn off VPN, try mobile hotspot, check internet connection.");
  process.exit(1);
}

// 3. API call
console.log("\nTesting Gemini API call...");
try {
  const { askGemini } = await import("./geminiClient.js");
  const result = await askGemini("Reply with exactly: API key works");
  console.log(`✓ API call succeeded: ${result.trim()}`);
} catch (err) {
  console.error(`FAIL: ${err.message}`);
  process.exit(1);
}

console.log("\nAll checks passed.");
