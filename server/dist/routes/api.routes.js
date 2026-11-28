"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const api_controller_1 = require("../controllers/api.controller");
const auth_controller_1 = require("../controllers/auth.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const validation_middleware_1 = require("../middleware/validation.middleware");
const auth_schema_1 = require("../schemas/auth.schema");
const order_schema_1 = require("../schemas/order.schema");
const purchase_schema_1 = require("../schemas/purchase.schema");
const production_schema_1 = require("../schemas/production.schema");
const payment_schema_1 = require("../schemas/payment.schema");
const inquiry_schema_1 = require("../schemas/inquiry.schema");
const master_schema_1 = require("../schemas/master.schema");
const realtime_service_1 = require("../services/realtime.service");
const router = (0, express_1.Router)();
// --- Health Check (Public / Zero-Auth for Liveness Probes & Docker) ---
router.get('/health', (req, res) => res.status(200).json({ status: 'healthy', system: 'ZenLyft Manufacturing OS', timestamp: new Date().toISOString() }));
// --- Authentication & Multi-User Identity ---
router.post('/auth/login', (0, validation_middleware_1.validateBody)(auth_schema_1.loginSchema), auth_controller_1.AuthController.login);
router.post('/auth/admin-login', (0, validation_middleware_1.validateBody)(auth_schema_1.loginSchema), auth_controller_1.AuthController.adminLogin);
router.post('/auth/salesman-mobile-login', (0, validation_middleware_1.validateBody)(auth_schema_1.salesmanMobileLoginSchema), auth_controller_1.AuthController.salesmanMobileLogin);
router.get('/auth/me', auth_middleware_1.authenticate, auth_controller_1.AuthController.me);
router.put('/auth/profile', auth_middleware_1.authenticate, (0, validation_middleware_1.validateBody)(auth_schema_1.updateProfileSchema), auth_controller_1.AuthController.updateProfile);
router.put('/auth/change-password', auth_middleware_1.authenticate, (0, validation_middleware_1.validateBody)(auth_schema_1.changePasswordSchema), auth_controller_1.AuthController.changePassword);
router.get('/auth/users', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, auth_controller_1.AuthController.listUsers);
router.post('/auth/users', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, (0, validation_middleware_1.validateBody)(auth_schema_1.createUserSchema), auth_controller_1.AuthController.createUser);
router.put('/auth/users/:id/status', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, auth_controller_1.AuthController.toggleUserStatus);
router.put('/auth/users/:id/reset-password', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, (0, validation_middleware_1.validateBody)(auth_schema_1.resetPasswordSchema), auth_controller_1.AuthController.resetPassword);
// --- Realtime Server-Sent Events (SSE) (Requires Authentication) ---
router.get('/realtime/events', auth_middleware_1.authenticate, (req, res) => realtime_service_1.RealtimeService.subscribe(res));
// --- Benchmark & System Initialization (Protected by Admin + Non-Production Flag) ---
router.post('/benchmark/seed', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, auth_middleware_1.requireNonProduction, api_controller_1.ApiController.seedBenchmark);
router.post('/benchmark/run', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, auth_middleware_1.requireNonProduction, api_controller_1.ApiController.runBenchmark);
// --- Factory Settings ---
router.get('/settings', auth_middleware_1.authenticate, api_controller_1.ApiController.getSettings);
// --- Master Data (Shared across operational modules with complete CRUD & audit logging) ---
// Customers
router.get('/customers', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'salesman', 'sales_manager', 'accountant', 'auditor'), api_controller_1.ApiController.getCustomers);
router.post('/customers', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), (0, validation_middleware_1.validateBody)(master_schema_1.createCustomerSchema), api_controller_1.ApiController.createCustomer);
router.put('/customers/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), (0, validation_middleware_1.validateBody)(master_schema_1.updateCustomerSchema), api_controller_1.ApiController.updateCustomer);
router.delete('/customers/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), api_controller_1.ApiController.deleteCustomer);
// Products
router.get('/products', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'salesman', 'sales_manager', 'production', 'accountant', 'auditor', 'purchase', 'inventory'), api_controller_1.ApiController.getProducts);
router.post('/products', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), (0, validation_middleware_1.validateBody)(master_schema_1.createProductSchema), api_controller_1.ApiController.createProduct);
router.put('/products/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), (0, validation_middleware_1.validateBody)(master_schema_1.updateProductSchema), api_controller_1.ApiController.updateProduct);
router.delete('/products/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), api_controller_1.ApiController.deleteProduct);
// Raw Materials
router.get('/raw-materials', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'purchase', 'inventory', 'accountant', 'auditor'), api_controller_1.ApiController.getRawMaterials);
router.post('/raw-materials', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'purchase'), (0, validation_middleware_1.validateBody)(master_schema_1.createRawMaterialSchema), api_controller_1.ApiController.createRawMaterial);
router.put('/raw-materials/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'purchase'), (0, validation_middleware_1.validateBody)(master_schema_1.updateRawMaterialSchema), api_controller_1.ApiController.updateRawMaterial);
router.delete('/raw-materials/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'purchase'), api_controller_1.ApiController.deleteRawMaterial);
// BOMs
router.get('/boms', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'inventory', 'accountant', 'auditor'), api_controller_1.ApiController.getBOMs);
router.post('/boms', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production'), (0, validation_middleware_1.validateBody)(master_schema_1.createBOMSchema), api_controller_1.ApiController.createBOM);
router.put('/boms/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production'), (0, validation_middleware_1.validateBody)(master_schema_1.updateBOMSchema), api_controller_1.ApiController.updateBOM);
router.delete('/boms/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production'), api_controller_1.ApiController.deleteBOM);
// Suppliers
router.get('/suppliers', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'purchase', 'accountant', 'auditor'), api_controller_1.ApiController.getSuppliers);
router.post('/suppliers', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'purchase'), (0, validation_middleware_1.validateBody)(master_schema_1.createSupplierSchema), api_controller_1.ApiController.createSupplier);
router.put('/suppliers/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'purchase'), (0, validation_middleware_1.validateBody)(master_schema_1.updateSupplierSchema), api_controller_1.ApiController.updateSupplier);
router.delete('/suppliers/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'purchase'), api_controller_1.ApiController.deleteSupplier);
// Low-Stock Reorder Alerts
router.get('/inventory/reorder-alerts', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'purchase', 'production', 'inventory'), api_controller_1.ApiController.getReorderAlerts);
// --- Authoritative Central Inventory ---
router.get('/inventory/stock-summary', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'inventory', 'purchase', 'accountant', 'auditor'), api_controller_1.ApiController.getStockSummary);
router.get('/inventory/ledger', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'inventory', 'purchase', 'accountant', 'auditor'), api_controller_1.ApiController.getStockLedger);
router.get('/inventory/reconcile', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'inventory', 'accountant', 'auditor'), api_controller_1.ApiController.reconcileInventory);
router.post('/inventory/reconcile', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'inventory', 'accountant', 'auditor'), api_controller_1.ApiController.reconcileInventory);
// --- Procurement & Purchases ---
router.get('/purchases', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'purchase', 'inventory', 'accountant', 'auditor'), api_controller_1.ApiController.getPurchases);
router.post('/purchases', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'purchase', 'inventory'), (0, validation_middleware_1.validateBody)(purchase_schema_1.recordPurchaseSchema), api_controller_1.ApiController.recordPurchase);
// --- Production & Manufacturing ---
router.get('/production/plan', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production'), api_controller_1.ApiController.getProductionPlan);
router.get('/production/runs', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'accountant', 'auditor'), api_controller_1.ApiController.getProductionRuns);
router.post('/production/runs', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production'), (0, validation_middleware_1.validateBody)(production_schema_1.executeProductionRunSchema), api_controller_1.ApiController.executeProductionRun);
router.put('/production/runs/:id/costs', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'accountant'), (0, validation_middleware_1.validateBody)(production_schema_1.updateOverheadsSchema), api_controller_1.ApiController.updateRunOverheads);
// --- Sales Orders & Offline Sync ---
router.get('/orders/mine/summary', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('salesman', 'sales_manager'), api_controller_1.ApiController.getMySalesSummary);
router.get('/orders', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'salesman', 'sales_manager', 'accountant', 'auditor'), api_controller_1.ApiController.getSalesOrders);
router.post('/orders', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'salesman', 'sales_manager'), (0, validation_middleware_1.validateBody)(order_schema_1.createOrderSchema), api_controller_1.ApiController.createSalesOrder);
router.put('/orders/:id', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), api_controller_1.ApiController.editOrder);
router.post('/orders/sync-batch', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'salesman', 'sales_manager'), (0, validation_middleware_1.validateBody)(order_schema_1.syncOfflineBatchSchema), api_controller_1.ApiController.syncOfflineOrders);
router.put('/orders/:id/approve', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), (0, validation_middleware_1.validateBody)(order_schema_1.approveOrderSchema), api_controller_1.ApiController.approveOrder);
router.put('/orders/:id/reject', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), (0, validation_middleware_1.validateBody)(order_schema_1.rejectOrderSchema), api_controller_1.ApiController.rejectOrder);
router.put('/orders/:id/dispatch', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'inventory'), (0, validation_middleware_1.validateBody)(order_schema_1.dispatchOrderSchema), api_controller_1.ApiController.dispatchOrder);
// --- Invoicing & GST Tax Engine ---
router.get('/invoices', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor', 'salesman', 'sales_manager'), api_controller_1.ApiController.getInvoices);
router.post('/invoices/:id/cancel', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), api_controller_1.ApiController.cancelInvoice);
router.post('/invoices/:id/dispatch', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'inventory'), api_controller_1.ApiController.dispatchOrder);
router.get('/invoices/:id/pdf', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor', 'salesman', 'sales_manager'), api_controller_1.ApiController.getInvoicePDF);
router.get('/invoices/:id/credit-note/pdf', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getCreditNotePDF);
router.get('/invoices/:id/einvoice-json', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getEInvoiceJSON);
router.post('/invoices/:id/einvoice/generate-mock', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant'), api_controller_1.ApiController.generateMockEInvoice);
// --- Collections & Payments ---
router.get('/payments', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getPayments);
router.post('/payments', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant'), (0, validation_middleware_1.validateBody)(payment_schema_1.recordPaymentSchema), api_controller_1.ApiController.recordPayment);
// --- Regulatory, Financial & Production Reports ---
router.get('/reports/purchase-register', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor', 'purchase'), api_controller_1.ApiController.getPurchaseRegister);
router.get('/reports/sales-register', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getSalesRegister);
router.get('/reports/tally-sales-vouchers', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getTallySalesVouchers);
router.get('/reports/customer-sales', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getCustomerWiseSales);
router.get('/reports/customer-wise-sales', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getCustomerWiseSales);
router.get('/reports/product-sales', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getProductWiseSales);
router.get('/reports/product-wise-sales', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getProductWiseSales);
router.get('/reports/gst-summary', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getGSTSummary);
router.get('/reports/collections', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getCollectionsReport);
router.get('/reports/production-report', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'accountant', 'auditor'), api_controller_1.ApiController.getProductionReport);
router.get('/reports/outstanding', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'accountant', 'auditor'), api_controller_1.ApiController.getOutstanding);
router.get('/reports/stock-ledger-range', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'production', 'inventory', 'accountant', 'auditor'), api_controller_1.ApiController.getStockLedgerRange);
// --- Admin Control Centre, Owner Dashboard & Immutable Audit Trail ---
router.get('/admin/overview', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, api_controller_1.ApiController.getAdminOverview);
router.get('/owner/overview', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('owner', 'admin', 'auditor'), api_controller_1.ApiController.getOwnerOverview);
router.get('/audit-logs', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner', 'auditor'), api_controller_1.ApiController.getAuditLogs);
// --- WhatsApp & OpenWA Automation ---
router.get('/whatsapp/notifications', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), api_controller_1.ApiController.getWhatsAppNotifications);
router.post('/whatsapp/send-test', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), api_controller_1.ApiController.sendTestWhatsApp);
router.get('/whatsapp/status', auth_middleware_1.authenticate, (0, auth_middleware_1.requireRoles)('admin', 'owner'), api_controller_1.ApiController.getWhatsAppStatus);
// --- Public Inquiries & Enterprise Onboarding ---
router.post('/inquiries', (0, validation_middleware_1.validateBody)(inquiry_schema_1.submitInquirySchema), api_controller_1.ApiController.submitInquiry);
router.get('/inquiries', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, api_controller_1.ApiController.getInquiries);
router.put('/inquiries/:id', auth_middleware_1.authenticate, auth_middleware_1.requireAdmin, (0, validation_middleware_1.validateBody)(inquiry_schema_1.updateInquiryStatusSchema), api_controller_1.ApiController.updateInquiryStatus);
exports.default = router;
