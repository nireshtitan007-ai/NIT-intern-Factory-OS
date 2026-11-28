"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Customer = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const CustomerPriceListItemSchema = new mongoose_1.Schema({
    productCode: { type: String, required: true },
    unitPricePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator }
}, {
    _id: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
CustomerPriceListItemSchema.virtual('unitPrice')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.unitPricePaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.unitPricePaise = Math.round(val * 100);
    }
});
const CustomerSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    code: { type: String, required: true, index: true },
    name: { type: String, required: true, index: true },
    type: { type: String, required: true, enum: ['RETAILER', 'DISTRIBUTOR'] },
    state: { type: String, required: true },
    stateCode: { type: String, required: true },
    gstin: { type: String },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    phone: { type: String, default: '' },
    creditLimitPaise: { type: Number, default: 5000000, validate: money_1.integerPaiseValidator },
    outstandingBalancePaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    assignedSalesmanId: { type: String },
    priceList: [CustomerPriceListItemSchema],
    active: { type: Boolean, default: true, index: true },
    createdAt: { type: Date, default: Date.now }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
CustomerSchema.index({ tenantId: 1, code: 1 }, { unique: true });
CustomerSchema.virtual('creditLimit')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.creditLimitPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.creditLimitPaise = Math.round(val * 100);
    }
});
CustomerSchema.virtual('outstandingBalance')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.outstandingBalancePaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.outstandingBalancePaise = Math.round(val * 100);
    }
});
CustomerSchema.pre('validate', function (next) {
    if (this.creditLimitPaise === undefined && this.creditLimit !== undefined) {
        this.creditLimitPaise = Math.round(this.creditLimit * 100);
    }
    if (this.outstandingBalancePaise === undefined && this.outstandingBalance !== undefined) {
        this.outstandingBalancePaise = Math.round(this.outstandingBalance * 100);
    }
    if (this.priceList && Array.isArray(this.priceList)) {
        for (const item of this.priceList) {
            if (item.unitPricePaise === undefined && item.unitPrice !== undefined) {
                item.unitPricePaise = Math.round(item.unitPrice * 100);
            }
        }
    }
    next();
});
exports.Customer = (0, mongoose_1.model)('Customer', CustomerSchema);
