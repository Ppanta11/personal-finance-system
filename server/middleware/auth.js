const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { fail } = require("../utils/http");

module.exports = async function auth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) fail(401, "Please sign in");

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    fail(401, "Session expired, please sign in again");
  }

  const user = await User.findById(payload.id);
  if (!user || user.tokenVersion !== payload.v) fail(401, "Session expired, please sign in again");
  req.user = user;
  next();
};
