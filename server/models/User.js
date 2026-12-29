const { Schema, model } = require("mongoose");

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    tokenVersion: { type: Number, default: 0 }, // raised on sign out
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function () {
  return { id: this.id, name: this.name, email: this.email };
};

module.exports = model("User", userSchema);
