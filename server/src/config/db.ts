import path from 'path';
import dotenv from 'dotenv';
// Load .env explicitly from server directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
import mongoose from 'mongoose';

let replSetInstance: any = null;

const DEFAULT_CLOUD_MONGODB_URI = 'mongodb+srv://NIT_project:Nash_007@niresh.uhlva1x.mongodb.net/zenlyft_erp?retryWrites=true&w=majority';

export const connectDB = async (customUri?: string): Promise<string> => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection.host;
  }
  let uri = customUri || process.env.MONGODB_URI;

  if (!uri) {
    if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
      uri = DEFAULT_CLOUD_MONGODB_URI;
      console.log('[Database] Connecting to configured cloud MongoDB cluster...');
    } else {
      try {
        // Dynamically require MongoMemoryReplSet only in dev/test so production builds don't fail when devDependencies are absent
        const { MongoMemoryReplSet } = require('mongodb-memory-server');
        replSetInstance = await MongoMemoryReplSet.create({
          replSet: { count: 1 }
        });
        uri = replSetInstance.getUri();
        console.log(`[Database] Initialized In-Memory MongoDB Replica Set at ${uri}`);
      } catch (err) {
        console.error('[Database] Failed to start MongoMemoryReplSet, falling back to cloud cluster', err);
        uri = DEFAULT_CLOUD_MONGODB_URI;
      }
    }
  }

  const targetUri: string = uri || DEFAULT_CLOUD_MONGODB_URI;

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000
    });
    console.log(`[Database] Connected successfully to MongoDB: ${targetUri.split('@').pop()?.split('?')[0]}`);
    return targetUri;
  } catch (error) {
    console.error('[Database] Connection error:', error);
    throw error;
  }
};

export const disconnectDB = async (): Promise<void> => {
  await mongoose.disconnect();
  if (replSetInstance) {
    await replSetInstance.stop();
    replSetInstance = null;
  }
};
