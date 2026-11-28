"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.changePasswordSchema = exports.updateProfileSchema = exports.resetPasswordSchema = exports.createUserSchema = exports.salesmanMobileLoginSchema = exports.loginSchema = void 0;
const zod_1 = require("zod");
exports.loginSchema = zod_1.z.object({
    username: zod_1.z.string().min(1, 'Username is required').trim(),
    password: zod_1.z.string().min(1, 'Password is required')
});
exports.salesmanMobileLoginSchema = zod_1.z.object({
    username: zod_1.z.string().min(1, 'Username is required').trim(),
    password: zod_1.z.string().min(1, 'Password is required'),
    routeTerritory: zod_1.z.string().optional()
});
exports.createUserSchema = zod_1.z.object({
    username: zod_1.z.string().min(3, 'Username must be at least 3 characters').trim(),
    password: zod_1.z.string().min(6, 'Password must be at least 6 characters'),
    name: zod_1.z.string().min(1, 'Full name is required').trim(),
    role: zod_1.z.enum([
        'admin',
        'production',
        'salesman',
        'sales_manager',
        'inventory',
        'purchase',
        'accountant',
        'auditor',
        'owner'
    ]),
    department: zod_1.z.string().optional(),
    branch: zod_1.z.string().optional(),
    phone: zod_1.z.string().optional(),
    permissions: zod_1.z.array(zod_1.z.string()).optional()
});
exports.resetPasswordSchema = zod_1.z.object({
    newPassword: zod_1.z.string().min(6, 'New password must be at least 6 characters')
});
exports.updateProfileSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).optional(),
    phone: zod_1.z.string().optional(),
    department: zod_1.z.string().optional()
});
exports.changePasswordSchema = zod_1.z.object({
    currentPassword: zod_1.z.string().min(1, 'Current password is required'),
    newPassword: zod_1.z.string().min(6, 'New password must be at least 6 characters')
});
