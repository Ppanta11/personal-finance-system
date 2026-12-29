// Equal split in paisa. Any leftover paisa goes to the payer's share
// (or the first person, if the payer is not sharing the expense).
function equalSplit(total, memberIds, payerId) {
  const base = Math.floor(total / memberIds.length);
  const shares = memberIds.map((user) => ({ user, amount: base }));
  const extra = total - base * memberIds.length;
  const receiver = shares.find((s) => String(s.user) === String(payerId)) || shares[0];
  receiver.amount += extra;
  return shares;
}

module.exports = { equalSplit };
