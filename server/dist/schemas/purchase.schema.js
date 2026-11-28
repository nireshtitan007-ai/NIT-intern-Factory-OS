"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordPurchaseSchema = exports.purchaseItemSchema = void 0;
const zod_1 = require("zod");
exports.purchaseItemSchema = zod_1.z.object({
    materialCode: zod_1.z.string().min(1, 'Material code is required'),
    quantity: zod_1.z.number().positive('Quantity must be greater than zero'),
    rate: zod_1.z.number().positive('Rate must be greater than zero')
});
exports.recordPurchaseSchema = zod_1.z.object({
    supplierName: zod_1.z.string().min(1, 'Supplier name is required'),
    items: zod_1.z.array(exports.purchaseItemSchema).min(1, 'At least one purchase item is required'),
    notes: zod_1.z.string().optional()
});
