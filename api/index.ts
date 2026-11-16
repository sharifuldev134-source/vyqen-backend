import type { IncomingMessage, ServerResponse } from 'http';
import mongoose from 'mongoose';
import app from '../src/app';
import config from '../src/config';
import seedAdmin from '../src/DB';

// Reuse the connection across warm invocations of the serverless function
let connecting: Promise<void> | null = null;

const connect = () => {
  if (!connecting) {
    connecting = (async () => {
      await mongoose.connect(config.database_url as string);
      await seedAdmin();
    })().catch(err => {
      connecting = null; // allow retry on next request
      throw err;
    });
  }
  return connecting;
};

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  await connect();
  return app(req as any, res as any);
}
