// Run with: npm test   (MongoDB must be running)
// Uses its own database, personal_finance_test, and deletes it afterwards.
const test = require("node:test");
const assert = require("node:assert");
const mongoose = require("mongoose");
const app = require("../app");
const { simplifyDebts } = require("../utils/debts");

process.env.JWT_SECRET = "test-secret";
const URI = "mongodb://127.0.0.1:27017/personal_finance_test";
let server, base;

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: typeof body === "string" ? body : body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

test.before(async () => {
  await mongoose.connect(URI);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
});

const users = {};
const signUp = async (name) => {
  const r = await call("POST", "/auth/register", { name, email: `${name}@test.com`, password: "password123" });
  assert.equal(r.status, 201);
  users[name] = { token: r.data.token, id: r.data.user.id };
};

test("authentication", async () => {
  for (const name of ["asha", "bimal", "chandra", "outsider"]) await signUp(name);
  const dup = await call("POST", "/auth/register", { name: "x", email: "ASHA@test.com", password: "password123" });
  assert.equal(dup.status, 409);
  assert.equal((await call("POST", "/auth/login", { email: "asha@test.com", password: "nope" })).status, 401);
  assert.equal((await call("POST", "/auth/login", { email: { $ne: null }, password: "x" })).status, 400);
  assert.equal((await call("GET", "/transactions")).status, 401);
  assert.equal((await call("POST", "/auth/login", "{bad json")).status, 400);

  const login = await call("POST", "/auth/login", { email: "asha@test.com", password: "password123" });
  assert.equal(login.status, 200);
  assert.equal((await call("POST", "/auth/logout", null, login.data.token)).status, 200);
  assert.equal((await call("GET", "/auth/me", null, login.data.token)).status, 401);
  users.asha.token = (await call("POST", "/auth/login", { email: "asha@test.com", password: "password123" })).data.token;
});

test("transactions, categorization and budget alerts", async () => {
  const t = users.asha.token;
  const month = "2026-12";
  assert.equal((await call("PUT", "/budgets", { month, category: "Food", amount: 1000 }, t)).status, 200);

  const add = (description, amount, extra) =>
    call("POST", "/transactions", { type: "expense", description, amount, date: "2026-12-10", ...extra }, t);

  const momo = await add("Momo lunch", 800);
  assert.equal(momo.data.transaction.category, "Food");
  assert.equal(momo.data.alerts[0].status, "warning");

  const more = await add("coffee", 200);
  assert.equal(more.data.alerts[0].status, "exceeded");

  const unknown = await add("Bhatbhateni visit", 50.55);
  assert.equal(unknown.data.transaction.category, "Uncategorized");
  const fixed = await call("PUT", `/transactions/${unknown.data.transaction.id}`, { category: "Shopping" }, t);
  assert.equal(fixed.data.transaction.category, "Shopping");
  const learned = await call("POST", "/transactions/suggest-category", { type: "expense", description: "bhatbhateni" }, t);
  assert.equal(learned.data.category, "Shopping");

  await call("POST", "/transactions", { type: "income", description: "Monthly salary", amount: 20000, date: "2026-12-01" }, t);
  const search = await call("GET", "/transactions?q=momo&type=expense&from=2026-12-01&to=2026-12-31", null, t);
  assert.equal(search.data.total, 1);
  assert.equal((await call("GET", "/transactions?q=(", null, t)).status, 200);

  const report = await call("GET", `/reports/monthly?month=${month}`, null, t);
  assert.equal(report.data.income, 20000);
  assert.equal(report.data.expense, 1050.55);
  assert.equal(report.data.savings, 18949.45);
  assert.equal((await call("GET", "/reports/trend?months=3", null, t)).data.months.length, 3);

  assert.equal((await add("x", -5)).status, 400);
  assert.equal((await add("x", "5")).status, 400);
  assert.equal((await add("x", 5, { date: "2026-02-30" })).status, 400);
  // Another user cannot see or delete it.
  const other = users.outsider.token;
  assert.equal((await call("GET", `/transactions/${momo.data.transaction.id}`, null, other)).status, 404);
  assert.equal((await call("DELETE", `/transactions/${momo.data.transaction.id}`, null, other)).status, 404);
  assert.equal((await call("DELETE", `/transactions/${momo.data.transaction.id}`, null, t)).status, 200);
});

test("group splits, debt simplification and settlements", async () => {
  const { asha, bimal, chandra, outsider } = users;
  const gid = (await call("POST", "/groups", { name: "Flat" }, asha.token)).data.group.id;
  for (const name of ["bimal", "chandra"]) {
    assert.equal((await call("POST", `/groups/${gid}/members`, { email: `${name}@test.com` }, asha.token)).status, 201);
  }
  assert.equal((await call("GET", `/groups/${gid}`, null, outsider.token)).status, 404);

  const equal = await call("POST", `/groups/${gid}/expenses`, { description: "Dinner", amount: 100 }, asha.token);
  assert.deepEqual(equal.data.group.expenses[0].shares.map((s) => s.amount), [33.34, 33.33, 33.33]);

  const shares = [{ user: asha.id, amount: 20 }, { user: chandra.id, amount: 40 }];
  const bad = await call("POST", `/groups/${gid}/expenses`, { description: "Gas", amount: 70, splitType: "custom", shares }, bimal.token);
  assert.equal(bad.status, 400);
  const ok = await call("POST", `/groups/${gid}/expenses`, { description: "Gas", amount: 60, splitType: "custom", shares }, bimal.token);
  const g = ok.data.group;
  assert.deepEqual(g.balances.map((b) => b.balance), [46.66, 26.67, -73.33]);
  assert.equal(g.suggestedPayments.length, 2);

  const [first, second] = g.suggestedPayments;
  const pay = (p, token, amount = p.amount) =>
    call("POST", `/groups/${gid}/settlements`, { from: p.from.id, to: p.to.id, amount }, token);
  assert.equal((await pay(first, chandra.token, 999)).status, 400);
  assert.equal((await pay(first, chandra.token)).status, 201);
  const done = await pay(second, chandra.token);
  assert.deepEqual(done.data.group.balances.map((b) => b.balance), [0, 0, 0]);
  assert.equal(done.data.group.suggestedPayments.length, 0);
});

test("greedy algorithm never needs more than n - 1 payments", () => {
  for (let run = 0; run < 500; run++) {
    const n = 2 + (run % 9);
    const amounts = Array.from({ length: n - 1 }, () => Math.floor(Math.random() * 2001) - 1000);
    amounts.push(-amounts.reduce((a, b) => a + b, 0));
    const net = new Map(amounts.map((a, i) => [String(i), a]));
    const payments = simplifyDebts(net);
    assert.ok(payments.length <= n - 1);
    for (const p of payments) {
      net.set(p.from, net.get(p.from) + p.amount);
      net.set(p.to, net.get(p.to) - p.amount);
    }
    assert.ok([...net.values()].every((v) => v === 0));
  }
});
