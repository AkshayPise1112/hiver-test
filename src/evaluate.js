import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { askGeminiJson } from "./geminiClient.js";
import { buildEvaluationPrompt, buildBatchEvaluationPrompt } from "./prompts.js";
import { jaccardSimilarity, tokenize } from "./retrieval.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPLIES_PATH = join(__dirname, "../data/generated_replies.json");
const REPORT_PATH = join(__dirname, "../data/evaluation_report.json");

const WEIGHTS = {
  intent_coverage: 0.30,
  resolution_alignment: 0.35,
  tone: 0.15,
  actionability: 0.20,
};

const args = process.argv.slice(2);
const OFFLINE = args.includes("--offline");
const ONE_BY_ONE = args.includes("--one-by-one");

function lexicalOverlap(generated, groundTruth) {
  return jaccardSimilarity(generated, groundTruth);
}

function keyTermRecall(generated, groundTruth) {
  const truthTerms = tokenize(groundTruth);
  if (truthTerms.length === 0) return 0;
  const generatedSet = new Set(tokenize(generated));
  const hits = truthTerms.filter((t) => generatedSet.has(t)).length;
  return hits / truthTerms.length;
}

function compositeScore(dimensions) {
  return Object.entries(WEIGHTS).reduce(
    (sum, [key, weight]) => sum + dimensions[key] * weight,
    0
  );
}

/** Map programmatic metrics (0–1) to 1–5 scale for offline evaluation */
function offlineDimensions(generated, groundTruth) {
  const overlap = lexicalOverlap(generated, groundTruth);
  const recall = keyTermRecall(generated, groundTruth);
  const alignment = Math.min(5, Math.max(1, Math.round((overlap * 0.4 + recall * 0.6) * 5)));
  return {
    intent_coverage: Math.min(5, Math.max(1, Math.round(recall * 5))),
    resolution_alignment: alignment,
    tone: 4,
    actionability: Math.min(5, Math.max(1, Math.round(overlap * 5))),
    reasoning: `Offline score: lexical overlap ${overlap.toFixed(2)}, key-term recall ${recall.toFixed(2)}. Run without --offline for LLM-judged scores.`,
  };
}

function buildEvaluation(item, llmScores) {
  const programmatic = {
    lexical_overlap: Number(lexicalOverlap(item.generatedReply, item.groundTruthReply).toFixed(3)),
    key_term_recall: Number(keyTermRecall(item.generatedReply, item.groundTruthReply).toFixed(3)),
  };

  const dimensions = {
    intent_coverage: llmScores.intent_coverage,
    resolution_alignment: llmScores.resolution_alignment,
    tone: llmScores.tone,
    actionability: llmScores.actionability,
  };

  return {
    id: item.id,
    category: item.category,
    subject: item.subject,
    scores: { ...dimensions, composite: Number(compositeScore(dimensions).toFixed(2)) },
    programmatic,
    reasoning: llmScores.reasoning,
    generatedReply: item.generatedReply,
    groundTruthReply: item.groundTruthReply,
  };
}

async function evaluateBatch(items) {
  console.log(`Batch mode: 1 API call for ${items.length} replies (avoids rate limits)\n`);
  const prompt = buildBatchEvaluationPrompt(items);
  const scores = await askGeminiJson(prompt);

  if (!Array.isArray(scores)) {
    throw new Error("Expected JSON array from batch evaluation");
  }

  const byId = Object.fromEntries(scores.map((s) => [s.id, s]));
  return items.map((item) => {
    const llm = byId[item.id];
    if (!llm) throw new Error(`Missing scores for ${item.id} in batch response`);
    return buildEvaluation(item, llm);
  });
}

async function evaluateOneByOne(items) {
  console.log(`One-by-one mode: ${items.length} API calls (slower, use only if batch fails)\n`);
  const results = [];
  for (const item of items) {
    process.stdout.write(`  ${item.id}... `);
    const prompt = buildEvaluationPrompt({
      incomingEmail: item.incomingEmail,
      groundTruthReply: item.groundTruthReply,
      generatedReply: item.generatedReply,
      category: item.category,
    });
    const llm = await askGeminiJson(prompt);
    const evaluation = buildEvaluation(item, llm);
    results.push(evaluation);
    console.log(`composite: ${evaluation.scores.composite}/5`);
  }
  return results;
}

function evaluateOffline(items) {
  console.log(`Offline mode: no API calls (programmatic metrics only)\n`);
  return items.map((item) => buildEvaluation(item, offlineDimensions(item.generatedReply, item.groundTruthReply)));
}

