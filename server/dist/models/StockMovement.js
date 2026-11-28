"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StockMovement = void 0;
const mongoose_1 = require("mongoose");
const money_1 = require("../utils/money");
const StockMovementSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    itemType: {
        type: String,
        required: true,
        enum: ['RAW_MATERIAL', 'PACKAGING', 'FINISHED_GOOD'],
        index: true
    },
    itemId: { type: mongoose_1.Schema.Types.ObjectId, required: true, index: true },
    itemCode: { type: String, required: true },
    itemName: { type: String, required: true },
    movementType: {
        type: String,
        required: true,
        enum: [
            'OPENING_BALANCE',
            'PURCHASE_RECEIPT',
            'PRODUCTION_ISSUE',
            'PRODUCTION_RECEIPT',
            'SALES_DISPATCH',
            'DAMAGED_SCRAP',
            'ADJUSTMENT'
        ],
        index: true
    },
    quantity: { type: Number, required: true },
    unit: { type: String, required: true },
    unitCostPaise: { type: Number, default: 0 },
    totalCostPaise: { type: Number, default: 0, validate: money_1.integerPaiseValidator },
    sourceDocType: {
        type: String,
        required: true,
        enum: ['PURCHASE', 'PRODUCTION_RUN', 'INVOICE', 'MANUAL_ADJUSTMENT', 'OPENING']
    },
    sourceDocId: { type: String },
    batchNumber: { type: String },
    expiryDate: { type: Date },
    runningBalance: { type: Number, required: true },
    notes: { type: String },
    createdBy: { type: String, default: 'SYSTEM' },
    createdAt: { type: Date, default: Date.now, index: true }
}, {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});
StockMovementSchema.virtual('unitCost')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.unitCostPaise || 0);
})
    .set(function (val) {
    if (val !== undefined && val !== null)
        this.unitCostPaise = val * 100;
});
StockMovementSchema.virtual('totalCost')
    .get(function () {
    return (0, money_1.paiseToRupees)(this.totalCostPaise || 0);
})
    .set(function (val) {
    if (val !== undefined && val !== null)
        this.totalCostPaise = Math.round(val * 100);
});
// Enforce strict ledger immutability
StockMovementSchema.pre('save', function (next) {
    if (!this.isNew) {
        return next(new Error('IMMUTABLE_LEDGER_VIOLATION: Existing StockMovement records cannot be modified.'));
    }
    if (!this.unitCostPaise && this.unitCost) {
        this.unitCostPaise = Math.round(this.unitCost * 100);
    }
    if (!this.totalCostPaise && this.totalCost) {
        this.totalCostPaise = Math.round(this.totalCost * 100);
    }
    next();
});
const blockMutation = function () {
    // Allow reset strictly during initial test DB wipe if ALLOW_LEDGER_RESET is enabled
    if (process.env.ALLOW_LEDGER_RESET === 'true') {
        return;
    }
    throw new Error('IMMUTABLE_LEDGER_VIOLATION: StockMovement ledger entries are strictly immutable and cannot be updated or deleted.');
};
StockMovementSchema.pre('updateOne', blockMutation);
StockMovementSchema.pre('updateMany', blockMutation);
StockMovementSchema.pre('findOneAndUpdate', blockMutation);
StockMovementSchema.pre('deleteOne', blockMutation);
StockMovementSchema.pre('deleteMany', blockMutation);
StockMovementSchema.pre('findOneAndDelete', blockMutation);
exports.StockMovement = (0, mongoose_1.model)('StockMovement', StockMovementSchema);
