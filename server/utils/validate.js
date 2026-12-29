const mongoose = require("mongoose");
const { fail } = require("./http");

function text(value, field, max = 200) {
  if (typeof value !== "string" || !value.trim()) fail(400, `${field} is required`);
  if (value.trim().length > max) fail(400, `${field} is too long`);
  return value.trim();
}

function oneOf(value, list, field) {
  if (!list.includes(value)) fail(400, `${field} must be one of: ${list.join(", ")}`);
  return value;
}

// "Today" in Nepal, as YYYY-MM-DD.
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date());

function date(value, field = "date") {
  const ok =
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);
  if (!ok) fail(400, `${field} must be a real date written as YYYY-MM-DD`);
  return value;
}

function month(value) {
  if (value === undefined) return today().slice(0, 7);
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    fail(400, "month must be written as YYYY-MM");
  }
  return value;
}

function id(value, field = "id") {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value)) fail(400, `Invalid ${field}`);
  return value;
}

module.exports = { text, oneOf, today, date, month, id };
