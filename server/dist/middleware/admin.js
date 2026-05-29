"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAdmin = requireAdmin;
function requireAdmin(req, res, next) {
    if (req.user?.role !== 'admin') {
        res.status(403).json({
            code: 1007,
            message: '权限不足，需要管理员权限',
            data: null,
        });
        return;
    }
    next();
}
//# sourceMappingURL=admin.js.map