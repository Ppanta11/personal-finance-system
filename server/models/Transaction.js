const { Schema, model } = require("mongoose");
const { toRupees } = require("../utils/money");

const transactionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["income", "expense"], required: true },
    amount: { type: Number, required: true }, // paisa
    description: { type: String, required: true },
    category: { type: String, required: true },
    method: { type: String, enum: ["cash", "bank", "wallet"], default: "cash" },
    date: { type: String, required: true }, // YYYY-MM-DD
  },
  { timestamps: true }
);
transactionSchema.index({ user: 1, date: -1 });

transactionSchema.methods.toPublic = function () {
  const { type, description, category, method, date } = this;
  return { id: this.id, type, amount: toRupees(this.amount), description, category, method, date };
};

module.exports = model("Transaction", transactionSchema);
