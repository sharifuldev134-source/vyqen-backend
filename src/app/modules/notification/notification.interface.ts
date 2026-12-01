import { Types } from 'mongoose';

export type NotificationType = 'order' | 'contact';

export interface INotification {
  type: NotificationType; // kon jinis theke ashlo
  title: string; // "New order received"
  message: string; // "Rahim placed order #ORD-123 (৳340)"
  refId: Types.ObjectId; // order / inquiry er _id
  isRead: boolean;
}
