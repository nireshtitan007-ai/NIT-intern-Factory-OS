"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.disconnectDB = exports.connectDB = void 0;
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
// Load .env explicitly from server directory
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../.env') });
const mongoose_1 = __importDefault(require("mongoose"));
let replSetInstance = null;
const DEFAULT_CLOUD_MONGODB_URI = 'mongodb+srv://NIT_project:Nash_007@niresh.uhlva1x.mongodb.net/zenlyft_erp?retryWrites=true&w=majority';
const connectDB = async (customUri) => {
    if (mongoose_1.default.connection.readyState === 1) {
        return mongoose_1.default.connection.host;
    }
    let uri = customUri || process.env.MONGODB_URI;
    if (!uri) {
        if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
            uri = DEFAULT_CLOUD_MONGODB_URI;
            console.log('[Database] Connecting to configured cloud MongoDB cluster...');
        }
        else {
            try {
                // Dynamically require MongoMemoryReplSet only in dev/test so production builds don't fail when devDependencies are absent
                const { MongoMemoryReplSet } = require('mongodb-memory-server');
                replSetInstance = await MongoMemoryReplSet.create({
                    replSet: { count: 1 }
                });
                uri = replSetInstance.getUri();
                console.log(`[Database] Initialized In-Memory MongoDB Replica Set at ${uri}`);
            }
            catch (err) {
                console.error('[Database] Failed to start MongoMemoryReplSet, falling back to cloud cluster', err);
                uri = DEFAULT_CLOUD_MONGODB_URI;
            }
        }
    }
    const targetUri = uri || DEFAULT_CLOUD_MONGODB_URI;
    try {
        await mongoose_1.default.connect(targetUri, {
            serverSelectionTimeoutMS: 10000,
            connectTimeoutMS: 10000
        });
        console.log(`[Database] Connected successfully to MongoDB: ${targetUri.split('@').pop()?.split('?')[0]}`);
        return targetUri;
    }
    catch (error) {
        console.error('[Database] Connection error:', error);
        throw error;
    }
};
exports.connectDB = connectDB;
const disconnectDB = async () => {
    await mongoose_1.default.disconnect();
    if (replSetInstance) {
        await replSetInstance.stop();
        replSetInstance = null;
    }
};
exports.disconnectDB = disconnectDB;
