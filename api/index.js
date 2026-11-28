// api/index.js - Root Vercel Serverless Function entry point
const { app } = require('../server/dist/server');

module.exports = app;
module.exports.default = app;
module.exports.app = app;
