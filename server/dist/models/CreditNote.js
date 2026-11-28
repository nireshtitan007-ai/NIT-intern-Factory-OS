"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreditNote = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const CreditNoteSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    creditNoteNumber: { type: String, required: true, unique: true, index: true },
    invoiceId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    invoiceNumber: { type: String, required: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerCode: { type: String, required: true },
    customerName: { type: String, required: true },
    customerState: { type: String, required: true },
    customerStateCode: { type: String, required: true },
    customerGstin: { type: String },
    reason: { type: String, required: true },
    taxableValuePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    cgstTotalPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    sgstTotalPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    igstTotalPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    grandTotalPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    isInterState: { type: Boolean, required: true },
    financialYear: { type: String, required: true, index: true },
    cancelledBy: { type: String, required: true },
    role: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, index: true }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
CreditNoteSchema.virtual('taxableValue').get(function () {
    return (0, money_1.paiseToRupees)(this.taxableValuePaise);
});
CreditNoteSchema.virtual('cgstTotal').get(function () {
    return (0, money_1.paiseToRupees)(this.cgstTotalPaise);
});
CreditNoteSchema.virtual('sgstTotal').get(function () {
    return (0, money_1.paiseToRupees)(this.sgstTotalPaise);
});
CreditNoteSchema.virtual('igstTotal').get(function () {
    return (0, money_1.paiseToRupees)(this.igstTotalPaise);
});
CreditNoteSchema.virtual('grandTotal').get(function () {
    return (0, money_1.paiseToRupees)(this.grandTotalPaise);
});
exports.CreditNote = (0, mongoose_1.model)('CreditNote', CreditNoteSchema);
