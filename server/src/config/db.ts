import path from 'path';
import dotenv from 'dotenv';
// Load .env explicitly from server directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
import mongoose from 'mongoose';

let replSetInstance: any = null;

export const connectDB = async (customUri?: string): Promise<string> => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection.host;
  }
  let uri = customUri || process.env.MONGODB_URI;

  if (!uri) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGODB_URI is required in production');
    }
    try {
      // In development or test, start in-memory replica set
      const { MongoMemoryReplSet } = require('mongodb-memory-server');
      replSetInstance = await MongoMemoryReplSet.create({
        replSet: { count: 1 }
      });
      uri = replSetInstance.getUri();
      console.log(`[Database] Initialized In-Memory MongoDB Replica Set at ${uri}`);
    } catch (err: any) {
      console.error('[Database] Failed to start MongoMemoryReplSet:', err.message);
      throw new Error(`Failed to initialize database: ${err.message}`);
    }
  }

  if (!uri) {
    throw new Error('Database URI is not configured');
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000
    });
    console.log(`[Database] Connected successfully to MongoDB: ${uri.split('@').pop()?.split('?')[0]}`);
    return uri;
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
