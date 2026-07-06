/** Turn SDK/network errors into a clear user-facing message. */
export function formatGeminiError(err) {
  const msg = String(err?.message || err);
  const cause = err?.cause;
  const causeCode = cause?.code || "";
  const causeMsg = String(cause?.message || "");

  // Network can't reach Google (VPN, firewall, no internet, DNS)
  if (
    msg === "fetch failed" ||
    causeCode === "UND_ERR_CONNECT_TIMEOUT" ||
    causeCode === "ENOTFOUND" ||
    causeCode === "ECONNREFUSED" ||
    causeMsg.includes("Connect Timeout")
  ) {
    return (
      "Network error: cannot reach Google Gemini API. " +
      "Check your internet connection, turn off VPN, try mobile hotspot, " +
      "or ensure generativelanguage.googleapis.com is not blocked."
    );
  }

  if (err?.status === 403 || msg.includes("403") || msg.includes("PERMISSION_DENIED")) {
    return (
      "API access denied (403). Your Google project may be blocked. " +
      "In AI Studio (https://aistudio.google.com/apikey): check if key shows 'Blocked', " +
      "create a new project, and restrict key to 'Gemini API only'."
    );
  }

  if (err?.status === 429 || msg.includes("429") || msg.includes("quota")) {
    return (
      "API quota exceeded (429). Wait 60 seconds or until tomorrow, " +
      "or try GEMINI_MODEL=gemini-2.0-flash in .env"
    );
  }

  if (err?.status === 401 || msg.includes("401") || msg.includes("API key not valid")) {
    return "Invalid API key (401). Check GEMINI_API_KEY in .env and restart the server.";
  }

  return msg;
}
