const router = require("express").Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const auth = require("../middleware/auth");
const { fail } = require("../utils/http");
const v = require("../utils/validate");

const signToken = (user) =>
  jwt.sign({ id: user.id, v: user.tokenVersion }, process.env.JWT_SECRET, { expiresIn: "7d" });

router.post("/register", async (req, res) => {
  const body = req.body ?? {};
  const name = v.text(body.name, "name", 60);
  const email = v.text(body.email, "email").toLowerCase();
  const { password } = body;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, "Enter a valid email");
  if (typeof password !== "string" || password.length < 8) fail(400, "password must be at least 8 characters");
  if (Buffer.byteLength(password) > 72) fail(400, "password is too long");
  if (await User.exists({ email })) fail(409, "This email is already registered");

  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: signToken(user), user: user.toPublic() });
});

router.post("/login", async (req, res) => {
  const body = req.body ?? {};
  const email = v.text(body.email, "email").toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) fail(401, "Wrong email or password");
  res.json({ token: signToken(user), user: user.toPublic() });
});

// Signs the user out on every device.
router.post("/logout", auth, async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.json({ message: "Signed out" });
});

router.get("/me", auth, (req, res) => res.json({ user: req.user.toPublic() }));

module.exports = router;
