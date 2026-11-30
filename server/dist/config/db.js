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
const connectDB = async (customUri) => {
    if (mongoose_1.default.connection.readyState === 1) {
        return mongoose_1.default.connection.host;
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
        }
        catch (err) {
            console.error('[Database] Failed to start MongoMemoryReplSet:', err.message);
            throw new Error(`Failed to initialize database: ${err.message}`);
        }
    }
    if (!uri) {
        throw new Error('Database URI is not configured');
    }
    try {
        await mongoose_1.default.connect(uri, {
            serverSelectionTimeoutMS: 10000,
            connectTimeoutMS: 10000
        });
        console.log(`[Database] Connected successfully to MongoDB: ${uri.split('@').pop()?.split('?')[0]}`);
        return uri;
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
