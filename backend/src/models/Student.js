import mongoose from "mongoose";

const studentSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
  course: { type: String, required: true, trim: true, maxlength: 80 },
  year: { type: Number, required: true, min: 1, max: 6 },
  phone: { type: String, trim: true, default: "", maxlength: 20 }
}, { timestamps: true });

studentSchema.index({ owner: 1, email: 1 }, { unique: true });

export default mongoose.model("Student", studentSchema);