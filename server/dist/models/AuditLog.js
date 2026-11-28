"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditLog = void 0;
const mongoose_1 = require("mongoose");
const AuditLogSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true, default: () => process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT', index: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    performedBy: { type: String, required: true },
    role: { type: String, required: true },
    details: { type: mongoose_1.Schema.Types.Mixed, default: {} },
    ipAddress: { type: String },
    timestamp: { type: Date, default: Date.now, index: true }
});
// Enforce append-only immutable audit trail: no updates or deletes permitted
AuditLogSchema.pre('save', function (next) {
    if (!this.isNew) {
        return next(new Error('IMMUTABLE_AUDIT_LOG_VIOLATION: AuditLog records are append-only and cannot be updated.'));
    }
    next();
});
const blockAuditMutation = function () {
    // Allow reset strictly during initial test DB wipe if ALLOW_LEDGER_RESET is enabled
    if (process.env.ALLOW_LEDGER_RESET === 'true') {
        return;
    }
    throw new Error('IMMUTABLE_AUDIT_LOG_VIOLATION: AuditLog entries are strictly append-only and cannot be modified or deleted.');
};
AuditLogSchema.pre('updateOne', blockAuditMutation);
AuditLogSchema.pre('updateMany', blockAuditMutation);
AuditLogSchema.pre('findOneAndUpdate', blockAuditMutation);
AuditLogSchema.pre('deleteOne', blockAuditMutation);
AuditLogSchema.pre('deleteMany', blockAuditMutation);
AuditLogSchema.pre('findOneAndDelete', blockAuditMutation);
exports.AuditLog = (0, mongoose_1.model)('AuditLog', AuditLogSchema);
