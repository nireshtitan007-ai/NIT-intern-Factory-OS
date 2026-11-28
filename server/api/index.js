// server/api/index.js - Serverless Function entry point for Vercel
const { app } = require('../dist/server');

module.exports = app;
module.exports.default = app;
module.exports.app = app;
