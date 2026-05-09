"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.globalErrorHandler = void 0;
const globalErrorHandler = (error, req, res, next) => {
    if (error.name == "MulterError") {
        error.statusCode = 400;
    }
    const status = error.statusCode || 500;
    return res.status(500).json({
        message: error.message || 'internal server error',
        cause: error.cause,
        stack: error.stack,
        error
    });
};
exports.globalErrorHandler = globalErrorHandler;
