import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { connectDB, disconnectDB } from '../src/config/db';
import { seedBenchmarkData } from '../src/scripts/seedBenchmark';
import {
  User,
  Customer,
  Product,
  RawMaterial,
  StockMovement,
  SalesOrder,
  Invoice,
  Payment,
  AuditLog
} from '../src/models';
import { StockLedgerService } from '../src/services/stockLedger.service';
import { generateToken } from '../src/middleware/auth.middleware';

const app = createApp();

jest.setTimeout(180000);

describe('ZenLyft Phase 1 - Security and Correctness Acceptance Test Suite', () => {
  let adminToken: string;
  let salesmanToken: string;
  let auditorToken: string;
  let productionToken: string;

  beforeAll(async () => {
    await connectDB();
    await seedBenchmarkData();

    // Authenticate Admin
    const adminRes = await request(app)
      .post('/api/auth/admin-login')
      .send({ username: 'factory_admin', password: 'Admin@123' });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    // Authenticate Salesman
    const salesmanRes = await request(app)
      .post('/api/auth/salesman-mobile-login')
      .send({ username: 'salesman_a', password: 'ZenLyft@123', routeTerritory: 'Tamil Nadu Field' });
    expect(salesmanRes.status).toBe(200);
    salesmanToken = salesmanRes.body.token;

    // Authenticate Auditor
    const auditorRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'auditor', password: 'ZenLyft@123' });
    expect(auditorRes.status).toBe(200);
    auditorToken = auditorRes.body.token;

    // Authenticate Production Supervisor
    const prodRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'supervisor', password: 'ZenLyft@123' });
    expect(prodRes.status).toBe(200);
    productionToken = prodRes.body.token;
  });

  afterAll(async () => {
    await disconnectDB();
  });

  describe('1. Unauthenticated Access Rejection (401 on every route)', () => {
    const unauthGetRoutes = [
      '/api/auth/me',
      '/api/customers',
      '/api/products',
      '/api/raw-materials',
      '/api/boms',
      '/api/inventory/stock-summary',
      '/api/inventory/ledger',
      '/api/purchases',
      '/api/production/runs',
      '/api/orders',
      '/api/invoices',
      '/api/payments',
      '/api/reports/sales-register',
      '/api/reports/gst-summary',
      '/api/reports/production-report',
      '/api/reports/outstanding',
      '/api/admin/overview',
      '/api/owner/overview',
      '/api/audit-logs',
      '/api/whatsapp/notifications',
      '/api/whatsapp/status',
      '/api/realtime/events'
    ];

    test.each(unauthGetRoutes)('GET %s without Bearer token returns 401', async (route) => {
      const res = await request(app).get(route);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('POST /api/orders without token returns 401', async () => {
      const res = await request(app).post('/api/orders').send({});
      expect(res.status).toBe(401);
    });

    it('POST /api/purchases without token returns 401', async () => {
      const res = await request(app).post('/api/purchases').send({});
      expect(res.status).toBe(401);
    });

    it('POST /api/payments without token returns 401', async () => {
      const res = await request(app).post('/api/payments').send({});
      expect(res.status).toBe(401);
    });

    it('POST /api/benchmark/seed without token returns 401', async () => {
      const res = await request(app).post('/api/benchmark/seed').send({});
      expect(res.status).toBe(401);
    });
  });

  describe('2. Role and Permission Enforcement Matrix', () => {
    it('Auditor can read master and reporting data', async () => {
      const resCustomers = await request(app)
        .get('/api/customers')
        .set('Authorization', `Bearer ${auditorToken}`);
      expect(resCustomers.status).toBe(200);

      const resInvoices = await request(app)
        .get('/api/invoices')
        .set('Authorization', `Bearer ${auditorToken}`);
      expect(resInvoices.status).toBe(200);

      const resGST = await request(app)
        .get('/api/reports/gst-summary')
        .set('Authorization', `Bearer ${auditorToken}`);
      expect(resGST.status).toBe(200);
    });

    it('Auditor is strictly read-only: any mutating POST/PUT returns 403', async () => {
      // Attempting to create order as Auditor
      const resOrder = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({ customerId: 'fake_id', items: [{ productCode: 'MUR-200G', quantity: 5 }] });
      expect(resOrder.status).toBe(403);
      expect(resOrder.body.error).toContain('Auditor role is strictly read-only');

      // Attempting to record payment as Auditor
      const resPayment = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({ invoiceId: 'fake_id', amount: 500 });
      expect(resPayment.status).toBe(403);
      expect(resPayment.body.error).toContain('Auditor role is strictly read-only');

      // Attempting to record purchase as Auditor
      const resPurchase = await request(app)
        .post('/api/purchases')
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({ supplierName: 'Test', items: [] });
      expect(resPurchase.status).toBe(403);

      // Attempting to approve order as Auditor
      const resApprove = await request(app)
        .put('/api/orders/507f1f77bcf86cd799439011/approve')
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({ approverName: 'Auditor' });
      expect(resApprove.status).toBe(403);
      expect(resApprove.body.error).toContain('Auditor role is strictly read-only');

      // Attempting to update overheads as Auditor
      const resCosts = await request(app)
        .put('/api/production/runs/507f1f77bcf86cd799439011/costs')
        .set('Authorization', `Bearer ${auditorToken}`)
        .send({ laborCost: 100, overheadCost: 50 });
      expect(resCosts.status).toBe(403);
    });

    it('Salesman cannot access procurement, production, payments, reports, or admin control centre', async () => {
      // Salesman blocked from purchases
      const resPurchases = await request(app)
        .post('/api/purchases')
        .set('Authorization', `Bearer ${salesmanToken}`)
        .send({ supplierName: 'Test', items: [{ materialCode: 'FLOUR', quantity: 10, rate: 40 }] });
      expect(resPurchases.status).toBe(403);

      // Salesman blocked from production runs
      const resProd = await request(app)
        .post('/api/production/runs')
        .set('Authorization', `Bearer ${salesmanToken}`)
        .send({ productId: 'fake_id', actualOutputPackets: 100 });
      expect(resProd.status).toBe(403);

      // Salesman blocked from payments
      const resPayment = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${salesmanToken}`)
        .send({ invoiceId: '507f1f77bcf86cd799439011', amount: 500 });
      expect(resPayment.status).toBe(403);

      // Salesman blocked from sales register report
      const resReport = await request(app)
        .get('/api/reports/sales-register')
        .set('Authorization', `Bearer ${salesmanToken}`);
      expect(resReport.status).toBe(403);

      // Salesman blocked from admin overview
      const resAdmin = await request(app)
        .get('/api/admin/overview')
        .set('Authorization', `Bearer ${salesmanToken}`);
      expect(resAdmin.status).toBe(403);
    });

    it('Salesman sees ONLY their own orders in GET /api/orders', async () => {
      // Login as Salesman B
      const salesmanBRes = await request(app)
        .post('/api/auth/salesman-mobile-login')
        .send({ username: 'salesman_b', password: 'ZenLyft@123', routeTerritory: 'Karnataka Field' });
      expect(salesmanBRes.status).toBe(200);
      const salesmanBToken = salesmanBRes.body.token;

      const customer = await Customer.findOne({ code: 'RET-A' });

      // Salesman A creates an order
      const orderARes = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${salesmanToken}`)
        .send({
          customerId: customer!._id.toString(),
          items: [{ productCode: 'MUR-200G', quantity: 10 }]
        });
      expect(orderARes.status).toBe(201);
      const orderAId = orderARes.body.order._id;

      // Salesman B creates an order
      const orderBRes = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${salesmanBToken}`)
        .send({
          customerId: customer!._id.toString(),
          items: [{ productCode: 'MUR-200G', quantity: 20 }]
        });
      expect(orderBRes.status).toBe(201);
      const orderBId = orderBRes.body.order._id;

      // Salesman A fetches orders: must see Order A, but NOT Order B
      const listARes = await request(app)
        .get('/api/orders')
        .set('Authorization', `Bearer ${salesmanToken}`);
      expect(listARes.status).toBe(200);
      const orderIdsA = listARes.body.orders.map((o: any) => o._id);
      expect(orderIdsA).toContain(orderAId);
      expect(orderIdsA).not.toContain(orderBId);

      // Salesman B fetches orders: must see Order B, but NOT Order A
      const listBRes = await request(app)
        .get('/api/orders')
        .set('Authorization', `Bearer ${salesmanBToken}`);
      expect(listBRes.status).toBe(200);
      const orderIdsB = listBRes.body.orders.map((o: any) => o._id);
      expect(orderIdsB).toContain(orderBId);
      expect(orderIdsB).not.toContain(orderAId);

      // Admin fetches orders: sees both orders
      const listAdminRes = await request(app)
        .get('/api/orders')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listAdminRes.status).toBe(200);
      const allOrderIds = listAdminRes.body.orders.map((o: any) => o._id);
      expect(allOrderIds).toContain(orderAId);
      expect(allOrderIds).toContain(orderBId);
    });

    it('Production supervisor cannot create sales orders', async () => {
      const customer = await Customer.findOne({ code: 'RET-A' });
      const res = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${productionToken}`)
        .send({ customerId: customer!._id.toString(), items: [{ productCode: 'MUR-200G', quantity: 5 }] });
      expect(res.status).toBe(403);
    });
  });

  describe('3. Multi-Tenancy Isolation', () => {
    let tenantBToken: string;

    beforeAll(async () => {
      // Create Tenant B Admin User
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash('TenantB@123', salt);
      const userB = await User.create({
        username: 'tenant_b_admin',
        passwordHash: hash,
        name: 'Madurai Snacks Admin',
        role: 'admin',
        tenantId: 'TENANT_MADURAI_SNACKS',
        department: 'Management',
        permissions: ['*']
      });
      tenantBToken = generateToken(userB);

      // Create distinct customer for Tenant B
      await Customer.create({
        tenantId: 'TENANT_MADURAI_SNACKS',
        code: 'TENANT_B_CUST_1',
        name: 'Madurai Local Store',
        type: 'RETAILER',
        state: 'Tamil Nadu',
        stateCode: '33',
        outstandingBalance: 12500
      });
    });

    it('Tenant A cannot see Tenant B customers', async () => {
      const resA = await request(app)
        .get('/api/customers')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resA.status).toBe(200);
      const foundInA = resA.body.customers.find((c: any) => c.code === 'TENANT_B_CUST_1');
      expect(foundInA).toBeUndefined();
    });

    it('Tenant B sees only Tenant B customers', async () => {
      const resB = await request(app)
        .get('/api/customers')
        .set('Authorization', `Bearer ${tenantBToken}`);
      expect(resB.status).toBe(200);
      const codes = resB.body.customers.map((c: any) => c.code);
      expect(codes).toContain('TENANT_B_CUST_1');
      expect(codes).not.toContain('RET-A');
    });

    it('Tenant B cannot access Tenant A order overview or invoices', async () => {
      const resB = await request(app)
        .get('/api/invoices')
        .set('Authorization', `Bearer ${tenantBToken}`);
      expect(resB.status).toBe(200);
      expect(resB.body.invoices.length).toBe(0);
    });
  });

  describe('4. Stock Movement Ledger Immutability & Negative Stock Prevention', () => {
    it('Direct mutation or deletion of StockMovement throws IMMUTABLE_LEDGER_VIOLATION', async () => {
      const movement = await StockMovement.findOne();
      expect(movement).toBeDefined();

      // Attempting updateOne directly
      await expect(
        StockMovement.updateOne({ _id: movement!._id }, { quantity: 9999 })
      ).rejects.toThrow('IMMUTABLE_LEDGER_VIOLATION');

      // Attempting deleteOne directly
      await expect(
        StockMovement.deleteOne({ _id: movement!._id })
      ).rejects.toThrow('IMMUTABLE_LEDGER_VIOLATION');
    });

    it('StockLedgerService strictly rejects negative inventory for outward movements', async () => {
      const product = await Product.findOne({ code: 'MUR-200G' });
      expect(product).toBeDefined();

      const currentBalance = product!.currentStock;
      const excessiveQuantity = -(currentBalance + 500);

      await expect(
        StockLedgerService.recordMovement({
          tenantId: process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT',
          itemType: 'FINISHED_GOOD',
          itemId: product!._id,
          itemCode: product!.code,
          itemName: product!.name,
          movementType: 'SALES_DISPATCH',
          quantity: excessiveQuantity,
          unit: 'packet',
          sourceDocType: 'INVOICE',
          sourceDocId: 'INV-TEST-FAIL'
        })
      ).rejects.toThrow('INSUFFICIENT_STOCK');
    });
  });

  describe('5. Input Validation (Zod Validation Middleware)', () => {
    it('Rejects invalid order payload with 400 and structured validation issues', async () => {
      const res = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${salesmanToken}`)
        .send({
          customerId: '', // empty
          items: [] // empty
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain('Validation failed');
      expect(res.body.details).toBeDefined();
    });

    it('Rejects negative payment amount with 400', async () => {
      const res = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          invoiceId: 'some_id',
          amount: -100 // invalid
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('6. Immutable Audit Trail (Append-Only AuditLog)', () => {
    it('Blocks updates and deletions on AuditLog entries', async () => {
      const entry = await AuditLog.create({
        action: 'TEST_AUDIT_ACTION',
        entityType: 'TestEntity',
        entityId: 'test_123',
        performedBy: 'test_user',
        role: 'admin',
        details: { note: 'Initial creation' }
      });

      expect(entry._id).toBeDefined();

      // Mutation attempt via save()
      entry.action = 'TAMPERED_ACTION';
      await expect(entry.save()).rejects.toThrow('IMMUTABLE_AUDIT_LOG_VIOLATION');

      // Mutation attempt via updateOne
      await expect(
        AuditLog.updateOne({ _id: entry._id }, { action: 'TAMPERED_VIA_UPDATE' })
      ).rejects.toThrow('IMMUTABLE_AUDIT_LOG_VIOLATION');

      // Deletion attempt via deleteOne
      await expect(
        AuditLog.deleteOne({ _id: entry._id })
      ).rejects.toThrow('IMMUTABLE_AUDIT_LOG_VIOLATION');
    });
  });

  describe('7. Role-Based Factory Settings Filtering (GET /api/settings)', () => {
    it('Returns only public factory details (name, state, GSTIN) to salesman and production', async () => {
      const resSalesman = await request(app)
        .get('/api/settings')
        .set('Authorization', `Bearer ${salesmanToken}`);

      expect(resSalesman.status).toBe(200);
      expect(resSalesman.body.success).toBe(true);
      expect(resSalesman.body.settings.legalName).toBeDefined();
      expect(resSalesman.body.settings.gstin).toBeDefined();
      expect(resSalesman.body.settings.stateCode).toBeDefined();
      // Sensitive commercial / bank data hidden
      expect(resSalesman.body.settings.bankDetails).toBeUndefined();
      expect(resSalesman.body.settings.invoiceTerms).toBeUndefined();

      const resProd = await request(app)
        .get('/api/settings')
        .set('Authorization', `Bearer ${productionToken}`);

      expect(resProd.status).toBe(200);
      expect(resProd.body.settings.bankDetails).toBeUndefined();
    });

    it('Returns full settings including bank details and invoice terms to admin and auditor', async () => {
      const resAdmin = await request(app)
        .get('/api/settings')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resAdmin.status).toBe(200);
      expect(resAdmin.body.settings.bankDetails).toBeDefined();
      expect(resAdmin.body.settings.invoiceTerms).toBeDefined();

      const resAuditor = await request(app)
        .get('/api/settings')
        .set('Authorization', `Bearer ${auditorToken}`);

      expect(resAuditor.status).toBe(200);
      expect(resAuditor.body.settings.bankDetails).toBeDefined();
      expect(resAuditor.body.settings.invoiceTerms).toBeDefined();
    });
  });

  describe('8. Public Zero-Auth Health Endpoint (GET /api/health & GET /health)', () => {
    it('returns 200 without any authentication token on /api/health', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
      expect(res.body.system).toBe('ZenLyft Manufacturing OS');
      expect(res.body.timestamp).toBeDefined();
    });

    it('returns 200 without any authentication token on /health', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
      expect(res.body.system).toBe('ZenLyft Manufacturing OS');
    });
  });

  describe('9. Authentication Rate Limiting (Brute-Force Protection)', () => {
    it('enforces HTTP 429 Too Many Requests when login threshold is exceeded', async () => {
      // Create dedicated app instance with a strict threshold of 3 attempts
      const strictApp = createApp({ authRateLimitMax: 3 });

      // First 3 attempts should be evaluated normally (401 invalid credentials)
      for (let i = 0; i < 3; i++) {
        const res = await request(strictApp)
          .post('/api/auth/login')
          .send({ username: 'factory_admin', password: 'WrongPassword123!' });
        expect(res.status).toBe(401);
      }

      // 4th attempt must be blocked by express-rate-limit with 429 Too Many Requests
      const blockedRes = await request(strictApp)
        .post('/api/auth/login')
        .send({ username: 'factory_admin', password: 'WrongPassword123!' });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.success).toBe(false);
      expect(blockedRes.body.error).toContain('Too many login attempts');
    });
  });

  describe('10. Strict Production Secret and Database Configuration Enforcement', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...originalEnv };
    });

    it('throws error when starting without JWT_SECRET in production mode', () => {
      const { getJwtSecret } = require('../src/middleware/auth.middleware');
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;

      expect(() => getJwtSecret()).toThrow('FATAL: JWT_SECRET environment variable is strictly required in production mode.');
    });

    it('throws error when JWT_SECRET has fewer than 32 characters in production mode', () => {
      const { getJwtSecret } = require('../src/middleware/auth.middleware');
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'short_insecure_secret';

      expect(() => getJwtSecret()).toThrow('FATAL: JWT_SECRET must be at least 32 characters in production mode.');
    });

    it('throws error when connectDB is called in production without MONGODB_URI', async () => {
      const { connectDB, disconnectDB } = require('../src/config/db');
      await disconnectDB();
      process.env.NODE_ENV = 'production';
      delete process.env.MONGODB_URI;

      await expect(connectDB()).rejects.toThrow('MONGODB_URI is required in production');

      // Reconnect for cleanup
      process.env.NODE_ENV = 'test';
      await connectDB();
    });

    it('restricts CORS to allowed origins when Origin header is present in non-test environment', async () => {
      process.env.NODE_ENV = 'development';
      process.env.ALLOWED_ORIGINS = 'https://my-authorized-app.com';
      const corsApp = createApp();

      // Allowed origin succeeds
      const resAllowed = await request(corsApp)
        .get('/api/health')
        .set('Origin', 'https://my-authorized-app.com');
      expect(resAllowed.status).toBe(200);
      expect(resAllowed.headers['access-control-allow-origin']).toBe('https://my-authorized-app.com');

      // Unauthorized origin fails CORS policy
      const resBlocked = await request(corsApp)
        .get('/api/health')
        .set('Origin', 'https://evil-unauthorized-hacker.com');
      expect(resBlocked.status).toBe(500);
    });

    it('enforces ALLOW_BENCHMARK flag in production environment', async () => {
      const { requireNonProduction } = require('../src/middleware/auth.middleware');
      process.env.NODE_ENV = 'production';
      delete process.env.ALLOW_BENCHMARK;

      const req: any = {};
      const res: any = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      const next = jest.fn();

      requireNonProduction(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));

      // When ALLOW_BENCHMARK=true is configured, next() is called
      process.env.ALLOW_BENCHMARK = 'true';
      requireNonProduction(req, res, next);
      expect(next).toHaveBeenCalled();
    });
  });
});
