"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireNonProduction = exports.requirePermission = exports.requireAdmin = exports.requireRoles = exports.authenticate = exports.generateToken = exports.ROLE_PERMISSIONS = exports.getJwtSecret = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = require("../models/User");
let runtimeDevSecret = null;
const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (process.env.NODE_ENV === 'production') {
        if (!secret) {
            throw new Error('FATAL: JWT_SECRET environment variable is strictly required in production mode.');
        }
        if (secret.length < 32) {
            throw new Error('FATAL: JWT_SECRET must be at least 32 characters in production mode.');
        }
        return secret;
    }
    if (secret)
        return secret;
    if (!runtimeDevSecret) {
        runtimeDevSecret = crypto_1.default.randomBytes(32).toString('hex');
    }
    return runtimeDevSecret;
};
exports.getJwtSecret = getJwtSecret;
// Enforce startup validation in production
if (process.env.NODE_ENV === 'production') {
    (0, exports.getJwtSecret)();
}
exports.ROLE_PERMISSIONS = {
    admin: ['*'],
    owner: ['*'],
    salesman: [
        'customers:read',
        'products:read',
        'orders:read',
        'orders:create',
        'invoices:read',
        'invoices:pdf',
        'payments:create'
    ],
    sales_manager: [
        'customers:read',
        'products:read',
        'orders:read',
        'orders:create',
        'orders:approve',
        'invoices:read',
        'invoices:pdf',
        'payments:create',
        'reports:read'
    ],
    production: [
        'products:read',
        'raw_materials:read',
        'boms:read',
        'inventory:read',
        'production:read',
        'production:create',
        'production:costs'
    ],
    inventory: [
        'products:read',
        'raw_materials:read',
        'boms:read',
        'inventory:read',
        'purchases:read',
        'purchases:create',
        'orders:read',
        'orders:dispatch'
    ],
    purchase: [
        'products:read',
        'raw_materials:read',
        'boms:read',
        'inventory:read',
        'purchases:read',
        'purchases:create'
    ],
    accountant: [
        'customers:read',
        'products:read',
        'raw_materials:read',
        'inventory:read',
        'purchases:read',
        'orders:read',
        'orders:approve',
        'orders:reject',
        'orders:dispatch',
        'invoices:read',
        'invoices:pdf',
        'payments:read',
        'payments:create',
        'reports:read'
    ],
    auditor: [
        '*:read'
    ]
};
const generateToken = (user) => {
    return jsonwebtoken_1.default.sign({
        id: user._id,
        username: user.username,
        role: user.role,
        tenantId: user.tenantId
    }, (0, exports.getJwtSecret)(), { expiresIn: '24h' });
};
exports.generateToken = generateToken;
const authenticate = async (req, res, next) => {
    try {
        let token;
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        }
        else if (req.query && typeof req.query.token === 'string') {
            token = req.query.token;
        }
        if (!token) {
            res.status(401).json({
                success: false,
                error: 'Authentication required. No Bearer token or token query param provided.'
            });
            return;
        }
        const decoded = jsonwebtoken_1.default.verify(token, (0, exports.getJwtSecret)());
        const user = await User_1.User.findById(decoded.id);
        if (!user) {
            res.status(401).json({ success: false, error: 'User account not found.' });
            return;
        }
        if (!user.active) {
            res.status(403).json({ success: false, error: 'User account has been deactivated by administrator.' });
            return;
        }
        if (user.isLocked) {
            res.status(403).json({ success: false, error: 'Account is locked due to security policy. Contact administrator.' });
            return;
        }
        // Strict Auditor check: Auditor cannot mutate any data
        if (user.role === 'auditor') {
            const method = req.method.toUpperCase();
            if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
                res.status(403).json({
                    success: false,
                    error: 'Access denied: Auditor role is strictly read-only and cannot perform data mutations.'
                });
                return;
            }
        }
        req.user = user;
        req.tenantId = user.tenantId;
        next();
    }
    catch (error) {
        res.status(401).json({ success: false, error: 'Invalid or expired session token.' });
    }
};
exports.authenticate = authenticate;
const requireRoles = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required.' });
            return;
        }
        if (!roles.includes(req.user.role)) {
            res.status(403).json({
                success: false,
                error: `Access denied. Role '${req.user.role}' is not authorized for this action. Required: [${roles.join(', ')}]`
            });
            return;
        }
        next();
    };
};
exports.requireRoles = requireRoles;
const requireAdmin = (req, res, next) => {
    if (!req.user) {
        res.status(401).json({ success: false, error: 'Authentication required.' });
        return;
    }
    if (req.user.role !== 'admin' && req.user.role !== 'owner') {
        res.status(403).json({
            success: false,
            error: 'Access denied: Admin Control Centre is restricted to authorized Administrators only.'
        });
        return;
    }
    next();
};
exports.requireAdmin = requireAdmin;
const requirePermission = (permission) => {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Authentication required.' });
            return;
        }
        const userRole = req.user.role;
        // Admins and Owners have universal access
        if (userRole === 'admin' || userRole === 'owner') {
            next();
            return;
        }
        const rolePerms = exports.ROLE_PERMISSIONS[userRole] || [];
        const userPerms = req.user.permissions || [];
        const allPerms = [...rolePerms, ...userPerms];
        // Check wildcard match
        if (allPerms.includes('*')) {
            next();
            return;
        }
        // Read wildcard check (e.g., auditor with *:read)
        if (permission.endsWith(':read') && allPerms.includes('*:read')) {
            next();
            return;
        }
        if (!allPerms.includes(permission)) {
            res.status(403).json({
                success: false,
                error: `Access denied. Missing required permission '${permission}' for role '${userRole}'.`
            });
            return;
        }
        next();
    };
};
exports.requirePermission = requirePermission;
const requireNonProduction = (req, res, next) => {
    if (process.env.NODE_ENV === 'production') {
        res.status(403).json({
            success: false,
            error: 'Benchmark seeding and execution is disabled in production environment.'
        });
        return;
    }
    next();
};
exports.requireNonProduction = requireNonProduction;
