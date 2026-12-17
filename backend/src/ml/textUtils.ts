// Shared bilingual (Bahasa Indonesia + English) NLP & vector math utilities
// used across MindMate's ML pipelines.

export type SparseVector = Record<string, number>;

const STOPWORDS = new Set([
  // Indonesian
  "yang", "dan", "di", "ke", "dari", "ini", "itu", "untuk", "dengan", "pada",
  "adalah", "saya", "aku", "kamu", "kau", "dia", "kita", "kami", "mereka",
  "tidak", "tak", "nggak", "gak", "ga", "enggak", "bukan", "juga", "sudah",
  "udah", "lagi", "akan", "bisa", "dapat", "ada", "atau", "tapi", "tetapi",
  "namun", "karena", "karna", "sebab", "kalau", "kalo", "jika", "bila",
  "saat", "ketika", "waktu", "hari", "jadi", "hanya", "cuma", "saja", "aja",
  "banget", "sangat", "sekali", "terlalu", "lebih", "paling", "masih", "belum",
  "sudah", "pernah", "harus", "perlu", "mau", "ingin", "pengen", "buat",
  "tentang", "seperti", "kayak", "sama", "oleh", "dalam", "luar", "atas",
  "bawah", "sekarang", "tadi", "besok", "kemarin", "terus", "lalu", "kemudian",
  "nya", "ku", "mu", "pun", "lah", "kah", "dong", "deh", "nih", "sih", "ya",
  "iya", "kok", "gitu", "begitu", "begini", "emang", "memang", "mungkin",
  "sebenarnya", "rasanya", "merasa", "rasa", "ngerasa", "merasakan", "banget",
  // English
  "the", "and", "for", "that", "this", "with", "from", "have", "has", "had",
  "was", "were", "are", "is", "am", "be", "been", "being", "not", "but", "or",
  "if", "then", "than", "too", "very", "just", "only", "can", "could", "will",
  "would", "should", "may", "might", "must", "about", "into", "over", "after",
  "before", "between", "under", "again", "further", "once", "here", "there",
  "when", "where", "why", "how", "all", "any", "both", "each", "few", "more",
  "most", "other", "some", "such", "own", "same", "so", "you", "your", "i",
  "me", "my", "we", "our", "they", "their", "them", "he", "she", "it", "its",
  "feel", "feeling", "felt", "today", "really", "like", "just", "been", "dont",
  "don't", "cant", "can't", "im", "i'm", "ive", "i've", "its", "it's",
]);

export const NEGATION_TOKENS = new Set([
  "tidak", "tak", "nggak", "gak", "ga", "enggak", "bukan", "belum", "jangan",
  "tanpa", "tiada", "gk", "tdk", "blm", "ndak", "enggak",
  "not", "no", "never", "neither", "nor", "without", "dont", "don't",
  "doesnt", "doesn't", "didnt", "didn't", "cant", "can't", "wont", "won't",
  "isnt", "isn't", "arent", "aren't", "hardly", "barely",
]);

export const INTENSIFIER_TOKENS: Record<string, number> = {
  // Indonesian
  sangat: 1.4,
  banget: 1.45,
  bgt: 1.45,
  sekali: 1.35,
  terlalu: 1.35,
  parah: 1.5,
  beneran: 1.3,
  sungguh: 1.35,
  amat: 1.35,
  super: 1.4,
  ekstrem: 1.5,
  terus: 1.2,
  selalu: 1.25,
  // English
  very: 1.35,
  extremely: 1.55,
  really: 1.3,
  so: 1.25,
  completely: 1.45,
  totally: 1.4,
  utterly: 1.5,
  deeply: 1.4,
  overwhelmingly: 1.5,
  always: 1.25,
  constantly: 1.35,
};

