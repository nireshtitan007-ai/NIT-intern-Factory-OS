"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const express_1 = __importDefault(require("express"));
const mongoose_1 = __importDefault(require("mongoose"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const api_routes_1 = __importDefault(require("./routes/api.routes"));
const db_1 = require("./config/db");
const createApp = (options) => {
    const app = (0, express_1.default)();
    // Security Headers via Helmet
    app.use((0, helmet_1.default)({
        contentSecurityPolicy: false, // allow flexible static serving in development
        crossOriginEmbedderPolicy: false
    }));
    // CORS restriction
    const allowedOrigins = process.env.ALLOWED_ORIGINS
        ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
        : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000', 'http://localhost:5055', 'http://127.0.0.1:5055', 'http://localhost:5000'];
    app.use((0, cors_1.default)({
        origin: (origin, callback) => {
            // Allow requests with no origin (like mobile apps, curl, postman), test environment, or Vercel domains
            if (!origin || process.env.NODE_ENV === 'test' || process.env.VERCEL || origin.endsWith('.vercel.app') || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
                return callback(null, true);
            }
            return callback(new Error(`CORS policy does not allow access from origin: ${origin}`));
        },
        credentials: true
    }));
    // General rate limiter for API (protect against abuse)
    const apiLimiter = (0, express_rate_limit_1.default)({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: options?.apiRateLimitMax ?? (process.env.NODE_ENV === 'test' ? 10000 : 500),
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, error: 'Too many requests from this IP, please try again after 15 minutes.' }
    });
    // Strict rate limiter for Authentication
    const authLimiter = (0, express_rate_limit_1.default)({
        windowMs: 15 * 60 * 1000,
        max: options?.authRateLimitMax ?? (process.env.NODE_ENV === 'test' ? 1000 : 30),
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, error: 'Too many login attempts, please try again after 15 minutes.' }
    });
    app.use(express_1.default.json({ limit: '10mb' }));
    // Request logging middleware with query token redaction
    app.use((req, res, next) => {
        if (process.env.NODE_ENV !== 'test') {
            const sanitizedUrl = req.url.replace(/([?&]token=)[^&]+/i, '$1[REDACTED]');
            console.log(`[API] ${req.method} ${sanitizedUrl}`);
        }
        next();
    });
    // Apply rate limiters
    app.use('/api', apiLimiter);
    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/admin-login', authLimiter);
    app.use('/api/auth/salesman-mobile-login', authLimiter);
    // Health check endpoints (public / unauthenticated)
    const handleHealth = (_req, res) => {
        res.status(200).json({
            status: 'healthy',
            system: 'ZenLyft Manufacturing OS',
            timestamp: new Date().toISOString()
        });
    };
    app.get('/health', handleHealth);
    app.get('/api/health', handleHealth);
    // Ensure database is connected before processing business requests
    app.use(async (req, res, next) => {
        if (req.path === '/health' || req.path === '/api/health') {
            return next();
        }
        if (mongoose_1.default.connection.readyState === 1) {
            return next();
        }
        try {
            await (0, db_1.connectDB)();
            next();
        }
        catch (err) {
            console.error('[Database Middleware Error]:', err.message);
            return res.status(503).json({
                success: false,
                error: 'Database connection temporarily unavailable. Please retry in a few moments.',
                details: err.message
            });
        }
    });
    // Mount API routes (support both /api prefix and stripped / prefix from proxies)
    app.use('/api', api_routes_1.default);
    app.use('/', api_routes_1.default);
    // Static serving for built client in standalone or production mode
    const clientDistPath = path_1.default.resolve(__dirname, '../../client/dist');
    if (fs_1.default.existsSync(clientDistPath)) {
        app.use(express_1.default.static(clientDistPath));
        app.get('*', (req, res, next) => {
            if (req.path.startsWith('/api') || req.path.startsWith('/health')) {
                return next();
            }
            res.sendFile(path_1.default.join(clientDistPath, 'index.html'));
        });
    }
    // Central error handling middleware - never leaks stack traces in production
    app.use((err, req, res, next) => {
        if (process.env.NODE_ENV !== 'test') {
            console.error('[Unhandled Error]', err);
        }
        const statusCode = typeof err.status === 'number' ? err.status : (typeof err.statusCode === 'number' ? err.statusCode : 500);
        const responsePayload = {
            success: false,
            error: err.message || 'Internal server error'
        };
        if (process.env.NODE_ENV !== 'production' && err.stack) {
            responsePayload.devStack = err.stack;
        }
        res.status(statusCode).json(responsePayload);
    });
    return app;
};
exports.createApp = createApp;
exports.default = exports.createApp;
