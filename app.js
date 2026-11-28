const API_URL = '/api';

let allContacts = [];
let currentPage = 1;
const pageLimit = 5;
let contactToDeleteId = null;

let paginationInfo = {
    total: 0,
    page: 1,
    limit: pageLimit,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false
};

/* ==========================================
   1. ESTADO DE AUTENTICACIÓN Y ROUTER SPA
   ========================================== */
function getAuthSession() {
    const token = localStorage.getItem('token');
    const userName = localStorage.getItem('userName') || 'Usuario';
    const userEmail = localStorage.getItem('userEmail') || '';
    const userRole = localStorage.getItem('userRole') || 'user';
    return { token, userName, userEmail, userRole };
}

function clearAuthSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userRole');
}

const routes = {
    login: {
        elementId: 'loginSection',
        requiresAuth: false,
        guestOnly: true
    },
    register: {
        elementId: 'registerSection',
        requiresAuth: false,
        guestOnly: true
    },
    dashboard: {
        elementId: 'dashboardSection',
        requiresAuth: true,
        guestOnly: false,
        onEnter: () => {
            setupUserInfo();
            loadContacts(currentPage || 1);
            if (getAuthSession().userRole === 'admin') {
                loadAdminSummary();
            }
        }
    }
};

function getCurrentRouteName() {
    const cleanHash = (window.location.hash || '#login').replace(/^#\/?/, '').toLowerCase();
    return routes[cleanHash] ? cleanHash : 'login';
}

function navigateTo(routeName) {
    const targetRoute = routes[routeName] ? routeName : 'login';
    const desiredHash = `#${targetRoute}`;

    if (window.location.hash !== desiredHash) {
        window.location.hash = desiredHash;
    } else {
        router();
    }
}

function router() {
    const { token } = getAuthSession();
    let activeRouteName = getCurrentRouteName();
    let routeConfig = routes[activeRouteName];

    if (routeConfig.requiresAuth && !token) {
        activeRouteName = 'login';
        routeConfig = routes.login;
        if (window.location.hash !== '#login') {
            window.location.hash = '#login';
            return;
        }
    }

    if (routeConfig.guestOnly && token) {
        activeRouteName = 'dashboard';
        routeConfig = routes.dashboard;
        if (window.location.hash !== '#dashboard') {
            window.location.hash = '#dashboard';
            return;
        }
    }

    Object.entries(routes).forEach(([name, cfg]) => {
        const el = document.getElementById(cfg.elementId);
        if (el) {
            el.classList.toggle('active', name === activeRouteName);
        }
    });

    if (typeof routeConfig.onEnter === 'function') {
        routeConfig.onEnter();
    }
}

function setupUserInfo() {
    const { userName, userRole } = getAuthSession();
    const nameEl = document.getElementById('userName');
    const avatarEl = document.getElementById('userAvatar');
    const roleBadgeEl = document.getElementById('userRoleBadge');
    const adminScopeContainer = document.getElementById('adminScopeContainer');

    if (nameEl) nameEl.textContent = userName;
    if (avatarEl) avatarEl.textContent = userName.charAt(0).toUpperCase();
    if (roleBadgeEl) {
        roleBadgeEl.textContent = userRole.toUpperCase();
        roleBadgeEl.classList.toggle('badge-admin', userRole === 'admin');
    }
    if (adminScopeContainer) {
        adminScopeContainer.style.display = userRole === 'admin' ? 'inline-flex' : 'none';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

    initEventListeners();
    window.addEventListener('hashchange', router);
    router();
});

/* ==========================================
   2. EVENT LISTENERS
   ========================================== */
function initEventListeners() {
    document.getElementById('showRegisterLink')?.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo('register');
    });

    document.getElementById('showLoginLink')?.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo('login');
    });

    document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        await handleLogin(email, password);
    });

    document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('regName').value;
        const apellido_paterno = document.getElementById('regApellidoPaterno').value;
        const apellido_materno = document.getElementById('regApellidoMaterno').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        await handleRegister(name, apellido_paterno, apellido_materno, email, password);
    });

    document.getElementById('logoutBtn')?.addEventListener('click', () => {
        clearAuthSession();
        allContacts = [];
        currentPage = 1;
        navigateTo('login');
        showToast('Sesión cerrada correctamente', 'success');
    });

    document.getElementById('addContactBtn')?.addEventListener('click', () => {
        openContactModal();
    });

    document.querySelectorAll('.close-modal, #cancelDeleteBtn').forEach(el => {
        el.addEventListener('click', () => {
            closeAllModals();
        });
    });

    document.getElementById('contactForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await handleSaveContact();
    });

    document.getElementById('confirmDeleteBtn')?.addEventListener('click', async () => {
        if (contactToDeleteId) {
            await handleDeleteContact(contactToDeleteId);
        }
    });

    document.getElementById('searchInput')?.addEventListener('input', () => loadContacts(1));
    document.getElementById('categoryFilter')?.addEventListener('change', () => loadContacts(1));
    document.getElementById('adminScopeToggle')?.addEventListener('change', () => loadContacts(1));

    document.getElementById('convertCurrencyBtn')?.addEventListener('click', async () => {
        const amount = document.getElementById('currencyAmount')?.value || 100;
        const from = document.getElementById('currencyFrom')?.value || 'USD';
        const to = document.getElementById('currencyTo')?.value || 'MXN';
        await convertCurrency(amount, from, to);
    });
}

