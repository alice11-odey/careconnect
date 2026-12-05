
async function loadAdminDashboard() {
    try {
        const response = await fetch("/api/me");

        if (!response.ok) {
            window.location.href = "admin-login.html";
            return;
        }

        const data = await response.json();

        if (data.user.role !== "admin") {
            window.location.href = "admin-login.html";
            return;
        }

        loadStatistics();
        loadPendingProviders();
        loadUsers();
        loadAllBookings();

    } catch (error) {
        console.error(error);
        alert("Unable to load administrator dashboard.");
    }
}


// Load dashboard statistics
async function loadStatistics() {
    const response = await fetch("/api/admin/stats");

    if (!response.ok) return;

    const data = await response.json();

    document.getElementById("totalUsers").textContent =
        data.totalUsers;

    document.getElementById("totalCustomers").textContent =
       data.totalCustomers;

    document.getElementById("totalProviders").textContent =
        data.totalProviders;

    document.getElementById("pendingProviders").textContent =
        data.pendingProviders;
}


// Load providers awaiting approval
async function loadPendingProviders() {
    const response = await fetch("/api/admin/providers/pending");

    if (!response.ok) return;

    const data = await response.json();
    const container = document.getElementById("pendingList");

    if (data.providers.length === 0) {
        container.innerHTML = "<p>No pending provider applications.</p>";
        return;
    }

    container.innerHTML = data.providers.map(provider => `
        <div class="dashboard-card">
            <h3>${escapeHTML(provider.fullname)}</h3>
            <p>Email: ${escapeHTML(provider.email)}</p>
            <p>Phone: ${escapeHTML(provider.phone)}</p>

            <button onclick="approveProvider(${provider.id})">
                Approve
            </button>

            <button onclick="rejectProvider(${provider.id})">
                Reject
            </button>
        </div>
    `).join("");
}


// Approve provider
async function approveProvider(id) {
    const response = await fetch(`/api/admin/providers/${id}/approve`, {
        method: "PATCH"
    });

    const data = await response.json();

    alert(data.message);

    if (response.ok) {
        loadPendingProviders();
        loadStatistics();
        loadUsers();
    }
}


// Reject provider
async function rejectProvider(id) {
    const confirmed = confirm("Are you sure you want to reject this provider?");

    if (!confirmed) return;

    const response = await fetch(`/api/admin/providers/${id}/reject`, {
        method: "PATCH"
    });

    const data = await response.json();

    alert(data.message);

    if (response.ok) {
        loadPendingProviders();
        loadStatistics();
        loadUsers();
    }
}


// Load registered users
async function loadUsers() {
    const response = await fetch("/api/admin/users");

    if (!response.ok) return;

    const data = await response.json();
    const container = document.getElementById("usersList");

    if (data.users.length === 0) {
        container.innerHTML = "<p>No registered users yet.</p>";
        return;
    }

    container.innerHTML = data.users.map(user => `
        <div class="dashboard-card">
            <h3>${escapeHTML(user.fullname)}</h3>
            <p>Email: ${escapeHTML(user.email)}</p>
            <p>Phone: ${escapeHTML(user.phone)}</p>
            <p>Role: ${escapeHTML(user.role)}</p>
            <p>Status: ${
                user.role === "provider"
                    ? (user.approved === 1 ? "Approved" :
                       user.approved === 2 ? "Rejected" : "Pending")
                    : "Active"
            }</p>
        </div>
    `).join("");
}


// Load all customer bookings
async function loadAllBookings() {
    const container = document.getElementById("allBookings");

    try {
        const response = await fetch("/api/admin/bookings");

        if (!response.ok) {
            container.textContent = "Unable to load customer bookings.";
            return;
        }

        const data = await response.json();

        if (data.bookings.length === 0) {
            container.innerHTML = "<p>No customer bookings yet.</p>";
            return;
        }

        container.innerHTML = data.bookings.map(booking => `
            <div class="dashboard-card">
                <h3>${escapeHTML(booking.service_name)}</h3>

                <p><strong>Customer:</strong> ${escapeHTML(booking.customer_name)}</p>
                <p><strong>Customer Phone:</strong> ${escapeHTML(booking.customer_phone)}</p>

                <p><strong>Provider:</strong> ${escapeHTML(booking.provider_name)}</p>
                <p><strong>Provider Phone:</strong> ${escapeHTML(booking.provider_phone)}</p>

                <p><strong>Date:</strong> ${escapeHTML(booking.booking_date)}</p>
                <p><strong>Time:</strong> ${escapeHTML(booking.booking_time)}</p>
                <p><strong>Description:</strong> ${escapeHTML(booking.description)}</p>
                <p><strong>Status:</strong> ${escapeHTML(booking.status)}</p>
            </div>
        `).join("");

    } catch (error) {
        console.error(error);
        container.textContent = "Unable to connect to the server.";
    }
}


// Safely display text
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// Admin logout
const logoutButton = document.getElementById("logoutBtn");

if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
        const response = await fetch("/api/logout", {
            method: "POST"
        });

        if (response.ok) {
            window.location.href = "admin-login.html";
        }
    });
}


// Start dashboard
if (document.getElementById("totalUsers")) {
    loadAdminDashboard();
}



// Administrator login
const adminLoginForm = document.getElementById("adminLoginForm");

if (adminLoginForm) {
    adminLoginForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const email = document.getElementById("adminEmail").value.trim();
        const password = document.getElementById("adminPassword").value;
        const message = document.getElementById("adminMessage");

        try {
            const response = await fetch("/api/admin/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();
            message.textContent = data.message;

            if (response.ok) {
                window.location.href = "admin-dashboard.html";
            }

        } catch (error) {
            message.textContent = "Unable to connect to the server.";
        }
    });
}

