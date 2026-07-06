import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { askGemini } from "./geminiClient.js";
import { retrieveSimilarExamples } from "./retrieval.js";
import { buildReplyPrompt } from "./prompts.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATASET_PATH = join(__dirname, "../data/dataset.json");

let cachedDataset = null;

export function loadDataset() {
  if (cachedDataset) return cachedDataset;
  if (!existsSync(DATASET_PATH)) {
    throw new Error("Dataset not found. Run: npm run generate-data");
  }
  cachedDataset = JSON.parse(readFileSync(DATASET_PATH, "utf-8"));
  return cachedDataset;
}

/**
 * Generate a suggested reply grounded in similar past email-reply pairs (few-shot RAG-lite).
 */
export async function generateSuggestedReply(incomingEmail, options = {}) {
  const { trainingPool, k = 3, excludeId = null } = options;

  let examples = [];
  if (trainingPool && trainingPool.length > 0) {
    examples = retrieveSimilarExamples(incomingEmail, trainingPool, k, excludeId);
  } else {
    try {
      const dataset = loadDataset();
      examples = retrieveSimilarExamples(incomingEmail, dataset.training, k, excludeId);
    } catch {
      // No dataset yet — generate without few-shot examples
    }
  }

  const prompt = buildReplyPrompt(incomingEmail, examples);
  const reply = await askGemini(prompt);

  return {
    reply,
    examplesUsed: examples.map((ex) => ({
      id: ex.id,
      category: ex.category,
      similarity: ex.similarity,
    })),
  };
}
