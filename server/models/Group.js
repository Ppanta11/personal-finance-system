const { Schema, model } = require("mongoose");

const ref = { type: Schema.Types.ObjectId, ref: "User", required: true };

const groupSchema = new Schema(
  {
    name: { type: String, required: true },
    createdBy: ref,
    members: [ref],
    expenses: [
      {
        description: String,
        amount: Number, // paisa
        paidBy: ref,
        createdBy: ref,
        splitType: { type: String, enum: ["equal", "custom"] },
        shares: [{ _id: false, user: ref, amount: Number }],
        date: String,
      },
    ],
    settlements: [{ from: ref, to: ref, amount: Number, date: String }],
  },
  // Stops two settlements saved at the same moment from both going through.
  { timestamps: true, optimisticConcurrency: true }
);

module.exports = model("Group", groupSchema);
