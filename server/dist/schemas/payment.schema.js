"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordPaymentSchema = void 0;
const zod_1 = require("zod");
exports.recordPaymentSchema = zod_1.z.object({
    invoiceId: zod_1.z.string().min(1, 'Invoice ID is required'),
    amount: zod_1.z.number().positive('Payment amount must be greater than zero'),
    paymentMethod: zod_1.z.string().optional().default('BANK_TRANSFER'),
    reference: zod_1.z.string().optional(),
    receivedBy: zod_1.z.string().optional(),
    notes: zod_1.z.string().optional()
});
