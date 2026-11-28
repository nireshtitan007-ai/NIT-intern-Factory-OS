"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
exports.bootstrap = bootstrap;
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../.env') });
const app_1 = require("./app");
const db_1 = require("./config/db");
const seedBenchmark_1 = require("./scripts/seedBenchmark");
const models_1 = require("./models");
const PORT = process.env.PORT || 5000;
exports.app = (0, app_1.createApp)();
let isBootstrapped = false;
async function bootstrap() {
    if (isBootstrapped)
        return;
    try {
        await (0, db_1.connectDB)();
        // Auto-seed if database is fresh or AUTO_SEED flag is enabled
        const productCount = await models_1.Product.countDocuments().catch(() => 0);
        if (productCount === 0 || process.env.AUTO_SEED === 'true') {
            console.log('[Bootstrap] No existing products found. Seeding NIT Tiruchirappalli Section 5 Master Data...');
            await (0, seedBenchmark_1.seedBenchmarkData)().catch(e => console.error('[Bootstrap Seed Warning]', e.message));
        }
        isBootstrapped = true;
    }
    catch (error) {
        console.error('[Bootstrap Database Warning]:', error.message);
    }
}
// In standalone server mode (e.g. node dist/server.js, Docker, or npm run dev)
if (!process.env.VERCEL && require.main === module) {
    bootstrap().then(() => {
        exports.app.listen(PORT, () => {
            console.log(`================================================================`);
            console.log(` ZenLyft Manufacturing Business OS API running on port ${PORT} `);
            console.log(` Health check: http://localhost:${PORT}/api/health              `);
            console.log(` API Endpoint: http://localhost:${PORT}/api                     `);
            console.log(`================================================================`);
        });
    });
}
else if (process.env.VERCEL) {
    // Trigger background bootstrap on Vercel cold-start without blocking export
    bootstrap().catch(err => console.error('[Vercel Bootstrap]', err));
}
exports.default = exports.app;
