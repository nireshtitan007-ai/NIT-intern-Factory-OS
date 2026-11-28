import app from './server';
export * from './app';
export * from './server';

// Ensure CommonJS module.exports is the express app function directly
if (typeof module !== 'undefined' && module.exports) {
  module.exports = app;
  (module.exports as any).default = app;
  (module.exports as any).app = app;
}

export default app;
