const { Schema, model } = require("mongoose");

const userKeywordSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, required: true },
  word: { type: String, required: true },
  category: { type: String, required: true },
});
userKeywordSchema.index({ user: 1, type: 1, word: 1 }, { unique: true });

module.exports = model("UserKeyword", userKeywordSchema);
