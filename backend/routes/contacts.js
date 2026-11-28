const express = require('express');
const router = express.Router();
const db = require('../config/db');
const verifyToken = require('../middleware/auth');
const authorizeRole = require('../middleware/authorize');
const {
    validateContactId,
    validateCreateContact,
    validateUpdateContact
} = require('../middleware/validate');

// Todas las rutas de contactos requieren JWT válido
router.use(verifyToken);

// 1. OBTENER contactos con filtros y paginación (READ)
// Query params: page, limit, search, category, status, favorite, scope
router.get('/', async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
        const offset = (page - 1) * limit;

        const { search, category, status, favorite, scope } = req.query;

        const whereClauses = [];
        const params = [];

        // Si es admin y pide scope=all, puede consultar todos; de lo contrario, solo sus propios contactos
        const isAdminAllScope = req.user.role === 'admin' && scope === 'all';
        if (!isAdminAllScope) {
            whereClauses.push('user_id = ?');
            params.push(req.user.id);
        }

        if (search && String(search).trim() !== '') {
            const term = `%${String(search).trim()}%`;
            whereClauses.push('(name LIKE ? OR email LIKE ? OR phone LIKE ?)');
            params.push(term, term, term);
        }

        if (category && category !== 'all') {
            whereClauses.push('category = ?');
            params.push(category);
        }

        if (status && status !== 'all') {
            whereClauses.push('status = ?');
            params.push(status);
        }

        if (favorite !== undefined && favorite !== 'all' && favorite !== '') {
            const isFav = favorite === '1' || favorite === 'true' || favorite === 1 || favorite === true;
            whereClauses.push('is_favorite = ?');
            params.push(isFav ? 1 : 0);
        }

        const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

        // Total de registros que cumplen los filtros
        const [countRows] = await db.query(
            `SELECT COUNT(*) AS total FROM contacts ${whereSql}`,
            params
        );
        const total = countRows[0].total;
        const totalPages = Math.max(Math.ceil(total / limit), 1);

        // Registros paginados
        const [contacts] = await db.query(
            `SELECT * FROM contacts ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        res.json({
            data: contacts,
            pagination: {
                total,
                page,
                limit,
                totalPages,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1
            }
        });
    } catch (error) {
        next(error);
    }
});

// Ruta exclusiva para rol 'admin': resumen global del sistema
router.get('/admin/summary', authorizeRole('admin'), async (req, res, next) => {
    try {
        const [[userStats]] = await db.query('SELECT COUNT(*) AS totalUsers FROM users');
        const [[contactStats]] = await db.query(
            `SELECT 
                COUNT(*) AS totalContacts,
                SUM(CASE WHEN is_favorite = 1 THEN 1 ELSE 0 END) AS totalFavorites
             FROM contacts`
        );

        res.json({
            requestedBy: req.user.email,
            totalUsers: userStats.totalUsers,
            totalContacts: contactStats.totalContacts,
            totalFavorites: Number(contactStats.totalFavorites) || 0
        });
    } catch (error) {
        next(error);
    }
});

// 2. CREAR un nuevo contacto (CREATE)
router.post('/', validateCreateContact, async (req, res, next) => {
    const { name, email, phone, category, status } = req.body;
    try {
        const finalCategory = category || 'Personal';
        const finalStatus = status || 'Activo';

        const [result] = await db.query(
            'INSERT INTO contacts (user_id, name, email, phone, category, status) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, name.trim(), email.trim().toLowerCase(), phone.trim(), finalCategory, finalStatus]
        );

        res.status(201).json({
            id: result.insertId,
            user_id: req.user.id,
            name: name.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            category: finalCategory,
            status: finalStatus,
            is_favorite: 0
        });
    } catch (error) {
        next(error);
    }
});

// 3. ACTUALIZAR un contacto existente (UPDATE)
router.put('/:id', validateContactId, validateUpdateContact, async (req, res, next) => {
    const { id } = req.params;
    const { name, email, phone, category, status, is_favorite } = req.body;

    try {
        // Si es admin, puede actualizar cualquier contacto; si es user, solo los suyos
        const querySql = req.user.role === 'admin'
            ? `UPDATE contacts 
               SET name = COALESCE(?, name),
                   email = COALESCE(?, email),
                   phone = COALESCE(?, phone),
                   category = COALESCE(?, category),
                   status = COALESCE(?, status),
                   is_favorite = COALESCE(?, is_favorite)
               WHERE id = ?`
            : `UPDATE contacts 
               SET name = COALESCE(?, name),
                   email = COALESCE(?, email),
                   phone = COALESCE(?, phone),
                   category = COALESCE(?, category),
                   status = COALESCE(?, status),
                   is_favorite = COALESCE(?, is_favorite)
               WHERE id = ? AND user_id = ?`;

        const favValue = is_favorite === undefined ? null : (is_favorite ? 1 : 0);
        const queryParams = req.user.role === 'admin'
            ? [
                name ? name.trim() : null,
                email ? email.trim().toLowerCase() : null,
                phone ? phone.trim() : null,
                category || null,
                status || null,
                favValue,
                id
            ]
            : [
                name ? name.trim() : null,
                email ? email.trim().toLowerCase() : null,
                phone ? phone.trim() : null,
                category || null,
                status || null,
                favValue,
                id,
                req.user.id
            ];

        const [result] = await db.query(querySql, queryParams);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Contacto no encontrado o no autorizado' });
        }

        res.json({ message: 'Contacto actualizado correctamente' });
    } catch (error) {
        next(error);
    }
});

// 4. ELIMINAR un contacto (DELETE)
router.delete('/:id', validateContactId, async (req, res, next) => {
    const { id } = req.params;
    try {
        const querySql = req.user.role === 'admin'
            ? 'DELETE FROM contacts WHERE id = ?'
            : 'DELETE FROM contacts WHERE id = ? AND user_id = ?';
        const queryParams = req.user.role === 'admin' ? [id] : [id, req.user.id];

        const [result] = await db.query(querySql, queryParams);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Contacto no encontrado o no autorizado' });
        }

        res.json({ message: 'Contacto eliminado correctamente' });
    } catch (error) {
        next(error);
    }
});

module.exports = router;