function printReport(report) {
  console.log("\n=== EVALUATION REPORT ===\n");
  console.log(`Mode: ${report.mode}`);
  console.log(`Overall system score: ${report.overall.composite} / 5.00`);
  console.log(`  Intent coverage:      ${report.overall.intent_coverage}`);
  console.log(`  Resolution alignment: ${report.overall.resolution_alignment}`);
  console.log(`  Tone:                 ${report.overall.tone}`);
  console.log(`  Actionability:        ${report.overall.actionability}`);
  console.log(`  Avg lexical overlap:  ${report.overall.lexical_overlap} (validation metric)`);
  console.log(`  Avg key-term recall:  ${report.overall.key_term_recall} (validation metric)\n`);

  console.log("Per-response scores:\n");
  for (const r of report.perResponse) {
    console.log(`  ${r.id} [${r.category}] — composite: ${r.scores.composite}/5`);
    console.log(`    intent=${r.scores.intent_coverage} alignment=${r.scores.resolution_alignment} tone=${r.scores.tone} action=${r.scores.actionability}`);
    console.log(`    why: ${r.reasoning}\n`);
  }
}

async function main() {
  if (!existsSync(REPLIES_PATH)) {
    console.error("No generated replies found. Run: npm run generate-replies");
    process.exit(1);
  }

  const { results } = JSON.parse(readFileSync(REPLIES_PATH, "utf-8"));

  let perResponse;
  let mode;

  if (OFFLINE) {
    mode = "offline (programmatic only)";
    perResponse = evaluateOffline(results);
  } else if (ONE_BY_ONE) {
    mode = "one-by-one (LLM judge per reply)";
    perResponse = await evaluateOneByOne(results);
  } else {
    mode = "batch (single LLM call — recommended)";
    process.stdout.write("  Evaluating all replies in one request... ");
    perResponse = await evaluateBatch(results);
    console.log("done");
  }

  const n = perResponse.length;
  const overall = {
    composite: Number((perResponse.reduce((s, r) => s + r.scores.composite, 0) / n).toFixed(2)),
    intent_coverage: Number((perResponse.reduce((s, r) => s + r.scores.intent_coverage, 0) / n).toFixed(2)),
    resolution_alignment: Number((perResponse.reduce((s, r) => s + r.scores.resolution_alignment, 0) / n).toFixed(2)),
    tone: Number((perResponse.reduce((s, r) => s + r.scores.tone, 0) / n).toFixed(2)),
    actionability: Number((perResponse.reduce((s, r) => s + r.scores.actionability, 0) / n).toFixed(2)),
    lexical_overlap: Number((perResponse.reduce((s, r) => s + r.programmatic.lexical_overlap, 0) / n).toFixed(3)),
    key_term_recall: Number((perResponse.reduce((s, r) => s + r.programmatic.key_term_recall, 0) / n).toFixed(3)),
  };

  const report = {
    evaluatedAt: new Date().toISOString(),
    mode,
    metricDefinition: {
      whatAccuracyMeans:
        "A good suggested reply addresses the customer's intent, resolves the issue similarly to what a human would send (semantically, not verbatim), uses appropriate tone, and gives actionable next steps when needed.",
      dimensions: {
        intent_coverage: "Does the reply address the customer's main concern? (weight 30%)",
        resolution_alignment: "Semantic alignment with ground-truth reply — same resolution, not same words (weight 35%)",
        tone: "Professional and empathetic (weight 15%)",
        actionability: "Clear next steps, timelines, or options when appropriate (weight 20%)",
      },
      validationMetrics: {
        lexical_overlap: "Jaccard word overlap between generated and ground truth",
        key_term_recall: "Fraction of key terms from ground truth present in generated reply",
      },
      compositeFormula: "Weighted average of the four judged dimensions (1–5 scale)",
    },
    overall,
    perResponse,
  };

  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  printReport(report);
  console.log(`Full report saved to ${REPORT_PATH}`);
}

main().catch((err) => {
  console.error(err.message || err);
  console.error("\nTips if rate limited:");
  console.error("  1. Daily quota hit? Use: npm run evaluate:offline");
  console.error("  2. Per-minute limit? Wait 60s, then: npm run evaluate");
  console.error("  3. Try another model in .env: GEMINI_MODEL=gemini-2.0-flash");
  console.error("  4. Don't run generate-replies and evaluate back-to-back");
  process.exit(1);
});