/* ==========================================
   3. AUTENTICACIÓN
   ========================================== */
async function handleLogin(email, password) {
    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();

        if (!res.ok) throw new Error(data.message || 'Error al iniciar sesión');

        localStorage.setItem('token', data.token);
        localStorage.setItem('userName', data.user.name);
        localStorage.setItem('userEmail', data.user.email);
        localStorage.setItem('userRole', data.user.role || 'user');

        currentPage = 1;
        navigateTo('dashboard');
        showToast('¡Bienvenido de nuevo!', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function handleRegister(name, apellido_paterno, apellido_materno, email, password) {
    try {
        const res = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                apellido_paterno,
                apellido_materno,
                email,
                password
            })
        });
        const data = await res.json();

        if (!res.ok) {
            const detailMsg = Array.isArray(data.errors) ? data.errors.join(' | ') : data.message;
            throw new Error(detailMsg || 'Error en el registro');
        }

        showToast('¡Registro exitoso! Ahora inicia sesión.', 'success');
        navigateTo('login');
        document.getElementById('registerForm')?.reset();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function handleUnauthorized() {
    clearAuthSession();
    navigateTo('login');
    showToast('Sesión expirada o no autorizada. Inicia sesión nuevamente.', 'error');
}

/* ==========================================
   4. CRUD, FILTROS Y PAGINACIÓN
   ========================================== */
