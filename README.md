# Hiver Email AI — Suggested Response System

An end-to-end AI system that generates customer support email replies, grounded in a dataset of past emails and responses, with a multi-dimensional accuracy evaluation framework.

**Repository:** https://github.com/AkshayPise1112/hiver-test

---

## Quick Start

```bash
npm install
cp .env.example .env   # add your GEMINI_API_KEY
npm run pipeline       # dataset → generate replies → evaluate (full end-to-end)
npm start              # run the HTTP API
```

---

## Approach Overview

| Component | What we built | Why |
|-----------|---------------|-----|
| **Dataset** | 12 training + 6 test synthetic email-reply pairs | Reproducible, privacy-safe, clear ground truth for evaluation |
| **Generator** | Few-shot retrieval + Gemini 2.5 Flash | Grounds replies in real past examples without fine-tuning overhead |
| **Evaluator** | 4-dimension LLM judge + programmatic validation | Captures semantic quality beyond exact-match metrics |

---

## 1. Dataset

**Source:** Hand-authored synthetic data (`npm run generate-data` → `data/dataset.json`)

**Why synthetic?**
- No privacy concerns with real customer emails
- Fully reproducible — reviewers can regenerate identical data
- Each pair has a deliberate, known-good reply so we can evaluate semantic alignment
- Categories (billing, shipping, refund, technical, account) mirror real SaaS support queues

**Structure:**
- `training` (12 pairs) — used as few-shot examples for retrieval
- `test` (6 pairs) — held out; ground-truth replies are never shown to the generator

**Representativeness:** Scenarios cover the highest-volume support topics for B2B SaaS: duplicate charges, shipping delays, refund requests, technical bugs, account management, and compliance (GDPR).

---

## 2. Response Generator (Gen AI)

**Model:** Google Gemini 2.5 Flash via `@google/genai`

**Grounding strategy: Retrieval-augmented few-shot prompting**

1. Tokenize the incoming email
2. Retrieve top-3 most similar training emails using **Jaccard word similarity** (fast, no embedding API)
3. Include those email-reply pairs as few-shot examples in the prompt
4. Ask Gemini to write a reply matching the style and resolution patterns

**Trade-offs considered:**

| Approach | Pros | Cons | Our choice |
|----------|------|------|------------|
| Zero-shot prompt | Simplest | Ignores past replies, inconsistent tone | ❌ |
| Few-shot (fixed examples) | Better style | Not adaptive per email | ❌ |
| **Retrieval + few-shot** | Grounded, adaptive, no training | Retrieval quality depends on similarity metric | ✅ |
| Fine-tuning | Best fit for large datasets | Needs 100s+ examples, slow to iterate in 100 min | ❌ |
| Full RAG with vector DB | Best retrieval at scale | Over-engineered for 12 training examples | ❌ |

**Run generation:**
```bash
npm run generate-replies   # → data/generated_replies.json
```

**HTTP API:**
```bash
curl -X POST http://localhost:3000/generate-reply \
  -H "Content-Type: application/json" \
  -d '{"email":"I was charged twice. Please refund the duplicate."}'
```

Response includes `reply` and `examplesUsed` (which training emails grounded the generation).

---

## 3. Accuracy / Evaluation System

### What does "accurate" mean for a suggested reply?

Exact string match is wrong — two good replies can say the same thing differently. **Accuracy here means:** the generated reply addresses the customer's intent, resolves the issue in a way consistent with what a human agent would do, uses appropriate tone, and provides actionable next steps when needed.

### Metrics (1–5 scale, LLM-as-judge)

| Dimension | Weight | What it measures |
|-----------|--------|------------------|
| **Intent coverage** | 30% | Does the reply address the customer's main concern? |
| **Resolution alignment** | 35% | Semantically similar resolution to ground truth (not verbatim) |
| **Tone** | 15% | Professional and empathetic |
| **Actionability** | 20% | Clear next steps, timelines, or options |

**Composite score** = weighted average of the four dimensions.

### Validation (are the scores real, not arbitrary?)

We cross-check LLM scores with **programmatic metrics** that don't use an LLM:

- **Lexical overlap** (Jaccard) — low overlap with high alignment score is fine (different wording); near-zero overlap with high alignment is suspicious
- **Key-term recall** — important terms from the ground-truth reply (refund, tracking, etc.) should appear in a good generated reply

If LLM scores and programmatic metrics diverge wildly, it signals the judge may be miscalibrated.

### Run evaluation:
```bash
npm run evaluate   # → data/evaluation_report.json + console summary
```

**Output includes:**
- Per-response scores with reasoning
- Overall system score across all test emails
- Metric definitions for reproducibility

---

## Full Pipeline

```bash
npm run pipeline
```

Runs in order:
1. `generate-data` — writes `data/dataset.json`
2. `generate-replies` — writes `data/generated_replies.json`
3. `evaluate` — writes `data/evaluation_report.json`

---

## Project Structure

```
hiver/
├── index.js                    # Express API
├── src/
│   ├── geminiClient.js         # Gemini API wrapper
│   ├── generate_dataset.js     # Creates synthetic dataset
│   ├── retrieval.js            # Jaccard similarity retrieval
│   ├── prompts.js              # Generation + evaluation prompts
│   ├── generateReply.js        # Core generation logic
│   ├── generate_replies.js     # Batch generation on test set
│   ├── evaluate.js             # Multi-dimensional evaluation
│   └── test.js                 # API key smoke test
├── data/
│   ├── dataset.json            # Generated by generate-data
│   ├── generated_replies.json  # Generated by generate-replies
│   └── evaluation_report.json  # Generated by evaluate
└── package.json
```

---

## How AI Tools Were Used

- **Cursor AI** was used during development to scaffold the Express server, Gemini client, and project structure before the timed challenge.
- **Google Gemini 2.5 Flash** powers both reply generation and evaluation (LLM-as-judge).
- All architecture decisions (retrieval strategy, metric design, dataset composition) were made explicitly for this challenge's requirements.

---

## Prerequisites

- Node.js 18+
- Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

```env
GEMINI_API_KEY=your_key_here
PORT=3000
```

Verify setup:
```bash
node src/test.js   # should print: API key works
```

> **Note:** Gemini free tier allows ~5 requests/minute. The built-in rate limiter spaces calls automatically. **Evaluation uses batch mode (1 API call)** by default to avoid limits.

### Rate limit options

| Command | API calls | When to use |
|---------|-----------|-------------|
| `npm run evaluate` | **1** (batch) | Default — fastest, avoids rate limits |
| `npm run evaluate:offline` | **0** | API quota exhausted; uses programmatic metrics only |
| `npm run evaluate:slow` | 6 (one-by-one) | Only if batch mode fails |

If you hit 429 errors: **wait 60 seconds** between `generate-replies` and `evaluate`, or set a longer interval:

```bash
GEMINI_MIN_INTERVAL_MS=15000 npm run generate-replies
```
