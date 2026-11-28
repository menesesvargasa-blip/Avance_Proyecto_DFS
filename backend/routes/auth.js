const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { validateRegister, validateLogin } = require('../middleware/validate');

router.post('/register', validateRegister, async (req, res, next) => {
    const { name, apellido_paterno, apellido_materno, email, password } = req.body;
    try {
        const normalizedEmail = email.trim().toLowerCase();
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [normalizedEmail]);

        if (existing.length > 0) {
            return res.status(400).json({ message: 'El correo ya está registrado' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const defaultRole = 'user';
        const cleanApellidoPaterno = apellido_paterno.trim();
        const cleanApellidoMaterno = (apellido_materno || '').trim();

        const [result] = await db.query(
            'INSERT INTO users (name, apellido_paterno, apellido_materno, email, password, role) VALUES (?, ?, ?, ?, ?, ?)',
            [name.trim(), cleanApellidoPaterno, cleanApellidoMaterno, normalizedEmail, hashedPassword, defaultRole]
        );

        res.status(201).json({
            message: 'Usuario registrado con éxito',
            userId: result.insertId,
            role: defaultRole
        });
    } catch (error) {
        next(error);
    }
});

// Login de Usuario
router.post('/login', validateLogin, async (req, res, next) => {
    const { email, password } = req.body;
    try {
        const normalizedEmail = email.trim().toLowerCase();
        const [users] = await db.query(
            'SELECT id, name, email, password, role FROM users WHERE email = ?',
            [normalizedEmail]
        );

        if (users.length === 0) {
            return res.status(404).json({ message: 'Usuario no encontrado' });
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Contraseña incorrecta' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, name: user.name, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
        );

        res.json({
            message: 'Inicio de sesión exitoso',
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;