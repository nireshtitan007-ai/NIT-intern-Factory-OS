"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Payment = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const PaymentSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    paymentNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerCode: { type: String, required: true },
    customerName: { type: String, required: true },
    invoiceId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    invoiceNumber: { type: String, required: true },
    amountPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    paymentMethod: { type: String, default: 'BANK_TRANSFER' },
    reference: { type: String },
    date: { type: Date, default: Date.now },
    notes: { type: String },
    createdAt: { type: Date, default: Date.now }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
PaymentSchema.virtual('amount')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.amountPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.amountPaise = Math.round(val * 100);
    }
});
PaymentSchema.pre('validate', function (next) {
    if (this.amountPaise === undefined && this.amount !== undefined) {
        this.amountPaise = Math.round(this.amount * 100);
    }
    next();
});
exports.Payment = (0, mongoose_1.model)('Payment', PaymentSchema);