export const DIMINISHER_TOKENS: Record<string, number> = {
  sedikit: 0.6,
  agak: 0.65,
  lumayan: 0.75,
  dikit: 0.6,
  slightly: 0.6,
  somewhat: 0.65,
  little: 0.65,
  mildly: 0.6,
  kinda: 0.7,
};

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’`]/g, "'")
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const norm = normalizeText(text);
  if (!norm) return [];
  return norm.split(" ").filter((t) => t.length > 0);
}

export function extractContentTokens(text: string): string[] {
  return tokenize(text).filter(
    (t) => t.length >= 3 && !STOPWORDS.has(t) && !/^\d+$/.test(t)
  );
}

export function extractNgrams(tokens: string[], n = 2): string[] {
  const out: string[] = [];
  for (let i = 0; i <= tokens.length - n; i++) {
    out.push(tokens.slice(i, i + n).join(" "));
  }
  return out;
}

/**
 * Build a normalized sparse TF vector combining word unigrams, bigrams,
 * and character 4-grams (for fuzzy Indonesian/English morphological matching).
 */
export function buildTextVector(text: string): SparseVector {
  const tokens = extractContentTokens(text);
  const vec: SparseVector = {};

  for (const t of tokens) {
    vec[`w:${t}`] = (vec[`w:${t}`] || 0) + 1.0;
    // Character 4-grams capture Indonesian prefixes/suffixes (me-, ber-, -kan, -an)
    if (t.length >= 4) {
      for (let i = 0; i <= t.length - 4; i++) {
        const cg = t.slice(i, i + 4);
        vec[`c:${cg}`] = (vec[`c:${cg}`] || 0) + 0.35;
      }
    }
  }

  const bigrams = extractNgrams(tokens, 2);
  for (const bg of bigrams) {
    vec[`b:${bg}`] = (vec[`b:${bg}`] || 0) + 1.4;
  }

  return normalizeVector(vec);
}

export function normalizeVector(vec: SparseVector): SparseVector {
  let normSq = 0;
  for (const key in vec) {
    normSq += vec[key] * vec[key];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) return {};
  const out: SparseVector = {};
  for (const key in vec) {
    out[key] = Number((vec[key] / norm).toFixed(5));
  }
  return out;
}

export function cosineSimilarity(a: SparseVector, b: SparseVector): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const k in a) {
    const va = a[k];
    normA += va * va;
    if (b[k] !== undefined) {
      dot += va * b[k];
    }
  }
  for (const k in b) {
    const vb = b[k];
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function denseCosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Compute TF-IDF scores across a corpus of documents and return top terms.
 */
export function extractTopTfIdfTerms(
  docs: string[],
  topK = 8
): { term: string; score: number; count: number }[] {
  if (docs.length === 0) return [];

  const docFreq: Record<string, number> = {};
  const termFreqTotal: Record<string, number> = {};
  const totalDocs = docs.length;

  for (const doc of docs) {
    const tokens = extractContentTokens(doc);
    const bigrams = extractNgrams(tokens, 2);
    const combined = [...tokens, ...bigrams];
    const seen = new Set<string>();

    for (const term of combined) {
      termFreqTotal[term] = (termFreqTotal[term] || 0) + 1;
      if (!seen.has(term)) {
        docFreq[term] = (docFreq[term] || 0) + 1;
        seen.add(term);
      }
    }
  }

  const scored = Object.entries(termFreqTotal)
    .filter(([, count]) => count >= 1)
    .map(([term, count]) => {
      const df = docFreq[term] || 1;
      const idf = Math.log((totalDocs + 1) / (df + 0.5)) + 1;
      const isBigramBoost = term.includes(" ") ? 1.25 : 1.0;
      return {
        term,
        count,
        score: Number((count * idf * isBigramBoost).toFixed(3)),
      };
    })
    .sort((a, b) => b.score - a.score);

  // Deduplicate single words that are already covered by a higher-scoring bigram
  const result: { term: string; score: number; count: number }[] = [];
  const chosenWords = new Set<string>();
  for (const item of scored) {
    if (result.length >= topK) break;
    if (!item.term.includes(" ") && chosenWords.has(item.term)) continue;
    result.push(item);
    item.term.split(" ").forEach((w) => chosenWords.add(w));
  }
  return result;
}
