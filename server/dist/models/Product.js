"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Product = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const ProductSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    code: { type: String, required: true, index: true },
    name: { type: String, required: true },
    packSize: { type: String, required: true },
    unit: { type: String, default: 'packet' },
    sellingPricePaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    gstRate: { type: Number, default: 5 },
    hsnCode: { type: String, default: '19059040' },
    packetsPerCarton: { type: Number, default: 20 },
    shelfLifeDays: { type: Number, default: 90 },
    currentStock: { type: Number, default: 0 },
    openingStock: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
    createdAt: { type: Date, default: Date.now }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
ProductSchema.index({ tenantId: 1, code: 1 }, { unique: true });
ProductSchema.virtual('sellingPrice')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.sellingPricePaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.sellingPricePaise = Math.round(val * 100);
    }
});
ProductSchema.pre('validate', function (next) {
    if (this.sellingPricePaise === undefined && this.sellingPrice !== undefined) {
        this.sellingPricePaise = Math.round(this.sellingPrice * 100);
    }
    next();
});
exports.Product = (0, mongoose_1.model)('Product', ProductSchema);
