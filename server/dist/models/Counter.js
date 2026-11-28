"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Counter = void 0;
exports.getNextSequence = getNextSequence;
const mongoose_1 = require("mongoose");
const CounterSchema = new mongoose_1.Schema({
    tenantId: { type: String, required: true },
    key: { type: String, required: true },
    seq: { type: Number, default: 0 }
});
CounterSchema.index({ tenantId: 1, key: 1 }, { unique: true });
exports.Counter = (0, mongoose_1.model)('Counter', CounterSchema);
/**
 * Generates an atomic monotonically increasing sequence number per tenant and key.
 * Used for tamper-proof document numbering (runs, orders, invoices, payments, credit notes).
 */
async function getNextSequence(tenantId, key, session) {
    const options = { new: true, upsert: true, session: session || undefined };
    const counter = await exports.Counter.findOneAndUpdate({ tenantId, key }, { $inc: { seq: 1 } }, options);
    return counter ? counter.seq : 1;
}
