const router = require("express").Router();
const Transaction = require("../models/Transaction");
const UserKeyword = require("../models/UserKeyword");
const { categorize, words } = require("../utils/categorize");
const { categoriesFor, expenseCategories, incomeCategories, FALLBACK } = require("../utils/categories");
const { budgetStatus } = require("../utils/budgetStatus");
const { toPaisa } = require("../utils/money");
const { fail } = require("../utils/http");
const v = require("../utils/validate");

const TYPES = ["income", "expense"];
const METHODS = ["cash", "bank", "wallet"];

async function suggest(userId, description, type) {
  const learned = await UserKeyword.find({ user: userId, type, word: { $in: words(description) } });
  return categorize(description, type, learned);
}

// Remember the category the user chose for the words in this description.
async function learn(userId, description, type, category) {
  if (category === FALLBACK) return;
  const ops = words(description).map((word) => ({
    updateOne: { filter: { user: userId, type, word }, update: { category }, upsert: true },
  }));
  if (ops.length) await UserKeyword.bulkWrite(ops);
}

// Budgets that are at 80% or more, so the screen can show a warning right away.
async function alertsFor(userId, tx) {
  if (tx.type !== "expense") return [];
  const all = await budgetStatus(userId, tx.date.slice(0, 7));
  return all.filter((b) => b.status !== "ok" && (b.category === "Overall" || b.category === tx.category));
}

async function findOwn(req) {
  const tx = await Transaction.findOne({ _id: v.id(req.params.id), user: req.user._id });
  if (!tx) fail(404, "Transaction not found");
  return tx;
}

router.get("/categories", (req, res) => res.json({ expense: expenseCategories, income: incomeCategories }));

router.post("/suggest-category", async (req, res) => {
  const body = req.body ?? {};
  const type = v.oneOf(body.type, TYPES, "type");
  const description = v.text(body.description, "description");
  res.json({ category: await suggest(req.user._id, description, type) });
});

router.get("/", async (req, res) => {
  const { type, category, from, to, q } = req.query;
  const filter = { user: req.user._id };
  if (type) filter.type = v.oneOf(type, TYPES, "type");
  if (category) filter.category = v.text(category, "category");
  if (from) filter.date = { $gte: v.date(from, "from") };
  if (to) filter.date = { ...filter.date, $lte: v.date(to, "to") };
  if (q) {
    const safe = v.text(q, "q").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.description = { $regex: safe, $options: "i" };
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    Transaction.find(filter).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Transaction.countDocuments(filter),
  ]);
  res.json({ items: items.map((t) => t.toPublic()), total, page, pages: Math.ceil(total / limit) });
});

router.post("/", async (req, res) => {
  const body = req.body ?? {};
  const type = v.oneOf(body.type, TYPES, "type");
  const description = v.text(body.description, "description");
  const amount = toPaisa(body.amount);
  const date = body.date ? v.date(body.date) : v.today();
  const method = body.method ? v.oneOf(body.method, METHODS, "method") : "cash";
  const suggested = await suggest(req.user._id, description, type);
  const category = body.category ? v.oneOf(body.category, categoriesFor(type), "category") : suggested;

  const tx = await Transaction.create({ user: req.user._id, type, amount, description, category, method, date });
  if (category !== suggested) await learn(req.user._id, description, type, category);
  res.status(201).json({ transaction: tx.toPublic(), alerts: await alertsFor(req.user._id, tx) });
});

router.get("/:id", async (req, res) => res.json({ transaction: (await findOwn(req)).toPublic() }));

// Send only the fields you want to change.
router.put("/:id", async (req, res) => {
  const body = req.body ?? {};
  const tx = await findOwn(req);
  const oldCategory = tx.category;

  if (body.type !== undefined) tx.type = v.oneOf(body.type, TYPES, "type");
  if (body.description !== undefined) tx.description = v.text(body.description, "description");
  if (body.amount !== undefined) tx.amount = toPaisa(body.amount);
  if (body.date !== undefined) tx.date = v.date(body.date);
  if (body.method !== undefined) tx.method = v.oneOf(body.method, METHODS, "method");
  if (body.category !== undefined) {
    tx.category = v.oneOf(body.category, categoriesFor(tx.type), "category");
  } else if (!categoriesFor(tx.type).includes(tx.category)) {
    tx.category = await suggest(req.user._id, tx.description, tx.type);
  }

  await tx.save();
  if (body.category !== undefined && tx.category !== oldCategory) {
    await learn(req.user._id, tx.description, tx.type, tx.category);
  }
  res.json({ transaction: tx.toPublic(), alerts: await alertsFor(req.user._id, tx) });
});

router.delete("/:id", async (req, res) => {
  await (await findOwn(req)).deleteOne();
  res.json({ message: "Transaction deleted" });
});

module.exports = router;
