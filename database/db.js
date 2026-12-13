const mysql = require("mysql2");
require("dotenv").config();

const db = mysql.createConnection({
  host: "127.0.0.1",
  port: 3307,
  user: "finance_app",
  password: "YOUR_STRONG_PASSWORD",
  database: "personal_finance_db"
});

db.connect((err) => {
  if (err) {
    console.error("MySQL connection failed:", err.message);
    return;
  }
  console.log("MySQL connected successfully!");
});

module.exports = db;