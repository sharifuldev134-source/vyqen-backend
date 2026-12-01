import { model, Schema } from 'mongoose';
import { INotification } from './notification.interface';

const notificationSchema = new Schema<INotification>(
  {
    type: { type: String, enum: ['order', 'contact'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    refId: { type: Schema.Types.ObjectId, required: true },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

notificationSchema.index({ createdAt: -1 });

export const Notification = model<INotification>(
  'Notification',
  notificationSchema,
);
