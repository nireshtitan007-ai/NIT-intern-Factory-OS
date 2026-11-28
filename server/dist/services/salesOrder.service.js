"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SalesOrderService = void 0;
const mongoose_1 = require("mongoose");
const models_1 = require("../models");
const stockLedger_service_1 = require("./stockLedger.service");
const whatsapp_service_1 = require("./whatsapp.service");
const realtime_service_1 = require("./realtime.service");
const money_1 = require("../utils/money");
const units_1 = require("../utils/units");
const financialYear_1 = require("../utils/financialYear");
class SalesOrderService {
    /**
     * Creates a new sales order with automated stock availability check.
     * Preserves customer's requested quantity even during shortage.
     */
    static async createOrder(params) {
        const customer = await models_1.Customer.findById(params.customerId);
        if (!customer)
            throw new Error(`Customer with ID ${params.customerId} not found`);
        const tenantId = params.tenantId || customer.tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        // Idempotent deduplication for offline sync
        if (params.offlineSyncId) {
            const existing = await models_1.SalesOrder.findOne({ tenantId, offlineSyncId: params.offlineSyncId });
            if (existing)
                return existing;
        }
        const seq = await (0, models_1.getNextSequence)(tenantId, 'ORDER');
        const orderNumber = `SO-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
        const orderItems = [];
        let totalAmountPaise = 0;
        let minAvailableStock = Infinity;
        let totalShortage = 0;
        let isSufficient = true;
        for (const item of params.items) {
            const product = await models_1.Product.findOne({
                tenantId,
                code: item.productCode.toUpperCase()
            }) || await models_1.Product.findOne({ code: item.productCode.toUpperCase() });
            if (!product)
                throw new Error(`Product with code ${item.productCode} not found`);
            let quantityInPackets = item.quantity;
            const packetsPerCarton = product.packetsPerCarton || 20;
            if (item.unit && (item.unit.toLowerCase().startsWith('carton') || item.unit.toLowerCase().startsWith('box'))) {
                quantityInPackets = (0, units_1.convert)(item.quantity, 'carton', 'packet', { packetsPerCarton });
            }
            let unitPrice = item.unitPrice;
            if (unitPrice === undefined) {
                // Priority 1: Customer-specific agreed price list
                const customPrice = customer.priceList?.find(p => p.productCode === product.code);
                if (customPrice && customPrice.unitPrice !== undefined) {
                    unitPrice = customPrice.unitPrice;
                }
                else {
                    // Priority 2: Standard Master catalogue selling price
                    unitPrice = product.sellingPrice;
                }
            }
            const unitPricePaise = (0, money_1.rupeesToPaise)(unitPrice);
            const lineTotalPaise = quantityInPackets * unitPricePaise;
            const lineTotal = (0, money_1.paiseToRupees)(lineTotalPaise);
            totalAmountPaise += lineTotalPaise;
            const availableStock = product.currentStock;
            if (availableStock < minAvailableStock)
                minAvailableStock = availableStock;
            if (availableStock < quantityInPackets) {
                isSufficient = false;
                totalShortage += (quantityInPackets - availableStock);
            }
            orderItems.push({
                productId: product._id,
                productCode: product.code,
                productName: product.name,
                quantity: quantityInPackets,
                unitPrice,
                unitPricePaise,
                lineTotal,
                lineTotalPaise
            });
        }
        const totalAmount = (0, money_1.paiseToRupees)(totalAmountPaise);
        const order = new models_1.SalesOrder({
            tenantId,
            orderNumber,
            salesmanId: params.salesmanId ? new mongoose_1.Types.ObjectId(params.salesmanId) : undefined,
            salesmanName: params.salesmanName || 'Field Salesman',
            customerId: customer._id,
            customerCode: customer.code,
            customerName: customer.name,
            customerState: customer.state,
            customerStateCode: customer.stateCode,
            items: orderItems,
            totalAmount,
            totalAmountPaise,
            status: 'SUBMITTED',
            offlineSyncId: params.offlineSyncId,
            stockCheck: {
                availableStock: minAvailableStock === Infinity ? 0 : minAvailableStock,
                isSufficient,
                shortageQuantity: totalShortage
            },
            checkIn: params.checkIn ? {
                lat: params.checkIn.lat,
                lng: params.checkIn.lng,
                accuracyMeters: params.checkIn.accuracyMeters,
                capturedAt: params.checkIn.capturedAt ? new Date(params.checkIn.capturedAt) : new Date()
            } : undefined,
            notes: params.notes,
            createdAt: new Date()
        });
        await order.save();
        await models_1.AuditLog.create({
            tenantId,
            action: 'SALES_ORDER_CREATED',
            entityType: 'SalesOrder',
            entityId: order._id.toString(),
            performedBy: params.salesmanName || 'Field Salesman',
            role: params.userRole || 'salesman',
            details: {
                orderNumber,
                customerName: customer.name,
                totalAmount,
                totalAmountPaise,
                isSufficient,
                shortageQuantity: totalShortage,
                checkIn: params.checkIn
            }
        });
        realtime_service_1.RealtimeService.broadcast('ORDER_CREATED', order);
        return order;
    }
    /**
     * Modifies quantities and unit prices on a SUBMITTED order (Admin / Owner only)
     * Records old and new values in the append-only AuditLog.
     */
    static async editOrder(orderId, updatedItems, editorName = 'Admin', editorRole = 'admin') {
        const order = await models_1.SalesOrder.findById(orderId);
        if (!order)
            throw new Error(`Sales order ${orderId} not found`);
        if (order.status !== 'SUBMITTED') {
            throw new Error(`ORDER_NOT_EDITABLE: Order ${order.orderNumber} is in status ${order.status}. Only SUBMITTED orders can be edited.`);
        }
        const oldItems = order.items.map(i => ({
            productCode: i.productCode,
            productName: i.productName,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            unitPricePaise: i.unitPricePaise,
            lineTotal: i.lineTotal,
            lineTotalPaise: i.lineTotalPaise
        }));
        const oldTotalAmountPaise = order.totalAmountPaise || (0, money_1.rupeesToPaise)(order.totalAmount);
        let newTotalAmountPaise = 0;
        const newItems = [];
        let isSufficient = true;
        let totalShortage = 0;
        let totalAvailable = 0;
        for (const update of updatedItems) {
            const product = update.productId
                ? await models_1.Product.findById(update.productId)
                : await models_1.Product.findOne({ code: update.productCode, tenantId: order.tenantId });
            if (!product)
                throw new Error(`Product ${update.productId || update.productCode} not found`);
            const pricePaise = update.unitPrice !== undefined ? (0, money_1.rupeesToPaise)(update.unitPrice) : (product.sellingPricePaise || (0, money_1.rupeesToPaise)(product.sellingPrice));
            const lineTotalPaise = update.quantity * pricePaise;
            newTotalAmountPaise += lineTotalPaise;
            const avail = product.currentStock;
            totalAvailable += avail;
            if (avail < update.quantity) {
                isSufficient = false;
                totalShortage += (update.quantity - avail);
            }
            newItems.push({
                productId: product._id,
                productCode: product.code,
                productName: product.name,
                quantity: update.quantity,
                unitPrice: (0, money_1.paiseToRupees)(pricePaise),
                unitPricePaise: pricePaise,
                lineTotal: (0, money_1.paiseToRupees)(lineTotalPaise),
                lineTotalPaise
            });
        }
        order.items = newItems;
        order.totalAmountPaise = newTotalAmountPaise;
        order.totalAmount = (0, money_1.paiseToRupees)(newTotalAmountPaise);
        order.stockCheck = {
            availableStock: totalAvailable,
            isSufficient,
            shortageQuantity: totalShortage
        };
        await order.save();
        await models_1.AuditLog.create({
            tenantId: order.tenantId,
            action: 'SALES_ORDER_EDITED',
            entityType: 'SalesOrder',
            entityId: order.orderNumber,
            performedBy: editorName,
            role: editorRole,
            details: {
                orderId: order._id.toString(),
                oldItems,
                newItems,
                oldTotalAmountPaise,
                newTotalAmountPaise
            }
        });
        return order;
    }
    /**
     * Rejects a sales order with an audit reason.
     */
    static async rejectOrder(orderId, reason = 'Administrative decision', rejectedBy = 'Admin', rejecterRole = 'admin') {
        const order = await models_1.SalesOrder.findById(orderId);
        if (!order)
            throw new Error(`Sales order ${orderId} not found`);
        if (order.status !== 'SUBMITTED') {
            throw new Error(`Order ${order.orderNumber} is already ${order.status}`);
        }
        order.status = 'REJECTED';
        order.notes = (order.notes ? order.notes + ' | ' : '') + `Rejected: ${reason}`;
        await order.save();
        await models_1.AuditLog.create({
            tenantId: order.tenantId,
            action: 'SALES_ORDER_REJECTED',
            entityType: 'SalesOrder',
            entityId: order._id.toString(),
            performedBy: rejectedBy,
            role: rejecterRole,
            details: {
                orderNumber: order.orderNumber,
                customerName: order.customerName,
                reason
            }
        });
        realtime_service_1.RealtimeService.broadcast('ORDER_REJECTED', { orderId, reason });
        return order;
    }
    /**
     * Approves a sales order and generates a GST-compliant tax invoice using integer paise math.
     */
    static async approveOrder(orderId, approverName = 'Admin', approverRole = 'admin') {
        const order = await models_1.SalesOrder.findById(orderId);
        if (!order)
            throw new Error(`Sales order ${orderId} not found`);
        if (order.status !== 'SUBMITTED') {
            throw new Error(`Order ${order.orderNumber} is already ${order.status}`);
        }
        const customer = await models_1.Customer.findById(order.customerId);
        if (!customer)
            throw new Error('Customer not found');
        const tenantId = order.tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        const settings = await models_1.Settings.getSettings(tenantId);
        const factoryState = settings.stateName || process.env.FACTORY_STATE || 'Tamil Nadu';
        const factoryStateCode = settings.stateCode || process.env.FACTORY_STATE_CODE || '33';
        // State check supports both state code (e.g. '33' vs '29') and state name comparison
        const isInterState = customer.stateCode
            ? (customer.stateCode !== factoryStateCode)
            : (customer.state.trim().toLowerCase() !== factoryState.toLowerCase());
        const invoiceDate = new Date();
        const financialYear = (0, financialYear_1.getFinancialYear)(invoiceDate);
        const invoiceSeq = await (0, models_1.getNextSequence)(tenantId, `INVOICE:${financialYear}`);
        const invoiceNumber = (0, financialYear_1.formatInvoiceNumber)(financialYear, invoiceSeq);
        const invoiceItems = [];
        let taxableValuePaise = 0;
        let cgstTotalPaise = 0;
        let sgstTotalPaise = 0;
        let igstTotalPaise = 0;
        let grandTotalPaise = 0;
        for (const item of order.items) {
            const product = await models_1.Product.findById(item.productId);
            const hsnCode = product?.hsnCode || '19059040';
            const productGstRate = product?.gstRate ?? 5;
            const unitPricePaise = item.unitPricePaise || (0, money_1.rupeesToPaise)(item.unitPrice);
            const itemTaxablePaise = item.quantity * unitPricePaise;
            const gst = (0, money_1.calculateGSTPaise)(itemTaxablePaise, productGstRate, isInterState);
            taxableValuePaise += gst.taxablePaise;
            cgstTotalPaise += gst.cgstPaise;
            sgstTotalPaise += gst.sgstPaise;
            igstTotalPaise += gst.igstPaise;
            grandTotalPaise += gst.grandTotalPaise;
            const halfRate = isInterState ? 0 : (productGstRate / 2);
            const fullRate = isInterState ? productGstRate : 0;
            invoiceItems.push({
                productId: item.productId,
                productCode: item.productCode,
                productName: item.productName,
                hsnCode,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                unitPricePaise,
                taxableAmount: (0, money_1.paiseToRupees)(gst.taxablePaise),
                taxableAmountPaise: gst.taxablePaise,
                cgstRate: halfRate,
                cgstAmount: (0, money_1.paiseToRupees)(gst.cgstPaise),
                cgstAmountPaise: gst.cgstPaise,
                sgstRate: halfRate,
                sgstAmount: (0, money_1.paiseToRupees)(gst.sgstPaise),
                sgstAmountPaise: gst.sgstPaise,
                igstRate: fullRate,
                igstAmount: (0, money_1.paiseToRupees)(gst.igstPaise),
                igstAmountPaise: gst.igstPaise,
                totalAmount: (0, money_1.paiseToRupees)(gst.grandTotalPaise),
                totalAmountPaise: gst.grandTotalPaise
            });
        }
        const taxableValue = (0, money_1.paiseToRupees)(taxableValuePaise);
        const cgstTotal = (0, money_1.paiseToRupees)(cgstTotalPaise);
        const sgstTotal = (0, money_1.paiseToRupees)(sgstTotalPaise);
        const igstTotal = (0, money_1.paiseToRupees)(igstTotalPaise);
        const grandTotal = (0, money_1.paiseToRupees)(grandTotalPaise);
        const invoice = new models_1.Invoice({
            tenantId,
            invoiceNumber,
            salesOrderId: order._id,
            customerId: customer._id,
            customerCode: customer.code,
            customerName: customer.name,
            customerGstin: customer.gstin,
            customerState: customer.state,
            customerStateCode: customer.stateCode,
            factoryState,
            placeOfSupply: `${customer.state} (${customer.stateCode})`,
            isInterState,
            items: invoiceItems,
            taxableValue,
            taxableValuePaise,
            cgstTotal,
            cgstTotalPaise,
            sgstTotal,
            sgstTotalPaise,
            igstTotal,
            igstTotalPaise,
            grandTotal,
            grandTotalPaise,
            paidAmount: 0,
            paidAmountPaise: 0,
            balanceDue: grandTotal,
            balanceDuePaise: grandTotalPaise,
            paymentStatus: 'UNPAID',
            isDispatched: false,
            createdAt: new Date()
        });
        await invoice.save();
        // Update customer outstanding balance with exact paise precision
        const currentCustBalPaise = customer.outstandingBalancePaise || (0, money_1.rupeesToPaise)(customer.outstandingBalance);
        const updatedCustBalPaise = currentCustBalPaise + grandTotalPaise;
        customer.outstandingBalancePaise = updatedCustBalPaise;
        customer.outstandingBalance = (0, money_1.paiseToRupees)(updatedCustBalPaise);
        await customer.save();
        order.status = 'INVOICED';
        order.invoiceId = invoice._id;
        await order.save();
        await models_1.AuditLog.create({
            tenantId,
            action: 'ORDER_APPROVED_AND_INVOICED',
            entityType: 'Invoice',
            entityId: invoice._id.toString(),
            performedBy: approverName,
            role: approverRole,
            details: {
                orderNumber: order.orderNumber,
                invoiceNumber,
                taxableValue,
                cgstTotal,
                sgstTotal,
                igstTotal,
                grandTotal,
                grandTotalPaise
            }
        });
        // WhatsApp Notification Trigger via OpenWA
        try {
            await whatsapp_service_1.WhatsAppService.onOrderApproved(order, customer);
            await whatsapp_service_1.WhatsAppService.onInvoiceRaised(invoice);
        }
        catch (e) {
            console.warn('[WhatsApp] Failed to dispatch order/invoice notification:', e);
        }
        realtime_service_1.RealtimeService.broadcast('ORDER_APPROVED', { order, invoice });
        return { order, invoice };
    }
    /**
     * Dispatches an invoiced order (supports partial or complete dispatch):
     * Deducts finished goods stock via StockMovement (SALES_DISPATCH) using FEFO batch allocation.
     */
    static async dispatchOrder(invoiceIdOrOrderId, dispatcherName = 'Admin', dispatcherRole = 'admin', dispatchItems) {
        let invoice = await models_1.Invoice.findById(invoiceIdOrOrderId);
        if (!invoice) {
            invoice = await models_1.Invoice.findOne({ salesOrderId: invoiceIdOrOrderId });
        }
        if (!invoice)
            throw new Error(`Invoice for ${invoiceIdOrOrderId} not found`);
        if (invoice.isCancelled) {
            throw new Error(`INVOICE_CANCELLED: Invoice ${invoice.invoiceNumber} is cancelled and cannot be dispatched.`);
        }
        if (invoice.isDispatched) {
            throw new Error(`Invoice ${invoice.invoiceNumber} is already completely dispatched`);
        }
        const tenantId = invoice.tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        for (const item of invoice.items) {
            const alreadyDispatched = item.dispatchedQty || 0;
            const remainingForLine = item.quantity - alreadyDispatched;
            if (remainingForLine <= 0)
                continue;
            let qtyToDispatchThisRun = remainingForLine;
            if (dispatchItems && dispatchItems.length > 0) {
                const match = dispatchItems.find(d => (d.productId && d.productId.toString() === item.productId.toString()) ||
                    (d.productCode && d.productCode === item.productCode));
                if (!match)
                    continue; // Skip items not included in this batch
                if (match.dispatchQty <= 0)
                    continue;
                if (match.dispatchQty > remainingForLine) {
                    throw new Error(`DISPATCH_QUANTITY_EXCEEDED: Cannot dispatch ${match.dispatchQty} for ${item.productName}. Maximum remaining is ${remainingForLine}.`);
                }
                qtyToDispatchThisRun = match.dispatchQty;
            }
            const product = await models_1.Product.findOne({ _id: item.productId, tenantId }) || await models_1.Product.findById(item.productId);
            if (!product)
                continue;
            if (product.currentStock < qtyToDispatchThisRun) {
                throw new Error(`Cannot dispatch: insufficient finished goods stock for ${product.name}. Available: ${product.currentStock}, Required: ${qtyToDispatchThisRun}`);
            }
            // FEFO (First Expiry First Out) Batch Allocation
            const batchReceipts = await models_1.StockMovement.find({
                tenantId,
                itemId: product._id,
                itemType: 'FINISHED_GOOD',
                quantity: { $gt: 0 }
            }).sort({ expiryDate: 1, createdAt: 1 }).lean();
            let remainingToAllocate = qtyToDispatchThisRun;
            const allocatedBatches = [];
            for (const receipt of batchReceipts) {
                if (remainingToAllocate <= 0)
                    break;
                const batchTag = receipt.batchNumber || 'OPENING-BATCH';
                const dispatchesFromBatch = await models_1.StockMovement.aggregate([
                    {
                        $match: {
                            tenantId,
                            itemId: product._id,
                            batchNumber: receipt.batchNumber,
                            movementType: 'SALES_DISPATCH'
                        }
                    },
                    { $group: { _id: null, total: { $sum: '$quantity' } } }
                ]);
                const alreadyDispatchedFromLot = dispatchesFromBatch.length > 0 ? Math.abs(dispatchesFromBatch[0].total) : 0;
                const availableInBatch = Math.max(0, receipt.quantity - alreadyDispatchedFromLot);
                if (availableInBatch > 0) {
                    const allocQty = Math.min(remainingToAllocate, availableInBatch);
                    allocatedBatches.push(`${batchTag} (${allocQty} pkts)`);
                    remainingToAllocate -= allocQty;
                }
            }
            const fefoNote = allocatedBatches.length > 0
                ? ` | FEFO Batches: ${allocatedBatches.join(', ')}`
                : '';
            const unitPricePaise = item.unitPricePaise || (0, money_1.rupeesToPaise)(item.unitPrice);
            const totalCostPaise = qtyToDispatchThisRun * unitPricePaise;
            await stockLedger_service_1.StockLedgerService.recordMovement({
                tenantId,
                itemType: 'FINISHED_GOOD',
                itemId: product._id,
                itemCode: product.code,
                itemName: `${product.name} (${product.packSize || 'packet'})`,
                movementType: 'SALES_DISPATCH',
                quantity: -qtyToDispatchThisRun,
                unit: product.unit,
                unitCost: item.unitPrice,
                unitCostPaise: unitPricePaise,
                totalCostPaise,
                sourceDocType: 'INVOICE',
                sourceDocId: invoice.invoiceNumber,
                notes: `Dispatch of ${qtyToDispatchThisRun} pkts for Invoice ${invoice.invoiceNumber} to ${invoice.customerName}${fefoNote}`,
                createdBy: dispatcherName
            });
            item.dispatchedQty = (item.dispatchedQty || 0) + qtyToDispatchThisRun;
        }
        const allLinesComplete = invoice.items.every(i => (i.dispatchedQty || 0) >= i.quantity);
        const anyLinesDispatched = invoice.items.some(i => (i.dispatchedQty || 0) > 0);
        if (allLinesComplete) {
            invoice.isDispatched = true;
            invoice.dispatchStatus = 'DISPATCHED';
            invoice.dispatchDate = new Date();
            await models_1.SalesOrder.findByIdAndUpdate(invoice.salesOrderId, { status: 'DISPATCHED' });
        }
        else if (anyLinesDispatched) {
            invoice.dispatchStatus = 'PARTIALLY_DISPATCHED';
            invoice.dispatchDate = invoice.dispatchDate || new Date();
        }
        await invoice.save();
        await models_1.AuditLog.create({
            tenantId,
            action: invoice.isDispatched ? 'ORDER_DISPATCHED' : 'ORDER_PARTIALLY_DISPATCHED',
            entityType: 'Invoice',
            entityId: invoice._id.toString(),
            performedBy: dispatcherName,
            role: dispatcherRole,
            details: {
                invoiceNumber: invoice.invoiceNumber,
                customerName: invoice.customerName,
                dispatchStatus: invoice.dispatchStatus,
                items: invoice.items.map(i => ({ code: i.productCode, ordered: i.quantity, dispatched: i.dispatchedQty }))
            }
        });
        // WhatsApp Dispatch Notification Trigger
        try {
            await whatsapp_service_1.WhatsAppService.onDispatch(invoice);
        }
        catch (e) {
            console.warn('[WhatsApp] Failed to dispatch shipment alert:', e);
        }
        realtime_service_1.RealtimeService.broadcast('ORDER_DISPATCHED', { invoice });
        return invoice;
    }
    /**
     * Cancels a GST invoice and issues a statutory Credit Note.
     * - Never deletes or mutates posted invoice lines
     * - Reduces customer outstanding balance
     * - Restores inventory via SALES_RETURN movements if goods were dispatched
     * - Reverses liability in GST summary
     */
    static async cancelInvoice(invoiceId, reason, cancelledBy = 'Admin', cancelledRole = 'admin') {
        if (!reason || !reason.trim()) {
            throw new Error('CANCELLATION_REASON_REQUIRED: A valid business justification is mandatory to issue a credit note.');
        }
        const invoice = await models_1.Invoice.findById(invoiceId);
        if (!invoice)
            throw new Error(`Invoice ${invoiceId} not found`);
        if (invoice.isCancelled) {
            throw new Error(`INVOICE_ALREADY_CANCELLED: Invoice ${invoice.invoiceNumber} has already been cancelled.`);
        }
        const tenantId = invoice.tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        const fy = (0, financialYear_1.getFinancialYear)(new Date());
        const cnSeq = await (0, models_1.getNextSequence)(tenantId, `CREDIT_NOTE:${fy}`);
        const creditNoteNumber = (0, financialYear_1.formatCreditNoteNumber)(fy, cnSeq);
        const creditNote = new models_1.CreditNote({
            tenantId,
            creditNoteNumber,
            invoiceId: invoice._id,
            invoiceNumber: invoice.invoiceNumber,
            customerId: invoice.customerId,
            customerCode: invoice.customerCode,
            customerName: invoice.customerName,
            customerState: invoice.customerState,
            customerStateCode: invoice.customerStateCode,
            customerGstin: invoice.customerGstin,
            reason,
            taxableValuePaise: invoice.taxableValuePaise,
            cgstTotalPaise: invoice.cgstTotalPaise,
            sgstTotalPaise: invoice.sgstTotalPaise,
            igstTotalPaise: invoice.igstTotalPaise,
            grandTotalPaise: invoice.grandTotalPaise,
            isInterState: invoice.isInterState,
            financialYear: fy,
            cancelledBy,
            role: cancelledRole,
            createdAt: new Date()
        });
        await creditNote.save();
        invoice.isCancelled = true;
        invoice.cancelledAt = new Date();
        invoice.cancellationReason = reason;
        invoice.creditNoteId = creditNote._id;
        invoice.creditNoteNumber = creditNoteNumber;
        invoice.paymentStatus = 'CANCELLED';
        await invoice.save();
        // Reduce customer receivables
        const customer = await models_1.Customer.findById(invoice.customerId);
        if (customer) {
            const currentBalPaise = customer.outstandingBalancePaise || (0, money_1.rupeesToPaise)(customer.outstandingBalance);
            const newBalPaise = Math.max(0, currentBalPaise - (invoice.grandTotalPaise || 0));
            customer.outstandingBalancePaise = newBalPaise;
            customer.outstandingBalance = (0, money_1.paiseToRupees)(newBalPaise);
            await customer.save();
        }
        // Return dispatched goods to stock
        for (const item of invoice.items) {
            const dispatchedQty = item.dispatchedQty || (invoice.isDispatched ? item.quantity : 0);
            if (dispatchedQty > 0) {
                const unitPricePaise = item.unitPricePaise || (0, money_1.rupeesToPaise)(item.unitPrice);
                await stockLedger_service_1.StockLedgerService.recordMovement({
                    tenantId,
                    itemType: 'FINISHED_GOOD',
                    itemId: item.productId,
                    itemCode: item.productCode,
                    itemName: item.productName,
                    movementType: 'ADJUSTMENT',
                    quantity: dispatchedQty, // positive inward movement
                    unit: 'packet',
                    unitCost: item.unitPrice,
                    unitCostPaise: unitPricePaise,
                    totalCostPaise: dispatchedQty * unitPricePaise,
                    sourceDocType: 'INVOICE',
                    sourceDocId: creditNoteNumber,
                    notes: `Sales return from cancelled invoice ${invoice.invoiceNumber}. Credit Note: ${creditNoteNumber}. Reason: ${reason}`,
                    createdBy: cancelledBy
                });
            }
        }
        await models_1.AuditLog.create({
            tenantId,
            action: 'INVOICE_CANCELLED_CREDIT_NOTE_ISSUED',
            entityType: 'Invoice',
            entityId: invoice.invoiceNumber,
            performedBy: cancelledBy,
            role: cancelledRole,
            details: {
                creditNoteNumber,
                invoiceNumber: invoice.invoiceNumber,
                customerName: invoice.customerName,
                reason,
                grandTotalPaise: invoice.grandTotalPaise
            }
        });
        return { invoice, creditNote };
    }
    /**
     * Records a payment against an invoice and recalculates customer outstanding balance with paise invariants
     */
    static async recordPayment(params) {
        const invoice = await models_1.Invoice.findById(params.invoiceId);
        if (!invoice)
            throw new Error(`Invoice ${params.invoiceId} not found`);
        const customer = await models_1.Customer.findById(invoice.customerId);
        if (!customer)
            throw new Error('Customer not found');
        const tenantId = invoice.tenantId || process.env.DEFAULT_TENANT_ID || 'DEFAULT_TENANT';
        const paymentAmountPaise = (0, money_1.rupeesToPaise)(params.amount);
        const balanceDuePaise = invoice.balanceDuePaise || (0, money_1.rupeesToPaise)(invoice.balanceDue);
        const validation = (0, money_1.validatePaymentPaise)(balanceDuePaise, paymentAmountPaise);
        if (!validation.isValid) {
            throw new Error(validation.error || 'Invalid payment amount');
        }
        const seq = await (0, models_1.getNextSequence)(tenantId, 'PAYMENT');
        const paymentNumber = `PAY-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
        const payment = new models_1.Payment({
            tenantId,
            paymentNumber,
            customerId: customer._id,
            customerCode: customer.code,
            customerName: customer.name,
            invoiceId: invoice._id,
            invoiceNumber: invoice.invoiceNumber,
            amount: params.amount,
            amountPaise: paymentAmountPaise,
            paymentMethod: params.paymentMethod || 'BANK_TRANSFER',
            reference: params.reference,
            notes: params.notes,
            date: new Date()
        });
        await payment.save();
        // Update Invoice balances in paise
        const currentPaidPaise = invoice.paidAmountPaise || (0, money_1.rupeesToPaise)(invoice.paidAmount);
        const newPaidPaise = currentPaidPaise + paymentAmountPaise;
        const newBalanceDuePaise = validation.newBalanceDuePaise;
        invoice.paidAmountPaise = newPaidPaise;
        invoice.paidAmount = (0, money_1.paiseToRupees)(newPaidPaise);
        invoice.balanceDuePaise = newBalanceDuePaise;
        invoice.balanceDue = (0, money_1.paiseToRupees)(newBalanceDuePaise);
        invoice.paymentStatus = newBalanceDuePaise === 0 ? 'PAID' : 'PARTIALLY_PAID';
        await invoice.save();
        // Update Customer outstanding balance in paise
        const currentCustBalPaise = customer.outstandingBalancePaise || (0, money_1.rupeesToPaise)(customer.outstandingBalance);
        const newCustBalPaise = Math.max(0, currentCustBalPaise - paymentAmountPaise);
        customer.outstandingBalancePaise = newCustBalPaise;
        customer.outstandingBalance = (0, money_1.paiseToRupees)(newCustBalPaise);
        await customer.save();
        await models_1.AuditLog.create({
            tenantId,
            action: 'PAYMENT_RECORDED',
            entityType: 'Payment',
            entityId: payment._id.toString(),
            performedBy: params.receivedBy || 'Senior Accountant',
            role: params.userRole || 'accountant',
            details: {
                paymentNumber,
                invoiceNumber: invoice.invoiceNumber,
                customerName: customer.name,
                amount: params.amount,
                amountPaise: paymentAmountPaise,
                remainingInvoiceBalance: invoice.balanceDue,
                remainingCustomerOutstanding: customer.outstandingBalance
            }
        });
        // WhatsApp Payment Receipt Notification Trigger
        try {
            await whatsapp_service_1.WhatsAppService.onPaymentReceived(payment, invoice, customer);
        }
        catch (e) {
            console.warn('[WhatsApp] Failed to dispatch payment receipt:', e);
        }
        realtime_service_1.RealtimeService.broadcast('PAYMENT_RECORDED', { payment, invoice, customer });
        return { payment, invoice, customer };
    }
}
exports.SalesOrderService = SalesOrderService;
