const router = require("express").Router();
const Group = require("../models/Group");
const User = require("../models/User");
const { equalSplit } = require("../utils/split");
const { netBalances, simplifyDebts } = require("../utils/debts");
const { toPaisa, toRupees } = require("../utils/money");
const { fail } = require("../utils/http");
const v = require("../utils/validate");

// Only members can see or change a group.
async function findGroup(req) {
  const group = await Group.findOne({ _id: v.id(req.params.id, "group id"), members: req.user._id });
  if (!group) fail(404, "Group not found");
  return group;
}

const isMember = (group, userId) => group.members.some((m) => String(m) === String(userId));

function member(group, userId, field) {
  v.id(userId, field);
  if (!isMember(group, userId)) fail(400, `${field} is not a member of this group`);
  return userId;
}

async function view(group) {
  const users = await User.find({ _id: { $in: group.members } });
  const byId = new Map(users.map((u) => [u.id, u.toPublic()]));
  const who = (id) => byId.get(String(id));
  const net = netBalances(group.members, group.expenses, group.settlements);

  return {
    id: group.id,
    name: group.name,
    createdBy: String(group.createdBy),
    members: group.members.map(who),
    expenses: group.expenses.map((e) => ({
      id: e.id,
      description: e.description,
      amount: toRupees(e.amount),
      paidBy: who(e.paidBy),
      splitType: e.splitType,
      shares: e.shares.map((s) => ({ user: who(s.user), amount: toRupees(s.amount) })),
      date: e.date,
    })),
    settlements: group.settlements.map((s) => ({
      id: s.id, from: who(s.from), to: who(s.to), amount: toRupees(s.amount), date: s.date,
    })),
    balances: group.members.map((m) => ({ user: who(m), balance: toRupees(net.get(String(m))) })),
    suggestedPayments: simplifyDebts(net).map((p) => ({
      from: who(p.from), to: who(p.to), amount: toRupees(p.amount),
    })),
  };
}

router.get("/", async (req, res) => {
  const groups = await Group.find({ members: req.user._id }).sort("-createdAt");
  res.json({
    groups: groups.map((g) => {
      const net = netBalances(g.members, g.expenses, g.settlements);
      return { id: g.id, name: g.name, memberCount: g.members.length, myBalance: toRupees(net.get(req.user.id)) };
    }),
  });
});

router.post("/", async (req, res) => {
  const name = v.text((req.body ?? {}).name, "name", 60);
  const group = await Group.create({ name, createdBy: req.user._id, members: [req.user._id] });
  res.status(201).json({ group: await view(group) });
});

router.get("/:id", async (req, res) => res.json({ group: await view(await findGroup(req)) }));

router.post("/:id/members", async (req, res) => {
  const group = await findGroup(req);
  if (String(group.createdBy) !== req.user.id) fail(403, "Only the group creator can add members");
  const email = v.text((req.body ?? {}).email, "email").toLowerCase();
  const user = await User.findOne({ email });
  if (!user) fail(404, "No account with that email. Ask them to sign up first.");
  if (isMember(group, user._id)) fail(409, "Already a member");
  group.members.push(user._id);
  await group.save();
  res.status(201).json({ group: await view(group) });
});

router.post("/:id/expenses", async (req, res) => {
  const body = req.body ?? {};
  const group = await findGroup(req);
  const description = v.text(body.description, "description");
  const amount = toPaisa(body.amount);
  const paidBy = body.paidBy ? member(group, body.paidBy, "paidBy") : req.user.id;
  const splitType = v.oneOf(body.splitType ?? "equal", ["equal", "custom"], "splitType");
  const date = body.date ? v.date(body.date) : v.today();

  let shares;
  if (splitType === "equal") {
    // splitBetween is optional; without it, everyone in the group shares.
    const list = body.splitBetween ?? group.members.map(String);
    if (!Array.isArray(list) || !list.length) fail(400, "splitBetween must be a list of member ids");
    const ids = [...new Set(list.map((id) => String(member(group, id, "splitBetween"))))];
    shares = equalSplit(amount, ids, paidBy);
  } else {
    if (!Array.isArray(body.shares) || !body.shares.length) fail(400, "shares is required for a custom split");
    shares = body.shares.map((s) => ({
      user: member(group, s?.user, "shares.user"),
      amount: toPaisa(s?.amount, "shares.amount", { allowZero: true }),
    }));
    if (new Set(shares.map((s) => s.user)).size !== shares.length) fail(400, "A member appears twice in shares");
    const sum = shares.reduce((total, s) => total + s.amount, 0);
    if (sum !== amount) fail(400, `Shares add up to ${toRupees(sum)}, but the amount is ${toRupees(amount)}`);
  }

  group.expenses.push({ description, amount, paidBy, createdBy: req.user._id, splitType, shares, date });
  await group.save();
  res.status(201).json({ group: await view(group) });
});

router.delete("/:id/expenses/:expenseId", async (req, res) => {
  const group = await findGroup(req);
  const expense = group.expenses.id(v.id(req.params.expenseId, "expense id"));
  if (!expense) fail(404, "Expense not found");
  const allowed = [expense.createdBy, expense.paidBy, group.createdBy].map(String);
  if (!allowed.includes(req.user.id)) fail(403, "You cannot delete this expense");
  expense.deleteOne();
  await group.save();
  res.json({ group: await view(group) });
});

// Mark a payment between two members as done.
router.post("/:id/settlements", async (req, res) => {
  const body = req.body ?? {};
  const group = await findGroup(req);
  const from = member(group, body.from, "from");
  const to = member(group, body.to, "to");
  if (from === to) fail(400, "from and to must be different people");
  if (![from, to].includes(req.user.id)) fail(403, "Only the payer or receiver can mark this as paid");
  const amount = toPaisa(body.amount);

  const net = netBalances(group.members, group.expenses, group.settlements);
  const most = Math.min(-net.get(from), net.get(to));
  if (amount > most) fail(400, `Amount is more than what is owed (${toRupees(Math.max(0, most))})`);

  group.settlements.push({ from, to, amount, date: v.today() });
  await group.save();
  res.status(201).json({ group: await view(group) });
});

module.exports = router;
