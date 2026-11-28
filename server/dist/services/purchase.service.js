"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PurchaseService = void 0;
const models_1 = require("../models");
const stockLedger_service_1 = require("./stockLedger.service");
const money_1 = require("../utils/money");
const units_1 = require("../utils/units");
class PurchaseService {
    /**
     * Records a raw/packaging material purchase:
     * 1. Updates stock via StockMovement (PURCHASE_RECEIPT)
     * 2. Recalculates Weighted Average Cost (WAC)
     * 3. Creates Purchase document and audit log
     */
    static async recordPurchase(params) {
        const tenantId = params.tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        const seq = await (0, models_1.getNextSequence)(tenantId, 'PURCHASE');
        const purchaseNumber = `PO-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
        const purchaseItems = [];
        let grandTotalPaise = 0;
        for (const item of params.items) {
            const material = await models_1.RawMaterial.findOne({
                tenantId,
                code: item.materialCode.toUpperCase()
            }) || await models_1.RawMaterial.findOne({ code: item.materialCode.toUpperCase() });
            if (!material) {
                throw new Error(`Material with code ${item.materialCode} not found`);
            }
            const enteredUnit = item.unit || material.unit;
            const baseQuantity = enteredUnit.toLowerCase() !== material.unit.toLowerCase()
                ? (0, units_1.convert)(item.quantity, enteredUnit, material.unit)
                : item.quantity;
            const conversionNote = enteredUnit.toLowerCase() !== material.unit.toLowerCase()
                ? ` (Entered as ${item.quantity} ${enteredUnit})`
                : '';
            const ratePaise = (0, money_1.rupeesToPaise)(item.rate);
            const lineTotalPaise = (0, money_1.mulQtyRate)(baseQuantity, ratePaise);
            const lineTotal = (0, money_1.paiseToRupees)(lineTotalPaise);
            grandTotalPaise += lineTotalPaise;
            purchaseItems.push({
                materialId: material._id,
                materialCode: material.code,
                materialName: material.name,
                quantity: baseQuantity,
                unit: material.unit,
                rate: item.rate,
                ratePaise,
                total: lineTotal,
                totalPaise: lineTotalPaise
            });
            // Update Weighted Average Cost using exact integer paise precision
            const oldStock = material.currentStock > 0 ? material.currentStock : 0;
            const oldRatePaise = material.currentWeightedRatePaise || (0, money_1.rupeesToPaise)(material.currentWeightedRate || material.standardRate);
            const oldValuePaise = material.totalValuePaise || Math.round(oldStock * oldRatePaise);
            const wac = (0, money_1.computeWAC)(oldStock, oldValuePaise, baseQuantity, ratePaise);
            material.totalValuePaise = wac.totalValuePaise;
            material.standardRatePaise = ratePaise;
            await material.save();
            // Record in Stock Movement Ledger
            await stockLedger_service_1.StockLedgerService.recordMovement({
                tenantId,
                itemType: material.category,
                itemId: material._id,
                itemCode: material.code,
                itemName: material.name,
                movementType: 'PURCHASE_RECEIPT',
                quantity: baseQuantity,
                unit: material.unit,
                unitCost: item.rate,
                sourceDocType: 'PURCHASE',
                sourceDocId: purchaseNumber,
                notes: `Purchase from ${params.supplierName} (${purchaseNumber})${conversionNote}`,
                createdBy: params.createdBy || 'Purchase Manager'
            });
        }
        const grandTotal = (0, money_1.paiseToRupees)(grandTotalPaise);
        const purchase = new models_1.Purchase({
            tenantId,
            purchaseNumber,
            supplierName: params.supplierName,
            items: purchaseItems,
            totalAmount: grandTotal,
            totalAmountPaise: grandTotalPaise,
            notes: params.notes,
            date: params.date || new Date(),
            status: 'RECEIVED'
        });
        await purchase.save();
        await models_1.AuditLog.create({
            tenantId,
            action: 'PURCHASE_RECORDED',
            entityType: 'Purchase',
            entityId: purchase._id.toString(),
            performedBy: params.createdBy || 'Purchase Manager',
            role: params.userRole || 'purchase',
            details: {
                purchaseNumber,
                supplierName: params.supplierName,
                totalAmount: grandTotal,
                totalAmountPaise: grandTotalPaise,
                itemsCount: purchaseItems.length
            }
        });
        return purchase;
    }
}
exports.PurchaseService = PurchaseService;
