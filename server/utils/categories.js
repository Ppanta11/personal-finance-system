const EXPENSE_KEYWORDS = {
  Food: ["food", "lunch", "dinner", "breakfast", "snacks", "momo", "chowmein", "restaurant", "cafe", "coffee", "tea", "pizza", "burger", "grocery", "groceries", "vegetables", "rice", "milk", "khaja", "foodmandu"],
  Transport: ["bus", "taxi", "fare", "fuel", "petrol", "diesel", "pathao", "indrive", "bike", "flight", "ticket", "parking", "yatayat"],
  Rent: ["rent", "room", "flat", "hostel"],
  Utilities: ["electricity", "water", "internet", "wifi", "recharge", "topup", "ntc", "ncell", "worldlink", "gas", "bill"],
  Shopping: ["clothes", "shirt", "shoes", "shopping", "daraz", "mall", "bag", "dress"],
  Entertainment: ["movie", "cinema", "netflix", "spotify", "game", "concert", "party", "outing"],
  Health: ["medicine", "doctor", "hospital", "pharmacy", "clinic", "checkup", "gym"],
  Education: ["book", "books", "tuition", "fee", "fees", "college", "course", "stationery", "exam"],
  Festival: ["dashain", "tihar", "holi", "teej", "festival", "gift", "puja"],
};

const INCOME_KEYWORDS = {
  Salary: ["salary", "wage", "payroll"],
  Allowance: ["allowance", "pocket", "family", "parents"],
  Freelance: ["freelance", "project", "client", "commission"],
  Business: ["sales", "business", "profit"],
  Interest: ["interest", "dividend"],
};

const FALLBACK = "Uncategorized";
const expenseCategories = [...Object.keys(EXPENSE_KEYWORDS), "Other", FALLBACK];
const incomeCategories = [...Object.keys(INCOME_KEYWORDS), "Other", FALLBACK];
const categoriesFor = (type) => (type === "income" ? incomeCategories : expenseCategories);

module.exports = { EXPENSE_KEYWORDS, INCOME_KEYWORDS, FALLBACK, expenseCategories, incomeCategories, categoriesFor };
