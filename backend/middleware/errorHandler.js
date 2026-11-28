class AppError extends Error {
    constructor(message, statusCode = 500, details = null) {
        super(message);
        this.statusCode = statusCode;
        this.details = details;
        this.isOperational = true;
    }
}

const notFoundHandler = (req, res, next) => {
    res.status(404).json({
        success: false,
        message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
    });
};

const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || err.status || 500;
    let message = err.message || 'Ocurrió un error interno en el servidor';
    let details = err.details || null;

    // Manejo específico de errores comunes de MySQL
    if (err.code === 'ER_DUP_ENTRY') {
        statusCode = 409;
        message = 'Ya existe un registro con ese valor único';
    } else if (err.code === 'ER_BAD_FIELD_ERROR') {
        statusCode = 400;
        message = 'Campo de consulta inválido en la base de datos';
    }

    if (process.env.NODE_ENV !== 'test') {
        console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${statusCode}:`, err.stack || err.message);
    }

    res.status(statusCode).json({
        success: false,
        message,
        ...(details ? { details } : {}),
        ...(process.env.NODE_ENV === 'development' ? { stack: err.stack } : {})
    });
};

module.exports = {
    AppError,
    notFoundHandler,
    errorHandler
};