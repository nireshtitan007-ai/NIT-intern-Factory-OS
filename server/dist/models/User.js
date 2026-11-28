"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.User = void 0;
const mongoose_1 = require("mongoose");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const UserSchema = new mongoose_1.Schema({
    username: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true },
    role: {
        type: String,
        required: true,
        enum: ['admin', 'production', 'salesman', 'sales_manager', 'inventory', 'purchase', 'accountant', 'auditor', 'owner'],
        index: true
    },
    tenantId: { type: String, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    department: { type: String, default: 'General' },
    branch: { type: String, default: 'Main Plant - Tiruchirappalli' },
    phone: { type: String },
    email: { type: String },
    permissions: [{ type: String }],
    active: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    loginCount: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0 },
    isLocked: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});
UserSchema.methods.comparePassword = async function (candidate) {
    return bcryptjs_1.default.compare(candidate, this.passwordHash);
};
exports.User = (0, mongoose_1.model)('User', UserSchema);
