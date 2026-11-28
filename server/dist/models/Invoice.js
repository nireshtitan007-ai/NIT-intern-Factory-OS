"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Invoice = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const InvoiceItemSchema = new mongoose_1.Schema({
    productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true },
    productCode: { type: String, required: true },
    productName: { type: String, required: true },
    hsnCode: { type: String, default: '19059040' },
    quantity: { type: Number, required: true },
    dispatchedQty: { type: Number, default: 0 },
    unitPricePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    taxableAmountPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    cgstRate: { type: Number, default: 0 },
    cgstAmountPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    sgstRate: { type: Number, default: 0 },
    sgstAmountPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    igstRate: { type: Number, default: 0 },
    igstAmountPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    totalAmountPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator }
}, {
    _id: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
InvoiceItemSchema.virtual('unitPrice')
    .get(function () { return (0, money_1.paiseToRupees)(this.unitPricePaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.unitPricePaise = Math.round(val * 100); });
InvoiceItemSchema.virtual('taxableAmount')
    .get(function () { return (0, money_1.paiseToRupees)(this.taxableAmountPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.taxableAmountPaise = Math.round(val * 100); });
InvoiceItemSchema.virtual('cgstAmount')
    .get(function () { return (0, money_1.paiseToRupees)(this.cgstAmountPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.cgstAmountPaise = Math.round(val * 100); });
InvoiceItemSchema.virtual('sgstAmount')
    .get(function () { return (0, money_1.paiseToRupees)(this.sgstAmountPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.sgstAmountPaise = Math.round(val * 100); });
InvoiceItemSchema.virtual('igstAmount')
    .get(function () { return (0, money_1.paiseToRupees)(this.igstAmountPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.igstAmountPaise = Math.round(val * 100); });
InvoiceItemSchema.virtual('totalAmount')
    .get(function () { return (0, money_1.paiseToRupees)(this.totalAmountPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.totalAmountPaise = Math.round(val * 100); });
const InvoiceSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    salesOrderId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'SalesOrder', required: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerCode: { type: String, required: true },
    customerName: { type: String, required: true },
    customerGstin: { type: String },
    customerState: { type: String, required: true },
    customerStateCode: { type: String, required: true },
    factoryState: { type: String, default: () => process.env.FACTORY_STATE || 'Tamil Nadu' },
    placeOfSupply: { type: String, required: true },
    isInterState: { type: Boolean, required: true },
    items: [InvoiceItemSchema],
    taxableValuePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    cgstTotalPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    sgstTotalPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    igstTotalPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    grandTotalPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    paidAmountPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    balanceDuePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    paymentStatus: {
        type: String,
        required: true,
        enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'],
        default: 'UNPAID',
        index: true
    },
    isDispatched: { type: Boolean, default: false },
    dispatchStatus: {
        type: String,
        enum: ['PENDING', 'PARTIALLY_DISPATCHED', 'DISPATCHED'],
        default: 'PENDING',
        index: true
    },
    dispatchDate: { type: Date },
    isCancelled: { type: Boolean, default: false, index: true },
    cancelledAt: { type: Date },
    cancellationReason: { type: String },
    creditNoteId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'CreditNote' },
    creditNoteNumber: { type: String },
    irn: { type: String, index: true },
    ackNo: { type: String },
    ackDate: { type: Date },
    isMockEInvoice: { type: Boolean, default: false },
    dueDate: { type: Date, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
    createdAt: { type: Date, default: Date.now, index: true }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
InvoiceSchema.virtual('taxableValue')
    .get(function () { return (0, money_1.paiseToRupees)(this.taxableValuePaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.taxableValuePaise = Math.round(val * 100); });
InvoiceSchema.virtual('cgstTotal')
    .get(function () { return (0, money_1.paiseToRupees)(this.cgstTotalPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.cgstTotalPaise = Math.round(val * 100); });
InvoiceSchema.virtual('sgstTotal')
    .get(function () { return (0, money_1.paiseToRupees)(this.sgstTotalPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.sgstTotalPaise = Math.round(val * 100); });
InvoiceSchema.virtual('igstTotal')
    .get(function () { return (0, money_1.paiseToRupees)(this.igstTotalPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.igstTotalPaise = Math.round(val * 100); });
InvoiceSchema.virtual('grandTotal')
    .get(function () { return (0, money_1.paiseToRupees)(this.grandTotalPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.grandTotalPaise = Math.round(val * 100); });
InvoiceSchema.virtual('paidAmount')
    .get(function () { return (0, money_1.paiseToRupees)(this.paidAmountPaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.paidAmountPaise = Math.round(val * 100); });
InvoiceSchema.virtual('balanceDue')
    .get(function () { return (0, money_1.paiseToRupees)(this.balanceDuePaise); })
    .set(function (val) { if (val !== undefined && val !== null)
    this.balanceDuePaise = Math.round(val * 100); });
InvoiceSchema.pre('validate', function (next) {
    if (this.items && Array.isArray(this.items)) {
        for (const item of this.items) {
            if (item.unitPricePaise === undefined && item.unitPrice !== undefined)
                item.unitPricePaise = Math.round(item.unitPrice * 100);
            if (item.taxableAmountPaise === undefined && item.taxableAmount !== undefined)
                item.taxableAmountPaise = Math.round(item.taxableAmount * 100);
            if (item.cgstAmountPaise === undefined && item.cgstAmount !== undefined)
                item.cgstAmountPaise = Math.round(item.cgstAmount * 100);
            if (item.sgstAmountPaise === undefined && item.sgstAmount !== undefined)
                item.sgstAmountPaise = Math.round(item.sgstAmount * 100);
            if (item.igstAmountPaise === undefined && item.igstAmount !== undefined)
                item.igstAmountPaise = Math.round(item.igstAmount * 100);
            if (item.totalAmountPaise === undefined && item.totalAmount !== undefined)
                item.totalAmountPaise = Math.round(item.totalAmount * 100);
        }
    }
    if (this.taxableValuePaise === undefined && this.taxableValue !== undefined)
        this.taxableValuePaise = Math.round(this.taxableValue * 100);
    if (this.cgstTotalPaise === undefined && this.cgstTotal !== undefined)
        this.cgstTotalPaise = Math.round(this.cgstTotal * 100);
    if (this.sgstTotalPaise === undefined && this.sgstTotal !== undefined)
        this.sgstTotalPaise = Math.round(this.sgstTotal * 100);
    if (this.igstTotalPaise === undefined && this.igstTotal !== undefined)
        this.igstTotalPaise = Math.round(this.igstTotal * 100);
    if (this.grandTotalPaise === undefined && this.grandTotal !== undefined)
        this.grandTotalPaise = Math.round(this.grandTotal * 100);
    if (this.balanceDuePaise === undefined && this.balanceDue !== undefined)
        this.balanceDuePaise = Math.round(this.balanceDue * 100);
    if (this.paidAmountPaise === undefined && this.paidAmount !== undefined)
        this.paidAmountPaise = Math.round(this.paidAmount * 100);
    next();
});
exports.Invoice = (0, mongoose_1.model)('Invoice', InvoiceSchema);
