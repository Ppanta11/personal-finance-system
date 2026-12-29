const router = require("express").Router();
const Budget = require("../models/Budget");
const { budgetStatus } = require("../utils/budgetStatus");
const { expenseCategories } = require("../utils/categories");
const { toPaisa } = require("../utils/money");
const { fail } = require("../utils/http");
const v = require("../utils/validate");

router.get("/", async (req, res) => {
  const month = v.month(req.query.month);
  res.json({ month, budgets: await budgetStatus(req.user._id, month) });
});

// Creates the budget, or replaces it if one exists for that month and category.
router.put("/", async (req, res) => {
  const body = req.body ?? {};
  const month = v.month(body.month);
  const category = v.oneOf(body.category, ["Overall", ...expenseCategories], "category");
  const amount = toPaisa(body.amount);

  await Budget.updateOne({ user: req.user._id, month, category }, { amount }, { upsert: true });
  const all = await budgetStatus(req.user._id, month);
  res.json({ budget: all.find((b) => b.category === category) });
});

router.delete("/:id", async (req, res) => {
  const result = await Budget.deleteOne({ _id: v.id(req.params.id), user: req.user._id });
  if (!result.deletedCount) fail(404, "Budget not found");
  res.json({ message: "Budget deleted" });
});

module.exports = router;
