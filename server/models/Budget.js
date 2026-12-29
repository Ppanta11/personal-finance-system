const { Schema, model } = require("mongoose");

const budgetSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  month: { type: String, required: true }, // YYYY-MM
  category: { type: String, required: true }, // an expense category, or "Overall"
  amount: { type: Number, required: true }, // paisa
});
budgetSchema.index({ user: 1, month: 1, category: 1 }, { unique: true });

module.exports = model("Budget", budgetSchema);
