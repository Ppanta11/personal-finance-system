// Keyword-based classification: the category with the most matching words wins.
// Words the user has corrected before outweigh the built-in lists.
const { EXPENSE_KEYWORDS, INCOME_KEYWORDS, FALLBACK } = require("./categories");

const STOP_WORDS = new Set(["the", "and", "for", "from", "with", "paid", "pay", "bought", "got", "received", "at", "to", "of", "in", "on", "my", "a", "an", "rs", "npr"]);

function words(description) {
  const all = description.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
  return [...new Set(all.filter((w) => w.length > 1 && !STOP_WORDS.has(w)))];
}

function categorize(description, type, userKeywords = []) {
  const tokens = words(description);
  const lists = type === "income" ? INCOME_KEYWORDS : EXPENSE_KEYWORDS;
  const scores = {};

  for (const [category, keywords] of Object.entries(lists)) {
    const hits = tokens.filter((w) => keywords.includes(w)).length;
    if (hits) scores[category] = hits;
  }
  for (const { word, category } of userKeywords) {
    if (tokens.includes(word)) scores[category] = (scores[category] || 0) + 10;
  }

  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : FALLBACK;
}

module.exports = { categorize, words };