async function loadContacts(page = 1) {
    currentPage = page;
    try {
        const { token, userRole } = getAuthSession();
        if (!token) return;

        const searchTerm = document.getElementById('searchInput')?.value.trim() || '';
        const categoryFilter = document.getElementById('categoryFilter')?.value || 'all';
        const isAdminScopeAll = userRole === 'admin' && document.getElementById('adminScopeToggle')?.checked;

        const params = new URLSearchParams({
            page: String(currentPage),
            limit: String(pageLimit)
        });

        if (searchTerm) params.set('search', searchTerm);
        if (categoryFilter && categoryFilter !== 'all') params.set('category', categoryFilter);
        if (isAdminScopeAll) params.set('scope', 'all');

        const res = await fetch(`${API_URL}/contacts?${params.toString()}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.status === 401 || res.status === 403) {
            handleUnauthorized();
            return;
        }

        const payload = await res.json();
        if (!res.ok) throw new Error(payload.message || 'Error al cargar contactos');

        allContacts = Array.isArray(payload) ? payload : (payload.data || []);
        paginationInfo = payload.pagination || {
            total: allContacts.length,
            page: 1,
            limit: pageLimit,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false
        };

        renderTable(allContacts);
        renderPaginationControls();
        updateStats();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function loadAdminSummary() {
    try {
        const { token, userRole } = getAuthSession();
        if (userRole !== 'admin' || !token) return;

        const res = await fetch(`${API_URL}/contacts/admin/summary`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) return;
        const summary = await res.json();
        const summaryEl = document.getElementById('adminSummaryText');
        if (summaryEl) {
            summaryEl.textContent = `Global Admin — Usuarios: ${summary.totalUsers} | Contactos: ${summary.totalContacts} | Favoritos: ${summary.totalFavorites}`;
        }
    } catch (error) {
        console.error('Error al cargar resumen admin:', error);
    }
}

async function handleSaveContact() {
    const id = document.getElementById('contactId').value;
    const contactData = {
        name: document.getElementById('contactName').value,
        email: document.getElementById('contactEmail').value,
        phone: document.getElementById('contactPhone').value,
        category: document.getElementById('contactCategory').value,
        status: document.getElementById('contactStatus').value
    };

    const { token } = getAuthSession();
    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API_URL}/contacts/${id}` : `${API_URL}/contacts`;

    try {
        const res = await fetch(url, {
            method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(contactData)
        });

        if (res.status === 401 || res.status === 403) {
            handleUnauthorized();
            return;
        }

        const data = await res.json();
        if (!res.ok) {
            const detailMsg = Array.isArray(data.errors) ? data.errors.join(' | ') : data.message;
            throw new Error(detailMsg || 'Error al guardar el contacto');
        }

        closeAllModals();
        await loadContacts(id ? currentPage : 1);
        showToast(id ? 'Contacto actualizado con éxito' : 'Contacto creado con éxito', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function handleDeleteContact(id) {
    const { token } = getAuthSession();
    try {
        const res = await fetch(`${API_URL}/contacts/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.status === 401 || res.status === 403) {
            handleUnauthorized();
            return;
        }

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Error al eliminar');

        closeAllModals();
        const nextPage = allContacts.length === 1 && currentPage > 1 ? currentPage - 1 : currentPage;
        await loadContacts(nextPage);
        showToast('Contacto eliminado correctamente', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function toggleFavorite(id, currentFavoriteState) {
    const contact = allContacts.find(c => c.id === id);
    if (!contact) return;

    const { token } = getAuthSession();
    try {
        const res = await fetch(`${API_URL}/contacts/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                name: contact.name,
                email: contact.email,
                phone: contact.phone,
                category: contact.category,
                status: contact.status,
                is_favorite: currentFavoriteState ? 0 : 1
            })
        });

        if (res.status === 401 || res.status === 403) {
            handleUnauthorized();
            return;
        }

        if (!res.ok) throw new Error('Error al actualizar favorito');
        await loadContacts(currentPage);
    } catch (error) {
        showToast(error.message, 'error');
    }
}

/* ==========================================
   5. RENDERIZADO Y PAGINACIÓN
   ========================================== */
function renderTable(contacts) {
    const tbody = document.getElementById('contactsTableBody');
    const emptyState = document.getElementById('emptyState');
    tbody.innerHTML = '';

    if (contacts.length === 0) {
        emptyState?.classList.remove('hidden');
        return;
    }

    emptyState?.classList.add('hidden');

    contacts.forEach(contact => {
        const initial = contact.name.charAt(0).toUpperCase();
        const isFav = contact.is_favorite === 1 || contact.is_favorite === true;
        const statusClass = contact.status === 'Activo' ? 'badge-active' : 'badge-inactive';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="contact-cell">
                    <button class="btn-star ${isFav ? 'active' : ''}" onclick="toggleFavorite(${contact.id}, ${isFav})" title="Favorito">
                        <i data-lucide="star"></i>
                    </button>
                    <div class="contact-avatar">${initial}</div>
                    <div>
                        <div class="contact-name">${contact.name}</div>
                        <div class="contact-email">${contact.email}</div>
                    </div>
                </div>
            </td>
            <td>${contact.phone}</td>
            <td><span class="badge badge-tag">${contact.category}</span></td>
            <td><span class="badge ${statusClass}">${contact.status}</span></td>
            <td class="text-right">
                <div class="actions-cell">
                    <button class="btn btn-icon btn-secondary" onclick="openContactModal(${contact.id})" title="Editar">
                        <i data-lucide="edit-3"></i>
                    </button>
                    <button class="btn btn-icon btn-danger" onclick="openDeleteModal(${contact.id})" title="Eliminar">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

function renderPaginationControls() {
    const pageInfoEl = document.getElementById('pageInfo');
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');

    if (pageInfoEl) {
        pageInfoEl.textContent = `Página ${paginationInfo.page} de ${paginationInfo.totalPages} (${paginationInfo.total} contactos)`;
    }
    if (prevBtn) {
        prevBtn.disabled = !paginationInfo.hasPrevPage;
        prevBtn.onclick = () => {
            if (paginationInfo.hasPrevPage) loadContacts(paginationInfo.page - 1);
        };
    }
    if (nextBtn) {
        nextBtn.disabled = !paginationInfo.hasNextPage;
        nextBtn.onclick = () => {
            if (paginationInfo.hasNextPage) loadContacts(paginationInfo.page + 1);
        };
    }
}

function updateStats() {
    const total = paginationInfo.total ?? allContacts.length;
    const favorites = allContacts.filter(c => c.is_favorite === 1 || c.is_favorite === true).length;
    const workOrClients = allContacts.filter(c => c.category === 'Trabajo' || c.category === 'Cliente').length;

    const totalEl = document.getElementById('totalCount');
    const favEl = document.getElementById('favCount');
    const workEl = document.getElementById('workCount');

    if (totalEl) totalEl.textContent = total;
    if (favEl) favEl.textContent = favorites;
    if (workEl) workEl.textContent = workOrClients;
}

/* ==========================================
   6. API EXTERNA (CONVERSIÓN DE MONEDA)
   ========================================== */
async function convertCurrency(amount = 100, from = 'USD', to = 'MXN') {
    try {
        const { token } = getAuthSession();
        const params = new URLSearchParams({
            amount: String(amount),
            from: from.toUpperCase(),
            to: to.toUpperCase()
        });

        const res = await fetch(`${API_URL}/currency/convert?${params.toString()}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.status === 401 || res.status === 403) {
            handleUnauthorized();
            return;
        }

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Error al convertir moneda');

        const resultText = `${data.amount} ${data.from} = ${data.convertedAmount} ${data.to} (tasa: ${data.rate})`;
        const resultEl = document.getElementById('currencyResult');
        if (resultEl) resultEl.textContent = resultText;
        showToast(resultText, 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

/* ==========================================
   7. MODALES Y NOTIFICACIONES TOAST
   ========================================== */
function openContactModal(id = null) {
    const modal = document.getElementById('contactModal');
    const form = document.getElementById('contactForm');
    const title = document.getElementById('modalTitle');

    form?.reset();
    document.getElementById('contactId').value = '';

    if (id) {
        title.textContent = 'Editar Contacto';
        const contact = allContacts.find(c => c.id === id);
        if (contact) {
            document.getElementById('contactId').value = contact.id;
            document.getElementById('contactName').value = contact.name;
            document.getElementById('contactEmail').value = contact.email;
            document.getElementById('contactPhone').value = contact.phone;
            document.getElementById('contactCategory').value = contact.category;
            document.getElementById('contactStatus').value = contact.status;
        }
    } else {
        title.textContent = 'Nuevo Contacto';
    }

    modal?.classList.add('active');
}

function openDeleteModal(id) {
    contactToDeleteId = id;
    document.getElementById('deleteModal')?.classList.add('active');
}

function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(modal => {
        modal.classList.remove('active');
    });
    contactToDeleteId = null;
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    if (!toast || !toastMessage) return;

    toastMessage.textContent = message;
    toast.style.background = type === 'success' ? '#0f172a' : '#dc2626';
    toast.classList.add('active');

    setTimeout(() => {
        toast.classList.remove('active');
    }, 3000);
}