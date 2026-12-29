// Net balance: positive means the group owes this member, negative means they owe.
function netBalances(memberIds, expenses, settlements) {
  const net = new Map(memberIds.map((id) => [String(id), 0]));
  const add = (id, amount) => net.set(String(id), (net.get(String(id)) || 0) + amount);

  for (const e of expenses) {
    add(e.paidBy, e.amount);
    for (const s of e.shares) add(s.user, -s.amount);
  }
  for (const s of settlements) {
    add(s.from, s.amount);
    add(s.to, -s.amount);
  }
  return net;
}

// Greedy debt simplification: repeatedly match the largest debtor with the
// largest creditor. Each payment clears at least one of them, so n members
// need at most n - 1 payments.
function simplifyDebts(net) {
  const creditors = [];
  const debtors = [];
  for (const [user, amount] of net) {
    if (amount > 0) creditors.push({ user, amount });
    if (amount < 0) debtors.push({ user, amount: -amount });
  }

  const payments = [];
  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.amount - a.amount);
    debtors.sort((a, b) => b.amount - a.amount);
    const amount = Math.min(creditors[0].amount, debtors[0].amount);
    payments.push({ from: debtors[0].user, to: creditors[0].user, amount });
    creditors[0].amount -= amount;
    debtors[0].amount -= amount;
    if (!creditors[0].amount) creditors.shift();
    if (!debtors[0].amount) debtors.shift();
  }
  return payments;
}

module.exports = { netBalances, simplifyDebts };
