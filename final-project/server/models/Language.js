import mongoose from 'mongoose'

const languageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 50 },
  goalHours: { type: Number, required: true, min: 1, max: 10000 },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
})

export default mongoose.model('Language', languageSchema)
