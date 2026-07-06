const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "could",
  "should", "may", "might", "i", "me", "my", "we", "our", "you", "your",
  "they", "them", "their", "it", "its", "this", "that", "to", "of", "in",
  "for", "on", "with", "at", "by", "from", "as", "and", "or", "but", "not",
  "hi", "hello", "thanks", "thank", "please", "dear", "regards",
]);

function tokenize(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(a, b) {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const word of setA) {
    if (setB.has(word)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Retrieve top-k similar past email-reply pairs from the training pool.
 * Uses lexical Jaccard similarity — fast, no embeddings API needed.
 */
export function retrieveSimilarExamples(incomingEmail, trainingPool, k = 3, excludeId = null) {
  return trainingPool
    .filter((item) => item.id !== excludeId)
    .map((item) => ({
      item,
      score: jaccardSimilarity(incomingEmail, item.email),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(({ item, score }) => ({ ...item, similarity: score }));
}

export { tokenize, jaccardSimilarity };
