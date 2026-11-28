"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RawMaterial = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const RawMaterialSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    code: { type: String, required: true, index: true },
    name: { type: String, required: true, index: true },
    category: {
        type: String,
        required: true,
        enum: ['RAW_MATERIAL', 'PACKAGING']
    },
    unit: { type: String, required: true },
    openingStock: { type: Number, default: 0 },
    currentStock: { type: Number, default: 0 },
    standardRatePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    totalValuePaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    reorderLevel: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
    createdAt: { type: Date, default: Date.now }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
RawMaterialSchema.index({ tenantId: 1, code: 1 }, { unique: true });
RawMaterialSchema.virtual('standardRate')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.standardRatePaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.standardRatePaise = Math.round(val * 100);
        if (!this.totalValuePaise && this.currentStock) {
            this.totalValuePaise = Math.round(this.currentStock * this.standardRatePaise);
        }
    }
});
RawMaterialSchema.virtual('currentWeightedRatePaise').get(function () {
    if (this.currentStock > 0 && this.totalValuePaise) {
        return this.totalValuePaise / this.currentStock;
    }
    return this.standardRatePaise;
});
RawMaterialSchema.virtual('currentWeightedRate')
    .get(function () {
    return this.currentWeightedRatePaise / 100;
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        const paiseRate = val * 100;
        if (this.currentStock > 0) {
            this.totalValuePaise = Math.round(this.currentStock * paiseRate);
        }
        if (this.standardRatePaise === undefined) {
            this.standardRatePaise = Math.round(paiseRate);
        }
    }
});
RawMaterialSchema.virtual('totalValue')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.totalValuePaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.totalValuePaise = Math.round(val * 100);
    }
});
RawMaterialSchema.pre('validate', function (next) {
    if (this.standardRatePaise === undefined && this.standardRate !== undefined) {
        this.standardRatePaise = Math.round(this.standardRate * 100);
    }
    if (!this.totalValuePaise && this.currentStock && (this.standardRatePaise || this.standardRate)) {
        const rate = this.standardRatePaise || Math.round(this.standardRate * 100);
        this.totalValuePaise = Math.round(this.currentStock * rate);
    }
    next();
});
exports.RawMaterial = (0, mongoose_1.model)('RawMaterial', RawMaterialSchema);
