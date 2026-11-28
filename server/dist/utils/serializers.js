"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Serializers = void 0;
const money_1 = require("./money");
class Serializers {
    static serializeProduct(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const sellingPricePaise = obj.sellingPricePaise ?? Math.round((obj.sellingPrice || 0) * 100);
        return {
            ...obj,
            sellingPricePaise,
            sellingPrice: (0, money_1.paiseToRupees)(sellingPricePaise),
            sellingPriceFormatted: (0, money_1.formatINR)(sellingPricePaise)
        };
    }
    static serializeRawMaterial(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const standardRatePaise = obj.standardRatePaise ?? Math.round((obj.standardRate || 0) * 100);
        const currentWeightedRatePaise = obj.currentWeightedRatePaise ?? Math.round((obj.currentWeightedRate || 0) * 100);
        const totalValuePaise = obj.totalValuePaise ?? Math.round((obj.currentStock || 0) * currentWeightedRatePaise);
        return {
            ...obj,
            standardRatePaise,
            standardRate: (0, money_1.paiseToRupees)(standardRatePaise),
            currentWeightedRatePaise,
            currentWeightedRate: (0, money_1.paiseToRupees)(currentWeightedRatePaise),
            totalValuePaise,
            totalValue: (0, money_1.paiseToRupees)(totalValuePaise)
        };
    }
    static serializeSalesOrder(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const totalAmountPaise = obj.totalAmountPaise ?? Math.round((obj.totalAmount || 0) * 100);
        const items = (obj.items || []).map((i) => {
            const unitPricePaise = i.unitPricePaise ?? Math.round((i.unitPrice || 0) * 100);
            const lineTotalPaise = i.lineTotalPaise ?? Math.round((i.lineTotal || 0) * 100);
            return {
                ...i,
                unitPricePaise,
                unitPrice: (0, money_1.paiseToRupees)(unitPricePaise),
                lineTotalPaise,
                lineTotal: (0, money_1.paiseToRupees)(lineTotalPaise)
            };
        });
        return {
            ...obj,
            items,
            totalAmountPaise,
            totalAmount: (0, money_1.paiseToRupees)(totalAmountPaise)
        };
    }
    static serializeInvoice(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const taxableValuePaise = obj.taxableValuePaise ?? Math.round((obj.taxableValue || 0) * 100);
        const cgstTotalPaise = obj.cgstTotalPaise ?? Math.round((obj.cgstTotal || 0) * 100);
        const sgstTotalPaise = obj.sgstTotalPaise ?? Math.round((obj.sgstTotal || 0) * 100);
        const igstTotalPaise = obj.igstTotalPaise ?? Math.round((obj.igstTotal || 0) * 100);
        const grandTotalPaise = obj.grandTotalPaise ?? Math.round((obj.grandTotal || 0) * 100);
        const paidAmountPaise = obj.paidAmountPaise ?? Math.round((obj.paidAmount || 0) * 100);
        const balanceDuePaise = obj.balanceDuePaise ?? Math.round((obj.balanceDue || 0) * 100);
        const items = (obj.items || []).map((i) => {
            const unitPricePaise = i.unitPricePaise ?? Math.round((i.unitPrice || 0) * 100);
            const taxableAmountPaise = i.taxableAmountPaise ?? Math.round((i.taxableAmount || 0) * 100);
            const cgstAmountPaise = i.cgstAmountPaise ?? Math.round((i.cgstAmount || 0) * 100);
            const sgstAmountPaise = i.sgstAmountPaise ?? Math.round((i.sgstAmount || 0) * 100);
            const igstAmountPaise = i.igstAmountPaise ?? Math.round((i.igstAmount || 0) * 100);
            const totalAmountPaise = i.totalAmountPaise ?? Math.round((i.totalAmount || 0) * 100);
            return {
                ...i,
                unitPricePaise,
                unitPrice: (0, money_1.paiseToRupees)(unitPricePaise),
                taxableAmountPaise,
                taxableAmount: (0, money_1.paiseToRupees)(taxableAmountPaise),
                cgstAmountPaise,
                cgstAmount: (0, money_1.paiseToRupees)(cgstAmountPaise),
                sgstAmountPaise,
                sgstAmount: (0, money_1.paiseToRupees)(sgstAmountPaise),
                igstAmountPaise,
                igstAmount: (0, money_1.paiseToRupees)(igstAmountPaise),
                totalAmountPaise,
                totalAmount: (0, money_1.paiseToRupees)(totalAmountPaise)
            };
        });
        return {
            ...obj,
            items,
            taxableValuePaise,
            taxableValue: (0, money_1.paiseToRupees)(taxableValuePaise),
            cgstTotalPaise,
            cgstTotal: (0, money_1.paiseToRupees)(cgstTotalPaise),
            sgstTotalPaise,
            sgstTotal: (0, money_1.paiseToRupees)(sgstTotalPaise),
            igstTotalPaise,
            igstTotal: (0, money_1.paiseToRupees)(igstTotalPaise),
            grandTotalPaise,
            grandTotal: (0, money_1.paiseToRupees)(grandTotalPaise),
            paidAmountPaise,
            paidAmount: (0, money_1.paiseToRupees)(paidAmountPaise),
            balanceDuePaise,
            balanceDue: (0, money_1.paiseToRupees)(balanceDuePaise)
        };
    }
    static serializePayment(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const amountPaise = obj.amountPaise ?? Math.round((obj.amount || 0) * 100);
        return {
            ...obj,
            amountPaise,
            amount: (0, money_1.paiseToRupees)(amountPaise)
        };
    }
    static serializeCustomer(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const outstandingBalancePaise = obj.outstandingBalancePaise ?? Math.round((obj.outstandingBalance || 0) * 100);
        const creditLimitPaise = obj.creditLimitPaise ?? Math.round((obj.creditLimit || 0) * 100);
        return {
            ...obj,
            outstandingBalancePaise,
            outstandingBalance: (0, money_1.paiseToRupees)(outstandingBalancePaise),
            creditLimitPaise,
            creditLimit: (0, money_1.paiseToRupees)(creditLimitPaise)
        };
    }
    static serializeProductionRun(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const directLaborCostPaise = obj.directLaborCostPaise ?? Math.round((obj.directLaborCost || 0) * 100);
        const directOverheadCostPaise = obj.directOverheadCostPaise ?? Math.round((obj.directOverheadCost || 0) * 100);
        const totalMaterialCostPaise = obj.totalMaterialCostPaise ?? Math.round((obj.totalMaterialCost || 0) * 100);
        const totalProductionCostPaise = obj.totalProductionCostPaise ?? Math.round((obj.totalProductionCost || 0) * 100);
        const costPerPacketPaise = obj.costPerPacketPaise ?? Math.round((obj.costPerPacket || 0) * 100);
        const materialsIssued = (obj.materialsIssued || []).map((m) => {
            const unitCostPaise = m.unitCostPaise ?? Math.round((m.unitCost || 0) * 100);
            const totalCostPaise = m.totalCostPaise ?? Math.round((m.totalCost || 0) * 100);
            return {
                ...m,
                unitCostPaise,
                unitCost: (0, money_1.paiseToRupees)(unitCostPaise),
                totalCostPaise,
                totalCost: (0, money_1.paiseToRupees)(totalCostPaise)
            };
        });
        return {
            ...obj,
            materialsIssued,
            directLaborCostPaise,
            directLaborCost: (0, money_1.paiseToRupees)(directLaborCostPaise),
            directOverheadCostPaise,
            directOverheadCost: (0, money_1.paiseToRupees)(directOverheadCostPaise),
            totalMaterialCostPaise,
            totalMaterialCost: (0, money_1.paiseToRupees)(totalMaterialCostPaise),
            totalProductionCostPaise,
            totalProductionCost: (0, money_1.paiseToRupees)(totalProductionCostPaise),
            costPerPacketPaise,
            costPerPacket: (0, money_1.paiseToRupees)(costPerPacketPaise)
        };
    }
    static serializeStockMovement(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const unitCostPaise = obj.unitCostPaise ?? Math.round((obj.unitCost || 0) * 100);
        const totalCostPaise = obj.totalCostPaise ?? Math.round((obj.totalCost || 0) * 100);
        return {
            ...obj,
            unitCostPaise,
            unitCost: (0, money_1.paiseToRupees)(unitCostPaise),
            totalCostPaise,
            totalCost: (0, money_1.paiseToRupees)(totalCostPaise)
        };
    }
    static serializePurchase(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const totalAmountPaise = obj.totalAmountPaise ?? Math.round((obj.totalAmount || 0) * 100);
        const items = (obj.items || []).map((i) => {
            const ratePaise = i.ratePaise ?? Math.round((i.rate || 0) * 100);
            const totalPaise = i.totalPaise ?? Math.round((i.total || 0) * 100);
            return {
                ...i,
                ratePaise,
                rate: (0, money_1.paiseToRupees)(ratePaise),
                totalPaise,
                total: (0, money_1.paiseToRupees)(totalPaise)
            };
        });
        return {
            ...obj,
            items,
            totalAmountPaise,
            totalAmount: (0, money_1.paiseToRupees)(totalAmountPaise)
        };
    }
    static serializeCreditNote(doc) {
        if (!doc)
            return null;
        const obj = doc.toObject ? doc.toObject({ virtuals: true }) : { ...doc };
        const taxableValuePaise = obj.taxableValuePaise ?? Math.round((obj.taxableValue || 0) * 100);
        const cgstTotalPaise = obj.cgstTotalPaise ?? Math.round((obj.cgstTotal || 0) * 100);
        const sgstTotalPaise = obj.sgstTotalPaise ?? Math.round((obj.sgstTotal || 0) * 100);
        const igstTotalPaise = obj.igstTotalPaise ?? Math.round((obj.igstTotal || 0) * 100);
        const grandTotalPaise = obj.grandTotalPaise ?? Math.round((obj.grandTotal || 0) * 100);
        return {
            ...obj,
            taxableValuePaise,
            taxableValue: (0, money_1.paiseToRupees)(taxableValuePaise),
            cgstTotalPaise,
            cgstTotal: (0, money_1.paiseToRupees)(cgstTotalPaise),
            sgstTotalPaise,
            sgstTotal: (0, money_1.paiseToRupees)(sgstTotalPaise),
            igstTotalPaise,
            igstTotal: (0, money_1.paiseToRupees)(igstTotalPaise),
            grandTotalPaise,
            grandTotal: (0, money_1.paiseToRupees)(grandTotalPaise)
        };
    }
}
exports.Serializers = Serializers;
