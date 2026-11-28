"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductionRun = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const IssuedMaterialSchema = new mongoose_1.Schema({
    materialId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'RawMaterial', required: true },
    materialCode: { type: String, required: true },
    materialName: { type: String, required: true },
    standardQty: { type: Number, required: true },
    actualQtyIssued: { type: Number, required: true },
    unit: { type: String, required: true },
    unitCostPaise: { type: Number, default: 0 },
    totalCostPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    varianceQty: { type: Number, required: true },
    variancePercent: { type: Number, required: true },
    varianceFlagged: { type: Boolean, default: false }
}, {
    _id: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
IssuedMaterialSchema.virtual('unitCost')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.unitCostPaise || 0);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.unitCostPaise = val * 100;
    }
});
IssuedMaterialSchema.virtual('totalCost')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.totalCostPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null) {
        this.totalCostPaise = Math.round(val * 100);
    }
});
const ProductionRunSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    runNumber: { type: String, required: true, unique: true, index: true },
    productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    productCode: { type: String, required: true },
    productName: { type: String, required: true },
    batchExpectedOutput: { type: Number, required: true },
    actualOutputPackets: { type: Number, required: true },
    damagedPouches: { type: Number, default: 0 },
    cartonsUsed: { type: Number, default: 0 },
    yieldPercent: { type: Number, required: true },
    yieldVariancePercent: { type: Number, required: true },
    yieldVarianceFlagged: { type: Boolean, default: false },
    materialsIssued: [IssuedMaterialSchema],
    directLaborCostPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    directOverheadCostPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    totalMaterialCostPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    totalProductionCostPaise: { type: Number, required: true, validate: money_1.integerPaiseValidator },
    costPerPacketPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    supervisorName: { type: String, required: true },
    notes: { type: String },
    status: { type: String, default: 'COMPLETED' },
    createdAt: { type: Date, default: Date.now, index: true }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
ProductionRunSchema.virtual('directLaborCost')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.directLaborCostPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null)
        this.directLaborCostPaise = Math.round(val * 100);
});
ProductionRunSchema.virtual('directOverheadCost')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.directOverheadCostPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null)
        this.directOverheadCostPaise = Math.round(val * 100);
});
ProductionRunSchema.virtual('totalMaterialCost')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.totalMaterialCostPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null)
        this.totalMaterialCostPaise = Math.round(val * 100);
});
ProductionRunSchema.virtual('totalProductionCost')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.totalProductionCostPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null)
        this.totalProductionCostPaise = Math.round(val * 100);
});
ProductionRunSchema.virtual('costPerPacket')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.costPerPacketPaise);
})
    .set(function (val) {
    if (val !== undefined && val !== null)
        this.costPerPacketPaise = Math.round(val * 100);
});
ProductionRunSchema.pre('validate', function (next) {
    if (this.materialsIssued && Array.isArray(this.materialsIssued)) {
        for (const item of this.materialsIssued) {
            if (item.unitCostPaise === undefined && item.unitCost !== undefined) {
                item.unitCostPaise = Math.round(item.unitCost * 100);
            }
            if (item.totalCostPaise === undefined && item.totalCost !== undefined) {
                item.totalCostPaise = Math.round(item.totalCost * 100);
            }
        }
    }
    if (this.directLaborCostPaise === undefined && this.directLaborCost !== undefined) {
        this.directLaborCostPaise = Math.round(this.directLaborCost * 100);
    }
    if (this.directOverheadCostPaise === undefined && this.directOverheadCost !== undefined) {
        this.directOverheadCostPaise = Math.round(this.directOverheadCost * 100);
    }
    if (this.totalMaterialCostPaise === undefined && this.totalMaterialCost !== undefined) {
        this.totalMaterialCostPaise = Math.round(this.totalMaterialCost * 100);
    }
    if (this.totalProductionCostPaise === undefined && this.totalProductionCost !== undefined) {
        this.totalProductionCostPaise = Math.round(this.totalProductionCost * 100);
    }
    if (this.costPerPacketPaise === undefined && this.costPerPacket !== undefined) {
        this.costPerPacketPaise = Math.round(this.costPerPacket * 100);
    }
    next();
});
exports.ProductionRun = (0, mongoose_1.model)('ProductionRun', ProductionRunSchema);
