"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BOM = void 0;
const mongoose_1 = require("mongoose");
const BOMItemSchema = new mongoose_1.Schema({
    materialId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'RawMaterial', required: true },
    materialCode: { type: String, required: true },
    materialName: { type: String, required: true },
    quantityPerBatch: { type: Number, required: true },
    unit: { type: String, required: true },
    standardRate: { type: Number, required: true },
    standardRatePaise: { type: Number, default: 0 },
    consumptionBasis: {
        type: String,
        enum: ['PER_BATCH', 'PER_GOOD_PACKET_PLUS_SCRAP', 'PER_N_PACKETS'],
        default: 'PER_BATCH'
    },
    packetsPerUnit: { type: Number, default: 1 }
}, { _id: false });
const BOMSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true },
    productCode: { type: String, required: true },
    productName: { type: String, required: true },
    batchExpectedOutput: { type: Number, required: true, default: 200 },
    outputUnit: { type: String, default: 'packets' },
    tolerancePercent: { type: Number, default: 3 },
    rawMaterials: [BOMItemSchema],
    packagingMaterials: [BOMItemSchema],
    active: { type: Boolean, default: true, index: true },
    createdAt: { type: Date, default: Date.now }
});
BOMSchema.index({ tenantId: 1, productId: 1 }, { unique: true });
exports.BOM = (0, mongoose_1.model)('BOM', BOMSchema);
