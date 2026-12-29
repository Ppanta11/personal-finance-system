const Budget = require("../models/Budget");
const Transaction = require("../models/Transaction");
const { toRupees } = require("./money");

async function spentByCategory(userId, month) {
  const rows = await Transaction.aggregate([
    { $match: { user: userId, type: "expense", date: { $gte: `${month}-01`, $lte: `${month}-31` } } },
    { $group: { _id: "$category", total: { $sum: "$amount" } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.total]));
}

// Threshold-based detection: warning at 80% of a budget, exceeded at 100%.
async function budgetStatus(userId, month) {
  const [budgets, spent] = await Promise.all([
    Budget.find({ user: userId, month }).sort("category"),
    spentByCategory(userId, month),
  ]);
  const overall = [...spent.values()].reduce((a, b) => a + b, 0);

  return budgets.map((b) => {
    const used = b.category === "Overall" ? overall : spent.get(b.category) || 0;
    const ratio = used / b.amount;
    const status = ratio >= 1 ? "exceeded" : ratio >= 0.8 ? "warning" : "ok";
    return {
      id: b.id,
      month,
      category: b.category,
      budget: toRupees(b.amount),
      spent: toRupees(used),
      remaining: toRupees(b.amount - used),
      percentUsed: Math.floor(ratio * 1000) / 10,
      status,
    };
  });
}

module.exports = { budgetStatus };
