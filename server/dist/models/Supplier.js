"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Supplier = void 0;
const mongoose_1 = require("mongoose");
const SupplierSchema = new mongoose_1.Schema({
    tenantId: {
        type: String,
        required: true,
        default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT',
        index: true
    },
    code: { type: String, required: true, index: true },
    name: { type: String, required: true, index: true },
    gstin: { type: String },
    state: { type: String, required: true },
    stateCode: { type: String, required: true },
    contactPerson: { type: String },
    phone: { type: String },
    email: { type: String },
    address: { type: String },
    paymentTermsDays: { type: Number, default: 30 },
    active: { type: Boolean, default: true, index: true }
}, { timestamps: true });
SupplierSchema.index({ tenantId: 1, code: 1 }, { unique: true });
exports.Supplier = (0, mongoose_1.model)('Supplier', SupplierSchema);
