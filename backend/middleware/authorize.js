const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return res.status(401).json({ message: 'Usuario no autenticado' });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: `Acceso denegado: se requiere rol [${allowedRoles.join(', ')}]`
            });
        }

        next();
    };
};

module.exports = authorizeRole;