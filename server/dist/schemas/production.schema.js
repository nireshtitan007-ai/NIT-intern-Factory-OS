"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateOverheadsSchema = exports.executeProductionRunSchema = void 0;
const zod_1 = require("zod");
exports.executeProductionRunSchema = zod_1.z.object({
    productId: zod_1.z.string().optional(),
    productCode: zod_1.z.string().optional(),
    materialIssues: zod_1.z.array(zod_1.z.object({
        materialCode: zod_1.z.string(),
        actualQtyIssued: zod_1.z.number().nonnegative()
    })).optional(),
    actualOutputPackets: zod_1.z.number().int().nonnegative().optional(),
    goodOutputPackets: zod_1.z.number().int().nonnegative().optional(),
    actualFlour: zod_1.z.number().nonnegative().optional(),
    actualOil: zod_1.z.number().nonnegative().optional(),
    actualSpice: zod_1.z.number().nonnegative().optional(),
    damagedPouches: zod_1.z.number().int().nonnegative().optional().default(0),
    cartonsUsed: zod_1.z.number().int().nonnegative().optional().default(0),
    directLaborCost: zod_1.z.number().nonnegative().optional().default(0),
    directOverheadCost: zod_1.z.number().nonnegative().optional().default(0),
    supervisorName: zod_1.z.string().optional(),
    notes: zod_1.z.string().optional()
});
exports.updateOverheadsSchema = zod_1.z.object({
    laborCost: zod_1.z.number().nonnegative().optional(),
    overheadCost: zod_1.z.number().nonnegative().optional(),
    directLaborCost: zod_1.z.number().nonnegative().optional(),
    directOverheadCost: zod_1.z.number().nonnegative().optional()
});
