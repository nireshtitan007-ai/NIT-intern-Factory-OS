"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Purchase = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const PurchaseItemSchema = new mongoose_1.Schema({
    materialId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'RawMaterial', required: true },
    materialCode: { type: String, required: true },
    materialName: { type: String, required: true },
    quantity: { type: Number, required: true },
    unit: { type: String, required: true },
    ratePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    totalPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator }
}, {
    _id: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
PurchaseItemSchema.virtual('rate')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.ratePaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.ratePaise = Math.round(val * 100);
    }
});
PurchaseItemSchema.virtual('total')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.totalPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.totalPaise = Math.round(val * 100);
    }
});
const PurchaseSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    purchaseNumber: { type: String, required: true, unique: true, index: true },
    supplierId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Supplier' },
    supplierName: { type: String, required: true },
    items: [PurchaseItemSchema],
    totalAmountPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    status: { type: String, default: 'RECEIVED' },
    notes: { type: String },
    date: { type: Date, default: Date.now },
    createdAt: { type: Date, default: Date.now }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
PurchaseSchema.virtual('totalAmount')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.totalAmountPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.totalAmountPaise = Math.round(val * 100);
    }
});
PurchaseSchema.pre('validate', function (next) {
    if (this.items && Array.isArray(this.items)) {
        for (const item of this.items) {
            if (item.ratePaise === undefined && item.rate !== undefined) {
                item.ratePaise = Math.round(item.rate * 100);
            }
            if (item.totalPaise === undefined && item.total !== undefined) {
                item.totalPaise = Math.round(item.total * 100);
            }
            else if (item.totalPaise === undefined && item.quantity && item.ratePaise) {
                item.totalPaise = Math.round(item.quantity * item.ratePaise);
            }
        }
    }
    if (this.totalAmountPaise === undefined && this.totalAmount !== undefined) {
        this.totalAmountPaise = Math.round(this.totalAmount * 100);
    }
    next();
});
exports.Purchase = (0, mongoose_1.model)('Purchase', PurchaseSchema);
