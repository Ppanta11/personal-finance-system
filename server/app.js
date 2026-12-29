const express = require("express");
const cors = require("cors");
const auth = require("./middleware/auth");
const { notFound, errorHandler } = require("./middleware/errors");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => res.send("Personal Finance System Backend is Running!"));

app.use("/api/auth", require("./routes/auth"));
app.use("/api/transactions", auth, require("./routes/transactions"));
app.use("/api/budgets", auth, require("./routes/budgets"));
app.use("/api/groups", auth, require("./routes/groups"));
app.use("/api/reports", auth, require("./routes/reports"));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
