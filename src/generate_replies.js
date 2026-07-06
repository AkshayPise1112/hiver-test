import { writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { loadDataset } from "./generateReply.js";
import { generateSuggestedReply } from "./generateReply.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, "../data/generated_replies.json");

async function main() {
  const dataset = loadDataset();
  const results = [];

  console.log(`Generating replies for ${dataset.test.length} held-out test emails...\n`);

  for (const item of dataset.test) {
    process.stdout.write(`  ${item.id} (${item.category})... `);
    const { reply, examplesUsed } = await generateSuggestedReply(item.email, {
      trainingPool: dataset.training,
      k: 3,
      excludeId: item.id,
    });

    results.push({
      id: item.id,
      category: item.category,
      subject: item.subject,
      incomingEmail: item.email,
      groundTruthReply: item.reply,
      generatedReply: reply,
      examplesUsed,
    });

    console.log("done");
  }

  const output = {
    generatedAt: new Date().toISOString(),
    model: "gemini-2.5-flash",
    approach: "few-shot retrieval (top-3 similar training emails by Jaccard similarity) + Gemini generation",
    count: results.length,
    results,
  };

  writeFileSync(OUT_PATH, JSON.stringify(output, null, 2));
  console.log(`\nSaved to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
