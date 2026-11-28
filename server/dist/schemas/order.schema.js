"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dispatchOrderSchema = exports.rejectOrderSchema = exports.approveOrderSchema = exports.syncOfflineBatchSchema = exports.createOrderSchema = exports.checkInSchema = exports.orderItemSchema = void 0;
const zod_1 = require("zod");
exports.orderItemSchema = zod_1.z.object({
    productCode: zod_1.z.string().min(1, 'Product code is required'),
    quantity: zod_1.z.number().positive('Quantity must be a positive number'),
    unitPrice: zod_1.z.number().nonnegative().optional()
});
exports.checkInSchema = zod_1.z.object({
    lat: zod_1.z.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90'),
    lng: zod_1.z.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180'),
    accuracyMeters: zod_1.z.number().nonnegative().optional(),
    capturedAt: zod_1.z.union([zod_1.z.string(), zod_1.z.date()]).optional()
}).optional();
exports.createOrderSchema = zod_1.z.object({
    customerId: zod_1.z.string().min(1, 'Customer ID is required'),
    salesmanName: zod_1.z.string().optional(),
    salesmanId: zod_1.z.string().optional(),
    items: zod_1.z.array(exports.orderItemSchema).min(1, 'At least one item is required'),
    offlineSyncId: zod_1.z.string().optional(),
    checkIn: exports.checkInSchema,
    notes: zod_1.z.string().optional()
});
exports.syncOfflineBatchSchema = zod_1.z.object({
    orders: zod_1.z.array(zod_1.z.object({
        customerId: zod_1.z.string().min(1),
        salesmanName: zod_1.z.string().optional(),
        salesmanId: zod_1.z.string().optional(),
        offlineSyncId: zod_1.z.string().min(1, 'offlineSyncId is required for offline sync deduplication'),
        items: zod_1.z.array(exports.orderItemSchema).min(1),
        checkIn: exports.checkInSchema,
        notes: zod_1.z.string().optional()
    })).min(1, 'Orders array cannot be empty')
});
exports.approveOrderSchema = zod_1.z.object({
    approverName: zod_1.z.string().optional(),
    notes: zod_1.z.string().optional()
}).optional().default({});
exports.rejectOrderSchema = zod_1.z.object({
    reason: zod_1.z.string().min(1, 'Rejection reason is required'),
    rejectedBy: zod_1.z.string().optional()
});
exports.dispatchOrderSchema = zod_1.z.object({
    dispatcherName: zod_1.z.string().optional()
}).optional().default({});
