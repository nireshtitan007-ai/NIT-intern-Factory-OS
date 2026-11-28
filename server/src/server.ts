import path from 'path';
import dotenv from 'dotenv';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { createApp } from './app';
import { connectDB } from './config/db';
import { seedBenchmarkData } from './scripts/seedBenchmark';
import { Product } from './models';

const PORT = process.env.PORT || 5000;

export const app = createApp();

let isBootstrapped = false;
export async function bootstrap() {
  if (isBootstrapped) return;
  try {
    await connectDB();
    
    // Auto-seed if database is fresh or AUTO_SEED flag is enabled
    const productCount = await Product.countDocuments().catch(() => 0);
    if (productCount === 0 || process.env.AUTO_SEED === 'true') {
      console.log('[Bootstrap] No existing products found. Seeding NIT Tiruchirappalli Section 5 Master Data...');
      await seedBenchmarkData().catch(e => console.error('[Bootstrap Seed Warning]', e.message));
    }
    isBootstrapped = true;
  } catch (error: any) {
    console.error('[Bootstrap Database Warning]:', error.message);
  }
}

// In standalone server mode (e.g. node dist/server.js, Docker, or npm run dev)
if (!process.env.VERCEL && require.main === module) {
  bootstrap().then(() => {
    app.listen(PORT, () => {
      console.log(`================================================================`);
      console.log(` ZenLyft Manufacturing Business OS API running on port ${PORT} `);
      console.log(` Health check: http://localhost:${PORT}/api/health              `);
      console.log(` API Endpoint: http://localhost:${PORT}/api                     `);
      console.log(`================================================================`);
    });
  });
} else if (process.env.VERCEL) {
  // Trigger background bootstrap on Vercel cold-start without blocking export
  bootstrap().catch(err => console.error('[Vercel Bootstrap]', err));
}

export default app;
