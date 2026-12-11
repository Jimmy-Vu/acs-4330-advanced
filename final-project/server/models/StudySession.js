import mongoose from 'mongoose'

const studySessionSchema = new mongoose.Schema({
  language: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Language',
    required: true,
    index: true,
  },
  duration: { type: Number, required: true, min: 1, max: 1440 },
  activity: { type: String, required: true, trim: true, maxlength: 100 },
  date: { type: Date, required: true },
})

export default mongoose.model('StudySession', studySessionSchema)
