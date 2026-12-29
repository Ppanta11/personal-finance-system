const router = require("express").Router();
const Transaction = require("../models/Transaction");
const { toRupees } = require("../utils/money");
const v = require("../utils/validate");

// Totals and category breakdown for one month (for pie and bar charts).
router.get("/monthly", async (req, res) => {
  const month = v.month(req.query.month);
  const rows = await Transaction.aggregate([
    { $match: { user: req.user._id, date: { $gte: `${month}-01`, $lte: `${month}-31` } } },
    { $group: { _id: { type: "$type", category: "$category" }, total: { $sum: "$amount" } } },
    { $sort: { total: -1 } },
  ]);

  const list = (type) => rows.filter((r) => r._id.type === type);
  const sum = (type) => list(type).reduce((total, r) => total + r.total, 0);
  const shape = (type) => list(type).map((r) => ({ category: r._id.category, amount: toRupees(r.total) }));

  res.json({
    month,
    income: toRupees(sum("income")),
    expense: toRupees(sum("expense")),
    savings: toRupees(sum("income") - sum("expense")),
    expenseByCategory: shape("expense"),
    incomeByCategory: shape("income"),
  });
});

// Income and expense for each of the last N months (for a line chart).
router.get("/trend", async (req, res) => {
  const count = Math.min(24, Math.max(1, parseInt(req.query.months, 10) || 6));
  const [year, month] = v.today().split("-").map(Number);
  const months = Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7)
  );

  const rows = await Transaction.aggregate([
    { $match: { user: req.user._id, date: { $gte: `${months[0]}-01`, $lte: `${months.at(-1)}-31` } } },
    { $group: { _id: { month: { $substrBytes: ["$date", 0, 7] }, type: "$type" }, total: { $sum: "$amount" } } },
  ]);
  const get = (m, type) => toRupees(rows.find((r) => r._id.month === m && r._id.type === type)?.total || 0);

  res.json({ months: months.map((m) => ({ month: m, income: get(m, "income"), expense: get(m, "expense") })) });
});

module.exports = router;
