"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StockLedgerService = void 0;
const mongoose_1 = require("mongoose");
const models_1 = require("../models");
const money_1 = require("../utils/money");
class StockLedgerService {
    /**
     * Appends an immutable stock movement to the ledger and updates cached stock atomically.
     * Concurrency-safe: utilizes findOneAndUpdate with condition `currentStock: { $gte: -qty }`
     * inside the mongoose transaction session.
     */
    static async recordMovement(params) {
        const objectId = typeof params.itemId === 'string' ? new mongoose_1.Types.ObjectId(params.itemId) : params.itemId;
        const tenantId = params.tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        const session = params.session || undefined;
        let runningBalance;
        if (params.movementType === 'OPENING_BALANCE') {
            // Opening balance sets initial baseline stock without double-counting pre-set document fields
            let updatedDoc;
            if (params.itemType === 'FINISHED_GOOD') {
                updatedDoc = await models_1.Product.findOneAndUpdate({ _id: objectId, tenantId }, { currentStock: params.quantity }, { new: true, session });
            }
            else {
                updatedDoc = await models_1.RawMaterial.findOneAndUpdate({ _id: objectId, tenantId }, { currentStock: params.quantity }, { new: true, session });
            }
            runningBalance = updatedDoc ? updatedDoc.currentStock : params.quantity;
        }
        else if (params.quantity < 0) {
            // Outward movement: atomic decrement with stock-floor guard ($gte: Math.abs(qty))
            const requiredQty = Math.abs(params.quantity);
            let updatedDoc;
            if (params.itemType === 'FINISHED_GOOD') {
                updatedDoc = await models_1.Product.findOneAndUpdate({ _id: objectId, tenantId, currentStock: { $gte: requiredQty - 0.0001 } }, { $inc: { currentStock: params.quantity } }, { new: true, session });
            }
            else {
                updatedDoc = await models_1.RawMaterial.findOneAndUpdate({ _id: objectId, tenantId, currentStock: { $gte: requiredQty - 0.0001 } }, { $inc: { currentStock: params.quantity } }, { new: true, session });
            }
            if (!updatedDoc) {
                // Query current balance to return descriptive, defensive error message
                let currentStock = 0;
                if (params.itemType === 'FINISHED_GOOD') {
                    const doc = await models_1.Product.findById(objectId).lean();
                    currentStock = doc ? doc.currentStock : 0;
                }
                else {
                    const doc = await models_1.RawMaterial.findById(objectId).lean();
                    currentStock = doc ? doc.currentStock : 0;
                }
                throw new Error(`INSUFFICIENT_STOCK: Cannot issue ${requiredQty} ${params.unit} of ${params.itemCode}. Current stock is ${currentStock} ${params.unit}. Negative inventory is prohibited.`);
            }
            runningBalance = updatedDoc.currentStock;
        }
        else {
            // Inward movement: atomic increment
            let updatedDoc;
            if (params.itemType === 'FINISHED_GOOD') {
                updatedDoc = await models_1.Product.findOneAndUpdate({ _id: objectId, tenantId }, { $inc: { currentStock: params.quantity } }, { new: true, session });
            }
            else {
                updatedDoc = await models_1.RawMaterial.findOneAndUpdate({ _id: objectId, tenantId }, { $inc: { currentStock: params.quantity } }, { new: true, session });
            }
            runningBalance = updatedDoc ? updatedDoc.currentStock : params.quantity;
        }
        // Cost calculations with paise precision
        const unitCostPaise = params.unitCostPaise !== undefined
            ? params.unitCostPaise
            : (params.unitCost ? Math.round(params.unitCost * 100) : 0);
        const unitCost = params.unitCost !== undefined
            ? params.unitCost
            : (unitCostPaise / 100);
        const totalCostPaise = params.totalCostPaise !== undefined
            ? params.totalCostPaise
            : (0, money_1.mulQtyRate)(Math.abs(params.quantity), unitCostPaise);
        const totalCost = params.totalCost !== undefined
            ? params.totalCost
            : (totalCostPaise / 100);
        const roundedRunningBalance = Math.round(runningBalance * 1000) / 1000;
        const movement = new models_1.StockMovement({
            tenantId,
            itemType: params.itemType,
            itemId: objectId,
            itemCode: params.itemCode,
            itemName: params.itemName,
            movementType: params.movementType,
            quantity: params.quantity,
            unit: params.unit,
            unitCost,
            unitCostPaise,
            totalCost,
            totalCostPaise,
            sourceDocType: params.sourceDocType,
            sourceDocId: params.sourceDocId,
            batchNumber: params.batchNumber,
            expiryDate: params.expiryDate,
            runningBalance: roundedRunningBalance,
            notes: params.notes,
            createdBy: params.createdBy || 'SYSTEM',
            createdAt: new Date()
        });
        await movement.save({ session });
        return movement;
    }
    /**
     * Recomputes exact balance by aggregating all historical movements
     */
    static async calculateBalanceFromLedger(itemId, tenantId = process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT') {
        const objectId = typeof itemId === 'string' ? new mongoose_1.Types.ObjectId(itemId) : itemId;
        const result = await models_1.StockMovement.aggregate([
            { $match: { tenantId, itemId: objectId } },
            { $group: { _id: '$itemId', totalBalance: { $sum: '$quantity' } } }
        ]);
        return result.length > 0 ? Math.round(result[0].totalBalance * 1000) / 1000 : 0;
    }
    /**
     * Reconciles cached currentStock on Product and RawMaterial against the immutable ledger sum.
     * Section 4.4 & 4.6 Audit Requirement.
     */
    static async reconcileInventory(tenantId = process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT') {
        const items = [];
        const rawMaterials = await models_1.RawMaterial.find({ tenantId }).lean();
        for (const mat of rawMaterials) {
            const ledgerTotal = await this.calculateBalanceFromLedger(mat._id, tenantId);
            const cachedStock = mat.currentStock || 0;
            const discrepancy = Math.round((cachedStock - ledgerTotal) * 1000) / 1000;
            items.push({
                itemId: mat._id.toString(),
                itemCode: mat.code,
                itemName: mat.name,
                itemType: mat.category,
                cachedStock,
                ledgerStock: ledgerTotal,
                discrepancy,
                isBalanced: Math.abs(discrepancy) < 0.001
            });
        }
        const products = await models_1.Product.find({ tenantId }).lean();
        for (const prod of products) {
            const ledgerTotal = await this.calculateBalanceFromLedger(prod._id, tenantId);
            const cachedStock = prod.currentStock || 0;
            const discrepancy = Math.round((cachedStock - ledgerTotal) * 1000) / 1000;
            items.push({
                itemId: prod._id.toString(),
                itemCode: prod.code,
                itemName: prod.name,
                itemType: 'FINISHED_GOOD',
                cachedStock,
                ledgerStock: ledgerTotal,
                discrepancy,
                isBalanced: Math.abs(discrepancy) < 0.001
            });
        }
        const hasMismatches = items.some(i => !i.isBalanced);
        return {
            tenantId,
            timestamp: new Date().toISOString(),
            isFullyReconciled: !hasMismatches,
            totalItemsChecked: items.length,
            items
        };
    }
    /**
     * Returns a complete stock summary report matching Section 4.4 / Section 4.6
     */
    static async getStockSummary(tenantId) {
        const filter = tenantId ? { tenantId } : {};
        const rawAndPackaging = await models_1.RawMaterial.find(filter).sort({ category: 1, name: 1 }).lean();
        const finishedGoods = await models_1.Product.find(filter).sort({ name: 1 }).lean();
        const summary = [];
        // Calculate movements for raw & packaging
        for (const mat of rawAndPackaging) {
            const movements = await models_1.StockMovement.find({
                itemId: mat._id,
                ...(tenantId ? { tenantId } : {})
            }).lean();
            let receipts = 0;
            let issues = 0;
            for (const m of movements) {
                if (m.movementType === 'OPENING_BALANCE')
                    continue;
                if (m.quantity > 0)
                    receipts += m.quantity;
                else
                    issues += Math.abs(m.quantity);
            }
            const ledgerBalance = Math.round((mat.openingStock + receipts - issues) * 1000) / 1000;
            const rate = mat.currentWeightedRate || mat.standardRate;
            summary.push({
                id: mat._id.toString(),
                code: mat.code,
                name: mat.name,
                category: mat.category,
                unit: mat.unit,
                openingStock: mat.openingStock,
                receipts: Math.round(receipts * 1000) / 1000,
                issuesOrSales: Math.round(issues * 1000) / 1000,
                closingStock: mat.currentStock,
                ledgerBalance,
                rate,
                stockValue: Math.round(mat.currentStock * rate * 100) / 100
            });
        }
        // Calculate movements for finished goods
        for (const prod of finishedGoods) {
            const movements = await models_1.StockMovement.find({
                itemId: prod._id,
                ...(tenantId ? { tenantId } : {})
            }).lean();
            let receipts = 0;
            let sales = 0;
            for (const m of movements) {
                if (m.movementType === 'OPENING_BALANCE')
                    continue;
                if (m.quantity > 0)
                    receipts += m.quantity;
                else
                    sales += Math.abs(m.quantity);
            }
            const ledgerBalance = Math.round((prod.openingStock + receipts - sales) * 1000) / 1000;
            summary.push({
                id: prod._id.toString(),
                code: prod.code,
                name: `${prod.name} (${prod.packSize})`,
                category: 'FINISHED_GOOD',
                unit: prod.unit,
                openingStock: prod.openingStock,
                receipts: Math.round(receipts * 1000) / 1000,
                issuesOrSales: Math.round(sales * 1000) / 1000,
                closingStock: prod.currentStock,
                ledgerBalance,
                rate: prod.sellingPrice,
                stockValue: Math.round(prod.currentStock * prod.sellingPrice * 100) / 100
            });
        }
        return summary;
    }
    /**
     * Retrieves full ledger movements with optional filters
     */
    static async getLedgerMovements(filters) {
        const query = {};
        if (filters.tenantId)
            query.tenantId = filters.tenantId;
        if (filters.itemId)
            query.itemId = new mongoose_1.Types.ObjectId(filters.itemId);
        if (filters.itemType)
            query.itemType = filters.itemType;
        if (filters.sourceDocType)
            query.sourceDocType = filters.sourceDocType;
        if (filters.startDate || filters.endDate) {
            query.createdAt = {};
            if (filters.startDate)
                query.createdAt.$gte = filters.startDate;
            if (filters.endDate)
                query.createdAt.$lte = filters.endDate;
        }
        return models_1.StockMovement.find(query).sort({ createdAt: -1, _id: -1 }).lean();
    }
}
exports.StockLedgerService = StockLedgerService;
