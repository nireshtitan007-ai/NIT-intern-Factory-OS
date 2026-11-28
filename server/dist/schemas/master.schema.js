"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateSupplierSchema = exports.createSupplierSchema = exports.updateBOMSchema = exports.createBOMSchema = exports.updateRawMaterialSchema = exports.createRawMaterialSchema = exports.updateProductSchema = exports.createProductSchema = exports.updateCustomerSchema = exports.createCustomerSchema = void 0;
const zod_1 = require("zod");
exports.createCustomerSchema = zod_1.z.object({
    code: zod_1.z.string().min(1, 'Customer code is required').trim(),
    name: zod_1.z.string().min(1, 'Customer name is required').trim(),
    type: zod_1.z.enum(['RETAILER', 'DISTRIBUTOR']),
    state: zod_1.z.string().min(1, 'State is required'),
    stateCode: zod_1.z.string().min(1, 'State code is required'),
    gstin: zod_1.z.string().optional(),
    address: zod_1.z.string().optional(),
    city: zod_1.z.string().optional(),
    phone: zod_1.z.string().optional(),
    creditLimit: zod_1.z.number().nonnegative().optional(),
    assignedSalesmanId: zod_1.z.string().optional(),
    priceList: zod_1.z.array(zod_1.z.object({
        productCode: zod_1.z.string().min(1),
        unitPrice: zod_1.z.number().positive('Unit price must be positive')
    })).optional()
});
exports.updateCustomerSchema = exports.createCustomerSchema.partial();
exports.createProductSchema = zod_1.z.object({
    code: zod_1.z.string().min(1, 'Product code is required').trim(),
    name: zod_1.z.string().min(1, 'Product name is required').trim(),
    packSize: zod_1.z.string().min(1, 'Pack size is required'),
    unit: zod_1.z.string().default('packet'),
    sellingPrice: zod_1.z.number().positive('Selling price must be positive'),
    gstRate: zod_1.z.number().nonnegative().default(5),
    hsnCode: zod_1.z.string().default('19059040'),
    packetsPerCarton: zod_1.z.number().int().positive().default(20),
    shelfLifeDays: zod_1.z.number().int().positive().default(90)
});
exports.updateProductSchema = exports.createProductSchema.partial();
exports.createRawMaterialSchema = zod_1.z.object({
    code: zod_1.z.string().min(1, 'Material code is required').trim(),
    name: zod_1.z.string().min(1, 'Material name is required').trim(),
    category: zod_1.z.enum(['RAW_MATERIAL', 'PACKAGING']),
    unit: zod_1.z.string().min(1, 'Unit is required'),
    standardRate: zod_1.z.number().nonnegative('Standard rate cannot be negative'),
    reorderLevel: zod_1.z.number().nonnegative().default(0)
});
exports.updateRawMaterialSchema = exports.createRawMaterialSchema.partial();
exports.createBOMSchema = zod_1.z.object({
    productId: zod_1.z.string().min(1, 'Product ID is required'),
    batchExpectedOutput: zod_1.z.number().positive('Batch expected output must be positive'),
    outputUnit: zod_1.z.string().default('packets'),
    tolerancePercent: zod_1.z.number().nonnegative().default(3),
    rawMaterials: zod_1.z.array(zod_1.z.object({
        materialId: zod_1.z.string().min(1),
        quantityPerBatch: zod_1.z.number().positive(),
        unit: zod_1.z.string(),
        standardRate: zod_1.z.number().nonnegative(),
        consumptionBasis: zod_1.z.enum(['PER_BATCH', 'PER_GOOD_PACKET_PLUS_SCRAP', 'PER_N_PACKETS']).optional(),
        packetsPerUnit: zod_1.z.number().positive().optional()
    })),
    packagingMaterials: zod_1.z.array(zod_1.z.object({
        materialId: zod_1.z.string().min(1),
        quantityPerBatch: zod_1.z.number().positive(),
        unit: zod_1.z.string(),
        standardRate: zod_1.z.number().nonnegative(),
        consumptionBasis: zod_1.z.enum(['PER_BATCH', 'PER_GOOD_PACKET_PLUS_SCRAP', 'PER_N_PACKETS']).optional(),
        packetsPerUnit: zod_1.z.number().positive().optional()
    }))
});
exports.updateBOMSchema = exports.createBOMSchema.partial();
exports.createSupplierSchema = zod_1.z.object({
    code: zod_1.z.string().min(1, 'Supplier code is required').trim(),
    name: zod_1.z.string().min(1, 'Supplier name is required').trim(),
    gstin: zod_1.z.string().optional(),
    state: zod_1.z.string().min(1, 'State is required'),
    stateCode: zod_1.z.string().min(1, 'State code is required'),
    contactPerson: zod_1.z.string().optional(),
    phone: zod_1.z.string().optional(),
    email: zod_1.z.string().email().optional().or(zod_1.z.literal('')),
    address: zod_1.z.string().optional(),
    paymentTermsDays: zod_1.z.number().int().nonnegative().default(30)
});
exports.updateSupplierSchema = exports.createSupplierSchema.partial();
