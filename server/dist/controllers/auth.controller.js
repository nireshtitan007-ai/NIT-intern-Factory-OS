"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const User_1 = require("../models/User");
const AuditLog_1 = require("../models/AuditLog");
const auth_middleware_1 = require("../middleware/auth.middleware");
class AuthController {
    /**
     * Standard Employee User Login
     */
    static async login(req, res) {
        try {
            const { username, password } = req.body;
            if (!username || !password) {
                res.status(400).json({ success: false, error: 'Username and password are required.' });
                return;
            }
            const user = await User_1.User.findOne({ username: username.toLowerCase().trim() });
            if (!user) {
                res.status(401).json({ success: false, error: 'Invalid username or password.' });
                return;
            }
            if (!user.active) {
                res.status(403).json({ success: false, error: 'Account has been deactivated. Contact Administrator.' });
                return;
            }
            if (user.isLocked) {
                res.status(403).json({ success: false, error: 'Account is locked due to repeated failed logins.' });
                return;
            }
            const isMatch = await user.comparePassword(password);
            if (!isMatch) {
                user.failedLoginAttempts += 1;
                if (user.failedLoginAttempts >= 5) {
                    user.isLocked = true;
                }
                await user.save();
                await AuditLog_1.AuditLog.create({
                    action: 'LOGIN_FAILED',
                    entityType: 'User',
                    entityId: user._id.toString(),
                    performedBy: user.username,
                    role: user.role,
                    details: { reason: 'Incorrect password', failedAttempts: user.failedLoginAttempts }
                });
                res.status(401).json({ success: false, error: 'Invalid username or password.' });
                return;
            }
            // Success: Reset failed attempts, update stats
            user.failedLoginAttempts = 0;
            user.loginCount += 1;
            user.lastLoginAt = new Date();
            await user.save();
            const token = (0, auth_middleware_1.generateToken)(user);
            await AuditLog_1.AuditLog.create({
                action: 'LOGIN_SUCCESS',
                entityType: 'User',
                entityId: user._id.toString(),
                performedBy: user.username,
                role: user.role,
                details: { loginCount: user.loginCount, ip: req.ip }
            });
            res.json({
                success: true,
                token,
                user: {
                    id: user._id,
                    username: user.username,
                    name: user.name,
                    role: user.role,
                    department: user.department,
                    branch: user.branch,
                    permissions: user.permissions
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
    /**
     * Dedicated Salesman Mobile Login (Specifically enforces field salesman role)
     */
    static async salesmanMobileLogin(req, res) {
        try {
            const { username, password, phone, deviceId, routeTerritory } = req.body;
            const lookupIdentifier = (username || phone || '').toLowerCase().trim();
            if (!lookupIdentifier || !password) {
                res.status(400).json({ success: false, error: 'Salesman username/phone and password/PIN are required.' });
                return;
            }
            // Find user by either username or phone
            const user = await User_1.User.findOne({
                $or: [
                    { username: lookupIdentifier },
                    { phone: lookupIdentifier }
                ]
            });
            if (!user) {
                res.status(401).json({ success: false, error: 'Salesman account not found with provided identifier.' });
                return;
            }
            if (user.role !== 'salesman' && user.role !== 'sales_manager') {
                res.status(403).json({
                    success: false,
                    error: `Access Denied: Account '${user.username}' has role '${user.role}' and cannot log in through the Field Salesman Mobile interface. Please use the Desktop / Admin Login.`
                });
                return;
            }
            if (!user.active) {
                res.status(403).json({ success: false, error: 'Salesman mobile account is currently deactivated.' });
                return;
            }
            const isMatch = await user.comparePassword(password);
            if (!isMatch) {
                res.status(401).json({ success: false, error: 'Invalid password or PIN.' });
                return;
            }
            user.loginCount += 1;
            user.lastLoginAt = new Date();
            await user.save();
            const token = (0, auth_middleware_1.generateToken)(user);
            await AuditLog_1.AuditLog.create({
                action: 'SALESMAN_MOBILE_LOGIN',
                entityType: 'User',
                entityId: user._id.toString(),
                performedBy: user.username,
                role: user.role,
                details: {
                    platform: 'MOBILE_FIELD_APP',
                    deviceId: deviceId || 'SMARTPHONE_DEVICE',
                    territory: routeTerritory || user.branch
                }
            });
            res.json({
                success: true,
                token,
                isMobileSession: true,
                user: {
                    id: user._id,
                    username: user.username,
                    name: user.name,
                    role: user.role,
                    department: user.department,
                    branch: user.branch,
                    permissions: user.permissions
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
    /**
     * Dedicated Admin Login (Strictly verifies Admin/Owner role)
     */
    static async adminLogin(req, res) {
        try {
            const { username, password } = req.body;
            if (!username || !password) {
                res.status(400).json({ success: false, error: 'Admin username and password are required.' });
                return;
            }
            const user = await User_1.User.findOne({ username: username.toLowerCase().trim() });
            if (!user) {
                res.status(401).json({ success: false, error: 'Invalid admin credentials.' });
                return;
            }
            if (user.role !== 'admin' && user.role !== 'owner') {
                res.status(403).json({
                    success: false,
                    error: `Access Denied: Account '${user.username}' has role '${user.role}' and is not authorized to access the Admin Control Centre. Please use the Employee User Login.`
                });
                return;
            }
            const isMatch = await user.comparePassword(password);
            if (!isMatch) {
                res.status(401).json({ success: false, error: 'Invalid admin credentials.' });
                return;
            }
            user.loginCount += 1;
            user.lastLoginAt = new Date();
            await user.save();
            const token = (0, auth_middleware_1.generateToken)(user);
            await AuditLog_1.AuditLog.create({
                action: 'ADMIN_LOGIN_SUCCESS',
                entityType: 'User',
                entityId: user._id.toString(),
                performedBy: user.username,
                role: user.role,
                details: { type: 'ADMIN_CONTROL_CENTRE_ACCESS' }
            });
            res.json({
                success: true,
                token,
                user: {
                    id: user._id,
                    username: user.username,
                    name: user.name,
                    role: user.role,
                    department: user.department,
                    branch: user.branch,
                    permissions: user.permissions
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
    /**
     * Return profile of authenticated user
     */
    static async me(req, res) {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'Not authenticated' });
            return;
        }
        res.json({
            success: true,
            user: {
                id: req.user._id,
                username: req.user.username,
                name: req.user.name,
                role: req.user.role,
                department: req.user.department,
                branch: req.user.branch,
                permissions: req.user.permissions
            }
        });
    }
    /**
     * Admin: List all registered company users
     */
    static async listUsers(req, res) {
        try {
            const users = await User_1.User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
            res.json({ success: true, users });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
    /**
     * Admin: Create new user account with role & permissions
     */
    static async createUser(req, res) {
        try {
            const { username, password, name, role, department, branch, phone, permissions } = req.body;
            if (!username || !password || !name || !role) {
                res.status(400).json({ success: false, error: 'Username, password, name and role are required.' });
                return;
            }
            const existing = await User_1.User.findOne({ username: username.toLowerCase().trim() });
            if (existing) {
                res.status(400).json({ success: false, error: `Username '${username}' is already taken.` });
                return;
            }
            const salt = await bcryptjs_1.default.genSalt(10);
            const passwordHash = await bcryptjs_1.default.hash(password, salt);
            const newUser = new User_1.User({
                username: username.toLowerCase().trim(),
                passwordHash,
                name,
                role,
                department: department || 'Operations',
                branch: branch || 'Main Plant - Tiruchirappalli',
                phone,
                permissions: permissions || [],
                active: true
            });
            await newUser.save();
            await AuditLog_1.AuditLog.create({
                action: 'USER_CREATED',
                entityType: 'User',
                entityId: newUser._id.toString(),
                performedBy: req.user?.username || 'ADMIN',
                role: req.user?.role || 'admin',
                details: { username: newUser.username, role: newUser.role, department: newUser.department }
            });
            res.status(201).json({
                success: true,
                user: {
                    id: newUser._id,
                    username: newUser.username,
                    name: newUser.name,
                    role: newUser.role,
                    department: newUser.department,
                    branch: newUser.branch,
                    permissions: newUser.permissions
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
    /**
     * Admin: Activate/Deactivate user account
     */
    static async toggleUserStatus(req, res) {
        try {
            const { id } = req.params;
            const { active } = req.body;
            const user = await User_1.User.findById(id);
            if (!user) {
                res.status(404).json({ success: false, error: 'User not found' });
                return;
            }
            user.active = active;
            if (active)
                user.isLocked = false;
            await user.save();
            await AuditLog_1.AuditLog.create({
                action: active ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
                entityType: 'User',
                entityId: user._id.toString(),
                performedBy: req.user?.username || 'ADMIN',
                role: req.user?.role || 'admin',
                details: { username: user.username, newActiveState: active }
            });
            res.json({ success: true, message: `User ${user.username} is now ${active ? 'Active' : 'Deactivated'}` });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
    /**
     * Admin: Reset password
     */
    static async resetPassword(req, res) {
        try {
            const { id } = req.params;
            const { newPassword } = req.body;
            if (!newPassword || newPassword.length < 6) {
                res.status(400).json({ success: false, error: 'New password must be at least 6 characters.' });
                return;
            }
            const user = await User_1.User.findById(id);
            if (!user) {
                res.status(404).json({ success: false, error: 'User not found' });
                return;
            }
            const salt = await bcryptjs_1.default.genSalt(10);
            user.passwordHash = await bcryptjs_1.default.hash(newPassword, salt);
            user.isLocked = false;
            user.failedLoginAttempts = 0;
            await user.save();
            await AuditLog_1.AuditLog.create({
                action: 'PASSWORD_RESET',
                entityType: 'User',
                entityId: user._id.toString(),
                performedBy: req.user?.username || 'ADMIN',
                role: req.user?.role || 'admin',
                details: { username: user.username }
            });
            res.json({ success: true, message: `Password reset successfully for ${user.username}` });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
    /**
     * User Self-Service: Update Profile
     */
    static async updateProfile(req, res) {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, error: 'Unauthorized' });
                return;
            }
            const { name, phone, department } = req.body;
            const user = await User_1.User.findById(req.user.id);
            if (!user) {
                res.status(404).json({ success: false, error: 'User not found' });
                return;
            }
            if (name)
                user.name = name.trim();
            if (phone)
                user.phone = phone.trim();
            if (department)
                user.department = department.trim();
            await user.save();
            res.json({
                success: true,
                message: 'Profile updated successfully',
                user: {
                    id: user._id.toString(),
                    username: user.username,
                    name: user.name,
                    role: user.role,
                    department: user.department,
                    phone: user.phone
                }
            });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
    /**
     * User Self-Service: Change Password
     */
    static async changePassword(req, res) {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, error: 'Unauthorized' });
                return;
            }
            const { currentPassword, newPassword } = req.body;
            if (!currentPassword || !newPassword) {
                res.status(400).json({ success: false, error: 'Current and new password are required' });
                return;
            }
            if (newPassword.length < 6) {
                res.status(400).json({ success: false, error: 'New password must be at least 6 characters' });
                return;
            }
            const user = await User_1.User.findById(req.user.id);
            if (!user) {
                res.status(404).json({ success: false, error: 'User not found' });
                return;
            }
            const isMatch = await user.comparePassword(currentPassword);
            if (!isMatch) {
                res.status(400).json({ success: false, error: 'Current password is incorrect' });
                return;
            }
            const salt = await bcryptjs_1.default.genSalt(10);
            user.passwordHash = await bcryptjs_1.default.hash(newPassword, salt);
            await user.save();
            await AuditLog_1.AuditLog.create({
                action: 'PASSWORD_CHANGED',
                entityType: 'User',
                entityId: user._id.toString(),
                performedBy: user.username,
                role: user.role,
                details: { note: 'User self-changed password' }
            });
            res.json({ success: true, message: 'Password changed successfully' });
        }
        catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    }
}
exports.AuthController = AuthController;
