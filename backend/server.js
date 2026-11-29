const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const contactsRoutes = require('./routes/contacts');
const currencyRoutes = require('./routes/currency');

const app = express();

// Middlewares globales
app.use(cors());
app.use(express.json());

// Servir archivos estáticos del frontend (ubicados un nivel arriba de /backend)
const frontendPath = path.join(__dirname, '..');
app.use(express.static(frontendPath));

// Definición de Rutas API
app.use('/api/auth', authRoutes);
app.use('/api/contacts', contactsRoutes);
app.use('/api/currency', currencyRoutes);

// Ruta principal para servir index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
});
app.use(notFoundHandler);
app.use(errorHandler);

// Middleware para manejo centralizado de errores 404
app.use((req, res) => {
    res.status(404).json({ message: 'Ruta no encontrada' });
});

// Middleware de manejo de errores generales
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        message: err.message || 'Ocurrió un error en el servidor'
    });
});

if (process.env.NODE_ENV !== 'production') {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
        console.log("🚀 Servidor ejecutándose en http://localhost:${PORT}");
    });
}

// Exporta la app para que Vercel la ejecute como función Serverless
module.exports = app;