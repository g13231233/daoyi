"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
exports.errorHandler = errorHandler;
class AppError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
        this.name = 'AppError';
    }
}
exports.AppError = AppError;
function errorHandler(err, req, res, next) {
    if (err instanceof AppError) {
        res.status(400).json({
            code: err.code,
            message: err.message,
            data: null,
        });
        return;
    }
    console.error('[Error]', err);
    res.status(500).json({
        code: 9999,
        message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error',
        data: null,
    });
}
//# sourceMappingURL=errorHandler.js.map