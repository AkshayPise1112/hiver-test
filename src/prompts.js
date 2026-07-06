export function buildReplyPrompt(incomingEmail, examples = []) {
  const exampleBlock = examples
    .map(
      (ex, i) =>
        `Example ${i + 1} (${ex.category}):\n` +
        `Customer email:\n${ex.email}\n\n` +
        `Support reply sent:\n${ex.reply}`
    )
    .join("\n\n---\n\n");

  return `You are a customer support agent for a SaaS product. Write a suggested reply to the incoming email below.

Rules:
- Be professional, empathetic, and concise.
- Address the customer's specific concern directly.
- Include concrete next steps or timelines when appropriate.
- Match the tone and resolution style shown in the examples.
- Do not invent policies not implied by the examples or email.
- Sign off warmly (e.g. "Best regards, Support Team").

${examples.length > 0 ? `Here are similar past emails and the replies that were sent:\n\n${exampleBlock}\n\n---\n\n` : ""}Incoming email to reply to:
${incomingEmail}

Write only the suggested reply (no preamble or explanation).`;
}

export function buildEvaluationPrompt({ incomingEmail, groundTruthReply, generatedReply, category }) {
  return `You are evaluating a customer support AI system. Score the GENERATED reply against the GROUND TRUTH reply for the same incoming email.

Category: ${category}

Incoming customer email:
${incomingEmail}

Ground truth reply (what a human agent actually sent):
${groundTruthReply}

Generated reply (AI suggestion):
${generatedReply}

Score each dimension from 1 (poor) to 5 (excellent):

1. **intent_coverage** — Does the generated reply address the customer's main request/concern?
2. **resolution_alignment** — Semantically, does it resolve the issue similarly to the ground truth? (Exact wording is NOT required.)
3. **tone** — Is it appropriately professional and empathetic?
4. **actionability** — Does it give clear, useful next steps when the situation calls for them?

Also provide a brief **reasoning** string explaining the scores.

Respond with ONLY valid JSON in this exact shape:
{
  "intent_coverage": <1-5>,
  "resolution_alignment": <1-5>,
  "tone": <1-5>,
  "actionability": <1-5>,
  "reasoning": "<one or two sentences>"
}`;
}

export function buildBatchEvaluationPrompt(items) {
  const cases = items
    .map(
      (item, i) =>
        `### Case ${i + 1} — id: "${item.id}", category: ${item.category}
Incoming email:
${item.incomingEmail}

Ground truth reply:
${item.groundTruthReply}

Generated reply:
${item.generatedReply}`
    )
    .join("\n\n");

  return `You are evaluating a customer support AI system. Score each GENERATED reply against its GROUND TRUTH reply.

For each case, score 1 (poor) to 5 (excellent):
- intent_coverage: addresses the customer's main concern?
- resolution_alignment: semantically similar resolution to ground truth (exact wording NOT required)
- tone: professional and empathetic?
- actionability: clear next steps when needed?

${cases}

Respond with ONLY a JSON array, one object per case in order:
[
  {
    "id": "<case id>",
    "intent_coverage": <1-5>,
    "resolution_alignment": <1-5>,
    "tone": <1-5>,
    "actionability": <1-5>,
    "reasoning": "<one or two sentences>"
  }
]`;
}
