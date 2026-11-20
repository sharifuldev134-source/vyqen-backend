import { model, Schema } from 'mongoose';
import { IPolicy } from './setting.interface';

const policySchema = new Schema<IPolicy>(
  {
    type: {
      type: String,
      enum: ['terms', 'returns', 'shipping', 'privacy'],
      required: true,
    },
    title: { type: String, required: true },
    content: { type: String, required: true },
  },
  { timestamps: true },
);

// // Same type + title duplicate hote dibe na (race condition-er jonno DB level-e-o)
// policySchema.index({ type: 1, title: 1 }, { unique: true });

export const Policy = model<IPolicy>('Policy', policySchema);
