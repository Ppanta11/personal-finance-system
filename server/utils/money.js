// Money is stored as whole paisa (integers) so that sums and splits are exact.
// The API takes and returns rupees.
const { fail } = require("./http");

const MAX_RUPEES = 1e9;

function toPaisa(value, field = "amount", { allowZero = false } = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) fail(400, `${field} must be a number`);
  const paisa = Math.round(value * 100);
  if (paisa < 0 || (!allowZero && paisa === 0)) fail(400, `${field} must be more than 0`);
  if (value > MAX_RUPEES) fail(400, `${field} is too large`);
  return paisa;
}

const toRupees = (paisa) => paisa / 100;

module.exports = { toPaisa, toRupees };
