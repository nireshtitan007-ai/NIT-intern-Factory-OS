"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SalesOrder = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const CheckInSchema = new mongoose_1.Schema({
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    accuracyMeters: { type: Number },
    capturedAt: { type: Date }
}, { _id: false });
const SalesOrderItemSchema = new mongoose_1.Schema({
    productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true },
    productCode: { type: String, required: true },
    productName: { type: String, required: true },
    quantity: { type: Number, required: true },
    unitPricePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    lineTotalPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator }
}, {
    _id: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
SalesOrderItemSchema.virtual('unitPrice')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.unitPricePaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.unitPricePaise = Math.round(val * 100);
    }
});
SalesOrderItemSchema.virtual('lineTotal')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.lineTotalPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.lineTotalPaise = Math.round(val * 100);
    }
});
const SalesOrderSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    orderNumber: { type: String, required: true, unique: true, index: true },
    salesmanId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    salesmanName: { type: String, required: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerCode: { type: String, required: true },
    customerName: { type: String, required: true },
    customerState: { type: String, required: true },
    customerStateCode: { type: String, required: true },
    items: [SalesOrderItemSchema],
    totalAmountPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    status: {
        type: String,
        required: true,
        enum: ['SUBMITTED', 'APPROVED', 'REJECTED', 'INVOICED', 'DISPATCHED'],
        default: 'SUBMITTED',
        index: true
    },
    offlineSyncId: { type: String, index: true },
    stockCheck: {
        availableStock: { type: Number, required: true },
        isSufficient: { type: Boolean, required: true },
        shortageQuantity: { type: Number, default: 0 }
    },
    rejectionReason: { type: String },
    notes: { type: String },
    invoiceId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Invoice' },
    checkIn: { type: CheckInSchema, default: undefined },
    createdAt: { type: Date, default: Date.now, index: true }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
SalesOrderSchema.virtual('totalAmount')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.totalAmountPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.totalAmountPaise = Math.round(val * 100);
    }
});
SalesOrderSchema.pre('validate', function (next) {
    if (this.items && Array.isArray(this.items)) {
        for (const item of this.items) {
            if (item.unitPricePaise === undefined && item.unitPrice !== undefined) {
                item.unitPricePaise = Math.round(item.unitPrice * 100);
            }
            if (item.lineTotalPaise === undefined && item.lineTotal !== undefined) {
                item.lineTotalPaise = Math.round(item.lineTotal * 100);
            }
            else if (item.lineTotalPaise === undefined && item.quantity && item.unitPricePaise) {
                item.lineTotalPaise = Math.round(item.quantity * item.unitPricePaise);
            }
        }
    }
    if (this.totalAmountPaise === undefined && this.totalAmount !== undefined) {
        this.totalAmountPaise = Math.round(this.totalAmount * 100);
    }
    else if (this.totalAmountPaise === undefined && this.items && Array.isArray(this.items)) {
        this.totalAmountPaise = this.items.reduce((s, it) => s + (it.lineTotalPaise || 0), 0);
    }
    next();
});
exports.SalesOrder = (0, mongoose_1.model)('SalesOrder', SalesOrderSchema);
