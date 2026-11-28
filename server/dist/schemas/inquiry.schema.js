"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateInquiryStatusSchema = exports.submitInquirySchema = void 0;
const zod_1 = require("zod");
exports.submitInquirySchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Name is required').trim(),
    email: zod_1.z.string().email('Valid email address is required').trim().toLowerCase(),
    phone: zod_1.z.string().min(1, 'Phone is required').trim(),
    company: zod_1.z.string().min(1, 'Company is required').trim(),
    fleetSize: zod_1.z.string().optional(),
    inquiryType: zod_1.z.enum(['demo', 'contact', 'enterprise_quote', 'pilot_registration']).optional().default('contact'),
    message: zod_1.z.string().optional()
});
exports.updateInquiryStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(['new', 'contacted', 'approved', 'closed']).optional(),
    notes: zod_1.z.string().optional()
});
