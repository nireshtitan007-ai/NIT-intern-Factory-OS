"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductionService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const stockLedger_service_1 = require("./stockLedger.service");
const whatsapp_service_1 = require("./whatsapp.service");
const realtime_service_1 = require("./realtime.service");
const money_1 = require("../utils/money");
const units_1 = require("../utils/units");
class ProductionService {
    /**
     * Executes a complete BOM-driven production run:
     * 1. Dynamic scaling by `batches` (fractional or integer).
     * 2. Iterates dynamically over bom.rawMaterials and bom.packagingMaterials (zero regex/hardcoding).
     * 3. Pre-validates ALL material availability before modifying any state (returns HTTP 400 on shortage).
     * 4. Multi-unit conversion support on all input lines with conversion notes.
     * 5. Atomically records stock ledger movements inside a MongoDB ACID transaction session.
     * 6. Generates batch number and shelf-life expiry date for FEFO finished goods tracking.
     * 7. Values finished goods receipt strictly at computed unit production cost (not selling price).
     */
    static async executeRun(params) {
        const product = await models_1.Product.findById(params.productId);
        if (!product)
            throw new Error(`Product with ID ${params.productId} not found`);
        const tenantId = params.tenantId || product.tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        const bom = await models_1.BOM.findOne({ tenantId, productId: product._id }) || await models_1.BOM.findOne({ productId: product._id });
        if (!bom)
            throw new Error(`No BOM found for product ${product.name}`);
        // Batches calculation: default 1, can be fractional
        let batches = params.batches !== undefined ? params.batches : 1;
        if (params.batchExpectedOutput !== undefined && params.batches === undefined && bom.batchExpectedOutput > 0) {
            batches = params.batchExpectedOutput / bom.batchExpectedOutput;
        }
        const scaledExpectedOutput = Math.round(bom.batchExpectedOutput * batches);
        const actualOutputPackets = params.actualOutputPackets;
        const damagedPouches = params.damagedPouches || 0;
        const tolerance = bom.tolerancePercent || 3;
        // Yield Calculations
        const yieldPercent = scaledExpectedOutput > 0
            ? Math.round((actualOutputPackets / scaledExpectedOutput) * 10000) / 100
            : 100;
        const yieldVariancePercent = Math.round((yieldPercent - 100) * 100) / 100;
        const yieldVarianceFlagged = Math.abs(yieldVariancePercent) > tolerance;
        // Map input issues by material code
        const issueMap = new Map();
        if (params.materialIssues) {
            for (const item of params.materialIssues) {
                issueMap.set(item.materialCode.toUpperCase(), { qty: item.actualQtyIssued, unit: item.unit });
            }
        }
        const plannedIssues = [];
        let totalMaterialCostPaise = 0;
        // 1. Process Raw Materials from BOM
        for (const bomRaw of bom.rawMaterials) {
            const rawMaterial = await models_1.RawMaterial.findById(bomRaw.materialId);
            if (!rawMaterial)
                continue;
            const code = rawMaterial.code.toUpperCase();
            const standardQty = Math.round(bomRaw.quantityPerBatch * batches * 1000) / 1000;
            let actualQty = standardQty;
            let conversionNote = '';
            if (issueMap.has(code)) {
                const entry = issueMap.get(code);
                if (entry.unit && entry.unit.toLowerCase() !== rawMaterial.unit.toLowerCase()) {
                    actualQty = (0, units_1.convert)(entry.qty, entry.unit, rawMaterial.unit);
                    conversionNote = ` (Entered as ${entry.qty} ${entry.unit})`;
                }
                else {
                    actualQty = entry.qty;
                }
            }
            const varianceQty = Math.round((actualQty - standardQty) * 1000) / 1000;
            const variancePercent = standardQty > 0
                ? Math.round(((actualQty - standardQty) / standardQty) * 10000) / 100
                : 0;
            const varianceFlagged = Math.abs(variancePercent) > tolerance;
            // Costing precision: use rawMaterial.currentWeightedRatePaise directly (not rupeesToPaise(currentWeightedRate))
            // so WAC remains exact (e.g. 4312.5 paise/kg for flour). Line cost = mulQtyRate(actualQty, unitCostPaise) with half-up rounding.
            const unitCostPaise = rawMaterial.currentWeightedRatePaise !== undefined && rawMaterial.currentWeightedRatePaise > 0
                ? rawMaterial.currentWeightedRatePaise
                : (rawMaterial.standardRatePaise || (rawMaterial.standardRate * 100));
            const unitCost = (0, money_1.paiseToRupees)(unitCostPaise);
            const lineCostPaise = (0, money_1.mulQtyRate)(actualQty, unitCostPaise);
            const lineCost = (0, money_1.paiseToRupees)(lineCostPaise);
            totalMaterialCostPaise += lineCostPaise;
            plannedIssues.push({
                rawMaterial,
                standardQty,
                actualQty,
                conversionNote,
                varianceQty,
                variancePercent,
                varianceFlagged,
                unitCost,
                unitCostPaise,
                lineCostPaise,
                lineCost,
                consumptionBasis: 'PER_BATCH'
            });
        }
        // 2. Process Packaging Materials from BOM
        for (const bomPkg of bom.packagingMaterials) {
            const rawMaterial = await models_1.RawMaterial.findById(bomPkg.materialId);
            if (!rawMaterial)
                continue;
            const code = rawMaterial.code.toUpperCase();
            const basis = bomPkg.consumptionBasis || 'PER_BATCH';
            let standardQty = 0;
            let actualQty = 0;
            let conversionNote = '';
            if (basis === 'PER_GOOD_PACKET_PLUS_SCRAP') {
                standardQty = scaledExpectedOutput;
                if (issueMap.has(code)) {
                    const entry = issueMap.get(code);
                    if (entry.unit && entry.unit.toLowerCase() !== rawMaterial.unit.toLowerCase()) {
                        actualQty = (0, units_1.convert)(entry.qty, entry.unit, rawMaterial.unit);
                        conversionNote = ` (Entered as ${entry.qty} ${entry.unit})`;
                    }
                    else {
                        actualQty = entry.qty;
                    }
                }
                else {
                    actualQty = actualOutputPackets + damagedPouches;
                }
            }
            else if (basis === 'PER_N_PACKETS') {
                const packetsPerUnit = bomPkg.packetsPerUnit || product.packetsPerCarton || 20;
                standardQty = Math.ceil(scaledExpectedOutput / packetsPerUnit);
                if (issueMap.has(code)) {
                    const entry = issueMap.get(code);
                    if (entry.unit && entry.unit.toLowerCase() !== rawMaterial.unit.toLowerCase()) {
                        actualQty = (0, units_1.convert)(entry.qty, entry.unit, rawMaterial.unit);
                        conversionNote = ` (Entered as ${entry.qty} ${entry.unit})`;
                    }
                    else {
                        actualQty = entry.qty;
                    }
                }
                else if (params.cartonsUsed !== undefined && params.cartonsUsed > 0) {
                    actualQty = params.cartonsUsed;
                }
                else {
                    actualQty = Math.ceil(actualOutputPackets / packetsPerUnit);
                }
            }
            else {
                // PER_BATCH
                standardQty = Math.round(bomPkg.quantityPerBatch * batches * 1000) / 1000;
                if (issueMap.has(code)) {
                    const entry = issueMap.get(code);
                    if (entry.unit && entry.unit.toLowerCase() !== rawMaterial.unit.toLowerCase()) {
                        actualQty = (0, units_1.convert)(entry.qty, entry.unit, rawMaterial.unit);
                        conversionNote = ` (Entered as ${entry.qty} ${entry.unit})`;
                    }
                    else {
                        actualQty = entry.qty;
                    }
                }
                else {
                    actualQty = standardQty;
                }
            }
            const varianceQty = Math.round((actualQty - standardQty) * 1000) / 1000;
            const variancePercent = standardQty > 0
                ? Math.round(((actualQty - standardQty) / standardQty) * 10000) / 100
                : 0;
            const varianceFlagged = Math.abs(variancePercent) > tolerance;
            // Costing precision: use rawMaterial.currentWeightedRatePaise directly (not rupeesToPaise(currentWeightedRate))
            // so WAC remains exact (e.g. 4312.5 paise/kg for flour). Line cost = mulQtyRate(actualQty, unitCostPaise) with half-up rounding.
            const unitCostPaise = rawMaterial.currentWeightedRatePaise !== undefined && rawMaterial.currentWeightedRatePaise > 0
                ? rawMaterial.currentWeightedRatePaise
                : (rawMaterial.standardRatePaise || (rawMaterial.standardRate * 100));
            const unitCost = (0, money_1.paiseToRupees)(unitCostPaise);
            const lineCostPaise = (0, money_1.mulQtyRate)(actualQty, unitCostPaise);
            const lineCost = (0, money_1.paiseToRupees)(lineCostPaise);
            totalMaterialCostPaise += lineCostPaise;
            plannedIssues.push({
                rawMaterial,
                standardQty,
                actualQty,
                conversionNote,
                varianceQty,
                variancePercent,
                varianceFlagged,
                unitCost,
                unitCostPaise,
                lineCostPaise,
                lineCost,
                consumptionBasis: basis
            });
        }
        // Production Overhead and Labor Cost Calculations
        // Default both to 0: labour and overhead are entered afterwards through updateOverheads
        const directLaborCostPaise = params.directLaborCostPaise !== undefined
            ? params.directLaborCostPaise
            : (params.directLaborCost !== undefined ? (0, money_1.rupeesToPaise)(params.directLaborCost) : 0);
        const directLaborCost = (0, money_1.paiseToRupees)(directLaborCostPaise);
        const directOverheadCostPaise = params.directOverheadCostPaise !== undefined
            ? params.directOverheadCostPaise
            : (params.directOverheadCost !== undefined ? (0, money_1.rupeesToPaise)(params.directOverheadCost) : 0);
        const directOverheadCost = (0, money_1.paiseToRupees)(directOverheadCostPaise);
        const totalProductionCostPaise = totalMaterialCostPaise + directLaborCostPaise + directOverheadCostPaise;
        const totalMaterialCost = (0, money_1.paiseToRupees)(totalMaterialCostPaise);
        const totalProductionCost = (0, money_1.paiseToRupees)(totalProductionCostPaise);
        const costPerPacketPaise = actualOutputPackets > 0
            ? Math.round(totalProductionCostPaise / actualOutputPackets)
            : 0;
        const costPerPacket = (0, money_1.paiseToRupees)(costPerPacketPaise);
        // EXECUTE ATOMIC TRANSACTION
        const session = await mongoose_1.default.startSession();
        session.startTransaction();
        try {
            // PRE-VALIDATE WITHIN TRANSACTION SESSION:
            // Verify stock for ALL materials inside the ACID session before recording any movements
            for (const issue of plannedIssues) {
                const current = await models_1.RawMaterial.findById(issue.rawMaterial._id).session(session).lean();
                const available = current ? current.currentStock : 0;
                if (available < issue.actualQty - 0.0001) {
                    throw new Error(`INSUFFICIENT_STOCK: Material ${issue.rawMaterial.name} (${issue.rawMaterial.code}) is short. Required: ${issue.actualQty} ${issue.rawMaterial.unit}, Available: ${available} ${issue.rawMaterial.unit}. Production run rejected.`);
                }
            }
            // Monotonic Atomic Counter Sequence for Production Run
            const runSeq = await (0, models_1.getNextSequence)(tenantId, 'PRODUCTION_RUN', session);
            const runNumber = `PR-${new Date().getFullYear()}-${String(runSeq).padStart(3, '0')}`;
            const issuedMaterialsList = [];
            // Record outward stock movements for all issued materials
            for (const issue of plannedIssues) {
                issuedMaterialsList.push({
                    materialId: issue.rawMaterial._id,
                    materialCode: issue.rawMaterial.code,
                    materialName: issue.rawMaterial.name,
                    standardQty: issue.standardQty,
                    actualQtyIssued: issue.actualQty,
                    unit: issue.rawMaterial.unit,
                    unitCost: issue.unitCost,
                    unitCostPaise: issue.unitCostPaise,
                    totalCost: issue.lineCost,
                    totalCostPaise: issue.lineCostPaise,
                    varianceQty: issue.varianceQty,
                    variancePercent: issue.variancePercent,
                    varianceFlagged: issue.varianceFlagged
                });
                await stockLedger_service_1.StockLedgerService.recordMovement({
                    tenantId,
                    itemType: issue.rawMaterial.category,
                    itemId: issue.rawMaterial._id,
                    itemCode: issue.rawMaterial.code,
                    itemName: issue.rawMaterial.name,
                    movementType: 'PRODUCTION_ISSUE',
                    quantity: -issue.actualQty,
                    unit: issue.rawMaterial.unit,
                    unitCost: issue.unitCost,
                    unitCostPaise: issue.unitCostPaise,
                    totalCost: issue.lineCost,
                    totalCostPaise: issue.lineCostPaise,
                    sourceDocType: 'PRODUCTION_RUN',
                    sourceDocId: runNumber,
                    notes: `Production Run ${runNumber} issue for ${product.name}${issue.conversionNote}`,
                    createdBy: params.supervisorName || 'SUPERVISOR',
                    session
                });
            }
            // Generate FEFO Batch Number & Shelf-Life Expiry Date
            const yymmdd = new Date().toISOString().slice(2, 10).replace(/-/g, '');
            const batchCode = product.code.replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase();
            const batchNumber = `${batchCode}-${yymmdd}-${String(runSeq).padStart(3, '0')}`;
            const shelfLifeDays = product.shelfLifeDays || 90;
            const expiryDate = new Date(Date.now() + shelfLifeDays * 24 * 60 * 60 * 1000);
            // Record Finished Goods Receipt valued strictly at unit production cost (not selling price)
            await stockLedger_service_1.StockLedgerService.recordMovement({
                tenantId,
                itemType: 'FINISHED_GOOD',
                itemId: product._id,
                itemCode: product.code,
                itemName: product.name,
                movementType: 'PRODUCTION_RECEIPT',
                quantity: actualOutputPackets,
                unit: product.unit,
                unitCost: costPerPacket,
                unitCostPaise: costPerPacketPaise,
                sourceDocType: 'PRODUCTION_RUN',
                sourceDocId: runNumber,
                batchNumber,
                expiryDate,
                notes: `Production receipt ${runNumber}: Batch ${batchNumber}, exp ${expiryDate.toISOString().slice(0, 10)}. Cost ₹${costPerPacket}/pkt`,
                createdBy: params.supervisorName || 'SUPERVISOR',
                session
            });
            // Record damaged packaging as scrap if any
            if (damagedPouches > 0) {
                // Record scrap against BOM packaging line whose consumptionBasis is PER_GOOD_PACKET_PLUS_SCRAP (no name matching)
                const scrapPackagingItem = plannedIssues.find(p => p.consumptionBasis === 'PER_GOOD_PACKET_PLUS_SCRAP');
                if (scrapPackagingItem) {
                    await stockLedger_service_1.StockLedgerService.recordMovement({
                        tenantId,
                        itemType: 'PACKAGING',
                        itemId: scrapPackagingItem.rawMaterial._id,
                        itemCode: scrapPackagingItem.rawMaterial.code,
                        itemName: scrapPackagingItem.rawMaterial.name,
                        movementType: 'DAMAGED_SCRAP',
                        quantity: 0, // already deducted in actualQty
                        unit: scrapPackagingItem.rawMaterial.unit,
                        unitCost: scrapPackagingItem.unitCost,
                        unitCostPaise: scrapPackagingItem.unitCostPaise,
                        sourceDocType: 'PRODUCTION_RUN',
                        sourceDocId: runNumber,
                        notes: `Scrap recorded: ${damagedPouches} damaged units on run ${runNumber}`,
                        createdBy: params.supervisorName || 'SUPERVISOR',
                        session
                    });
                }
            }
            // Find cartons used via BOM packaging line whose consumptionBasis is PER_N_PACKETS (no name matching)
            const cartonPackagingItem = plannedIssues.find(p => p.consumptionBasis === 'PER_N_PACKETS');
            const cartonsUsedFinal = cartonPackagingItem ? cartonPackagingItem.actualQty : (params.cartonsUsed || 0);
            // Save Production Run
            const runDocs = await models_1.ProductionRun.create([{
                    tenantId,
                    runNumber,
                    productId: product._id,
                    productCode: product.code,
                    productName: product.name,
                    batchExpectedOutput: scaledExpectedOutput,
                    actualOutputPackets,
                    damagedPouches,
                    cartonsUsed: cartonsUsedFinal,
                    yieldPercent,
                    yieldVariancePercent,
                    yieldVarianceFlagged,
                    materialsIssued: issuedMaterialsList,
                    directLaborCost,
                    directLaborCostPaise,
                    directOverheadCost,
                    directOverheadCostPaise,
                    totalMaterialCost,
                    totalMaterialCostPaise,
                    totalProductionCost,
                    totalProductionCostPaise,
                    costPerPacket,
                    costPerPacketPaise,
                    supervisorName: params.supervisorName || 'Floor Supervisor',
                    notes: params.notes,
                    status: 'COMPLETED',
                    createdAt: new Date()
                }], { session });
            const run = runDocs[0];
            // Audit Log Entry
            await models_1.AuditLog.create([{
                    tenantId,
                    action: 'PRODUCTION_RUN_COMPLETED',
                    entityType: 'PRODUCTION_RUN',
                    entityId: runNumber,
                    performedBy: params.supervisorName || 'Floor Supervisor',
                    role: params.userRole || 'production',
                    details: {
                        productCode: product.code,
                        batches,
                        expectedPackets: scaledExpectedOutput,
                        actualPackets: actualOutputPackets,
                        yieldPercent,
                        costPerPacketPaise,
                        costPerPacket,
                        batchNumber,
                        expiryDate
                    },
                    timestamp: new Date()
                }], { session });
            await session.commitTransaction();
            // Trigger notifications asynchronously outside transaction
            whatsapp_service_1.WhatsAppService.onProductionVariance(run).catch((err) => console.error('[WhatsApp] Alert error:', err.message));
            realtime_service_1.RealtimeService.broadcast('PRODUCTION_RUN_COMPLETED', {
                runNumber,
                productName: product.name,
                actualOutputPackets,
                costPerPacket
            });
            return run;
        }
        catch (error) {
            await session.abortTransaction();
            throw error;
        }
        finally {
            session.endSession();
        }
    }
    /**
     * Computes automated production planning based on sales demand and BOM requirements
     */
    static async getProductionPlan(tenantId) {
        const tid = tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        const activeOrders = await models_1.SalesOrder.find({
            tenantId: tid,
            status: { $in: ['SUBMITTED', 'APPROVED', 'INVOICED'] }
        }).lean();
        const demandMap = {};
        for (const order of activeOrders) {
            for (const item of order.items) {
                demandMap[item.productCode] = (demandMap[item.productCode] || 0) + item.quantity;
            }
        }
        const products = await models_1.Product.find({ tenantId: tid, active: true }).lean();
        const suggestions = [];
        for (const prod of products) {
            const demanded = demandMap[prod.code] || 0;
            const currentStock = prod.currentStock || 0;
            const netShortage = Math.max(0, demanded - currentStock);
            const bom = await models_1.BOM.findOne({ tenantId: tid, productCode: prod.code, active: true }).lean();
            const standardBatchSize = bom?.batchExpectedOutput || 200;
            const recommendedBatches = netShortage > 0 ? Math.ceil(netShortage / standardBatchSize) : 0;
            const plannedProductionQty = recommendedBatches * standardBatchSize;
            const materialsNeeded = [];
            if (bom && recommendedBatches > 0) {
                const allMaterials = [...(bom.rawMaterials || []), ...(bom.packagingMaterials || [])];
                for (const item of allMaterials) {
                    const totalQtyNeeded = item.quantityPerBatch * recommendedBatches;
                    const rawMat = await models_1.RawMaterial.findOne({ tenantId: tid, code: item.materialCode }).lean();
                    const currentMatStock = rawMat?.currentStock || 0;
                    materialsNeeded.push({
                        materialCode: item.materialCode,
                        materialName: item.materialName,
                        unit: item.unit,
                        qtyNeeded: totalQtyNeeded,
                        currentStock: currentMatStock,
                        isShort: currentMatStock < totalQtyNeeded,
                        shortageQty: Math.max(0, totalQtyNeeded - currentMatStock)
                    });
                }
            }
            suggestions.push({
                productCode: prod.code,
                productName: prod.name,
                currentStock,
                demandedQty: demanded,
                netShortage,
                standardBatchSize,
                recommendedBatches,
                plannedProductionQty,
                materialsNeeded
            });
        }
        return {
            activeOrderCount: activeOrders.length,
            suggestions
        };
    }
    /**
     * Update overhead costs (labor, power/gas) to an existing production run
     */
    static async updateOverheads(runId, laborCost, overheadCost, updatedBy = 'Factory Admin', userRole = 'admin') {
        const run = await models_1.ProductionRun.findById(runId);
        if (!run)
            throw new Error(`Production run with ID ${runId} not found`);
        const laborCostPaise = (0, money_1.rupeesToPaise)(laborCost);
        const overheadCostPaise = (0, money_1.rupeesToPaise)(overheadCost);
        const materialCostPaise = run.totalMaterialCostPaise || (0, money_1.rupeesToPaise)(run.totalMaterialCost);
        const totalProductionCostPaise = materialCostPaise + laborCostPaise + overheadCostPaise;
        run.directLaborCost = laborCost;
        run.directLaborCostPaise = laborCostPaise;
        run.directOverheadCost = overheadCost;
        run.directOverheadCostPaise = overheadCostPaise;
        run.totalProductionCostPaise = totalProductionCostPaise;
        run.totalProductionCost = (0, money_1.paiseToRupees)(totalProductionCostPaise);
        const costPerPacketPaise = run.actualOutputPackets > 0
            ? Math.round(totalProductionCostPaise / run.actualOutputPackets)
            : 0;
        run.costPerPacketPaise = costPerPacketPaise;
        run.costPerPacket = (0, money_1.paiseToRupees)(costPerPacketPaise);
        await run.save();
        await models_1.AuditLog.create({
            tenantId: run.tenantId,
            action: 'PRODUCTION_OVERHEADS_UPDATED',
            entityType: 'PRODUCTION_RUN',
            entityId: run.runNumber,
            performedBy: updatedBy,
            role: userRole,
            details: {
                runNumber: run.runNumber,
                laborCost,
                overheadCost,
                totalProductionCostPaise,
                costPerPacketPaise
            },
            timestamp: new Date()
        });
        return run;
    }
}
exports.ProductionService = ProductionService;
