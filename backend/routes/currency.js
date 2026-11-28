const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

const CURRENCY_CODE_REGEX = /^[A-Z]{3}$/;

// Protegida con JWT: GET /api/currency/convert?amount=100&from=USD&to=MXN
router.get('/convert', verifyToken, async (req, res, next) => {
    try {
        const amount = Number(req.query.amount ?? 1);
        const from = String(req.query.from || 'USD').trim().toUpperCase();
        const to = String(req.query.to || 'MXN').trim().toUpperCase();

        if (!Number.isFinite(amount) || amount <= 0) {
            return next(new AppError('El parámetro "amount" debe ser un número mayor que 0', 400));
        }

        if (!CURRENCY_CODE_REGEX.test(from) || !CURRENCY_CODE_REGEX.test(to)) {
            return next(new AppError('Los códigos de moneda "from" y "to" deben tener 3 letras (ej. USD, MXN, EUR)', 400));
        }

        if (from === to) {
            return res.json({
                amount,
                from,
                to,
                rate: 1,
                convertedAmount: amount,
                source: 'local'
            });
        }

        const url = `https://api.frankfurter.app/latest?amount=${encodeURIComponent(amount)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
        const response = await fetch(url, { signal: AbortSignal.timeout(5000) });

        if (!response.ok) {
            return next(new AppError('No se pudo obtener el tipo de cambio desde la API externa', 502));
        }

        const data = await response.json();
        const convertedAmount = data.rates?.[to];

        if (typeof convertedAmount !== 'number') {
            return next(new AppError(`No se encontró tasa de conversión para ${to}`, 400));
        }

        const rate = Number((convertedAmount / amount).toFixed(6));

        res.json({
            amount,
            from,
            to,
            rate,
            convertedAmount: Number(convertedAmount.toFixed(2)),
            date: data.date,
            source: 'frankfurter.app'
        });
    } catch (error) {
        if (error.name === 'TimeoutError' || error.name === 'AbortError') {
            return next(new AppError('Tiempo de espera agotado al consultar la API externa', 504));
        }
        next(error);
    }
});

module.exports = router;