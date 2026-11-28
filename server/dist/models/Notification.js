"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Notification = void 0;
const mongoose_1 = require("mongoose");
const NotificationSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    recipientPhone: { type: String, required: true, index: true },
    recipientName: { type: String, required: true },
    templateType: {
        type: String,
        required: true,
        enum: [
            'ORDER_CONFIRMATION',
            'INVOICE_DELIVERY',
            'DISPATCH_ALERT',
            'PAYMENT_RECEIPT',
            'LOW_STOCK_ALERT',
            'PRODUCTION_VARIANCE_ALERT'
        ],
        index: true
    },
    messageBody: { type: String, required: true },
    status: {
        type: String,
        required: true,
        enum: ['PENDING', 'QUEUED', 'SENT', 'FAILED'],
        default: 'QUEUED',
        index: true
    },
    provider: { type: String, default: 'OPENWA' },
    sourceDocType: { type: String },
    sourceDocId: { type: String },
    retryCount: { type: Number, default: 0 },
    deliveryStatus: { type: String, default: 'DELIVERED' },
    sentAt: { type: Date },
    error: { type: String },
    createdAt: { type: Date, default: Date.now, index: true }
});
exports.Notification = (0, mongoose_1.model)('Notification', NotificationSchema);
