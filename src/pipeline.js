import { spawn } from "child_process";
import { resetSlot } from "./src/rateLimiter.js";

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", shell: true });
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`))));
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const COOLDOWN_SEC = Number(process.env.PIPELINE_COOLDOWN_SEC || 70);

async function main() {
  await run("npm", ["run", "generate-data"]);
  await run("npm", ["run", "generate-replies"]);

  console.log(`\n⏳ Waiting ${COOLDOWN_SEC}s for Gemini rate limit cooldown before evaluation...`);
  resetSlot();
  await sleep(COOLDOWN_SEC * 1000);

  await run("npm", ["run", "evaluate"]);
  console.log("\n✓ Pipeline complete.");
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
