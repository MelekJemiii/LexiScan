import mongoose, { Schema, Document, Model } from 'mongoose';

export interface AnalysisResult {
  summary: string;
  risks: string[];
  score: 'Low' | 'Medium' | 'High';
  suggestions: string[];
  evidence?: { risk: string; excerpt: string }[];
  analyzedAt: Date;
}

export interface IContract extends Document {
  userId: mongoose.Types.ObjectId;
  fileName: string;
  fileType: string;
  fileSize: number;
  extractedText: string;
  analysisResult: AnalysisResult | null;
  status: 'uploaded' | 'processing' | 'analyzed' | 'error';
  errorMessage?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const AnalysisResultSchema = new Schema<AnalysisResult>(
  {
    summary: { type: String, required: true },
    risks: [{ type: String }],
    score: { type: String, enum: ['Low', 'Medium', 'High'], required: true },
    suggestions: [{ type: String }],
    evidence: [{ _id: false, risk: String, excerpt: String }],
    analyzedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ContractSchema = new Schema<IContract>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fileName: { type: String, required: true },
    fileType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    extractedText: { type: String, default: '' },
    analysisResult: { type: AnalysisResultSchema, default: null },
    status: {
      type: String,
      enum: ['uploaded', 'processing', 'analyzed', 'error'],
      default: 'uploaded',
    },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

const Contract: Model<IContract> =
  mongoose.models.Contract || mongoose.model<IContract>('Contract', ContractSchema);

export default Contract;