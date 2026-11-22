const ALLOWED_CATEGORIES = ['Personal', 'Trabajo', 'Cliente', 'Familia', 'Otro'];
const ALLOWED_STATUSES = ['Activo', 'Inactivo'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

const validateRegister = (req, res, next) => {
    const { name, email, password } = req.body;
    const errors = [];

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
        errors.push('El nombre es obligatorio y debe tener al menos 2 caracteres.');
    }
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        errors.push('Proporciona un correo electrónico válido.');
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
        errors.push('La contraseña debe tener al menos 6 caracteres.');
    }

    if (errors.length > 0) {
        return res.status(400).json({ message: 'Datos de registro inválidos', errors });
    }
    next();
};

const validateLogin = (req, res, next) => {
    const { email, password } = req.body;
    const errors = [];

    if (!email || !EMAIL_REGEX.test(String(email).trim())) {
        errors.push('Correo electrónico inválido.');
    }
    if (!password || typeof password !== 'string') {
        errors.push('La contraseña es obligatoria.');
    }

    if (errors.length > 0) {
        return res.status(400).json({ message: 'Datos de inicio de sesión inválidos', errors });
    }
    next();
};

const validateContactId = (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'El ID del contacto debe ser un número entero positivo.' });
    }
    req.params.id = id;
    next();
};

const validateCreateContact = (req, res, next) => {
    const { name, email, phone, category, status } = req.body;
    const errors = [];

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
        errors.push('El nombre del contacto es obligatorio (mínimo 2 caracteres).');
    }
    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        errors.push('El correo del contacto no tiene un formato válido.');
    }
    if (!phone || typeof phone !== 'string' || !PHONE_REGEX.test(phone.trim())) {
        errors.push('El teléfono debe contener entre 7 y 20 caracteres válidos.');
    }
    if (category && !ALLOWED_CATEGORIES.includes(category)) {
        errors.push(`Categoría no válida. Permitidas: ${ALLOWED_CATEGORIES.join(', ')}`);
    }
    if (status && !ALLOWED_STATUSES.includes(status)) {
        errors.push(`Estado no válido. Permitidos: ${ALLOWED_STATUSES.join(', ')}`);
    }

    if (errors.length > 0) {
        return res.status(400).json({ message: 'Error de validación en el contacto', errors });
    }
    next();
};

const validateUpdateContact = (req, res, next) => {
    const { name, email, phone, category, status, is_favorite } = req.body;
    const errors = [];

    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
        errors.push('El nombre debe tener al menos 2 caracteres.');
    }
    if (email !== undefined && (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim()))) {
        errors.push('El correo electrónico no es válido.');
    }
    if (phone !== undefined && (typeof phone !== 'string' || !PHONE_REGEX.test(phone.trim()))) {
        errors.push('El teléfono no es válido.');
    }
    if (category !== undefined && !ALLOWED_CATEGORIES.includes(category)) {
        errors.push(`Categoría no válida. Permitidas: ${ALLOWED_CATEGORIES.join(', ')}`);
    }
    if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
        errors.push(`Estado no válido. Permitidos: ${ALLOWED_STATUSES.join(', ')}`);
    }
    if (is_favorite !== undefined && ![0, 1, true, false].includes(is_favorite)) {
        errors.push('is_favorite debe ser booleano o 0/1.');
    }

    if (errors.length > 0) {
        return res.status(400).json({ message: 'Error de validación al actualizar', errors });
    }
    next();
};

module.exports = {
    validateRegister,
    validateLogin,
    validateContactId,
    validateCreateContact,
    validateUpdateContact
};