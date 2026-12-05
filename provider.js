
async function loadProviderDashboard() {
    try {
        const response = await fetch("/api/me");

        if (!response.ok) {
            window.location.href = "login.html";
            return;
        }

        const data = await response.json();

        if (data.user.role !== "provider") {
            window.location.href = "login.html";
            return;
        }

        document.getElementById("providerName").textContent =
            data.user.fullname;

        document.getElementById("welcomeName").textContent =
            data.user.fullname;

        document.getElementById("approvalStatus").textContent =
            "Your provider account has been approved.";

        loadServiceInformation();
        loadProviderBookings();

    } catch (error) {
        console.error(error);
        alert("Unable to load your dashboard.");
    }
}


// Save service information
const providerForm = document.getElementById("providerForm");

providerForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const serviceName =
        document.getElementById("serviceName").value.trim();

    const experience =
        document.getElementById("experience").value;

    const serviceArea =
        document.getElementById("serviceArea").value.trim();

    const description =
        document.getElementById("serviceDescription").value.trim();

    try {
        const response = await fetch("/api/provider/services", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                serviceName,
                experience,
                serviceArea,
                description
            })
        });

        const data = await response.json();

        alert(data.message);

        if (response.ok) {
            loadServiceInformation();
            providerForm.reset();
        }

    } catch (error) {
        console.error(error);
        alert("Unable to save your service information.");
    }
});


// Load saved service information
async function loadServiceInformation() {
    try {
        const response = await fetch("/api/provider/services");

        if (!response.ok) return;

        const data = await response.json();
        const details = document.getElementById("providerDetails");

        if (!data.service) {
            details.innerHTML =
                "<p>No service information has been added yet.</p>";
            return;
        }

        const service = data.service;

        details.innerHTML = `
            <h3>${escapeHTML(service.service_name)}</h3>
            <p><strong>Experience:</strong> ${service.experience} years</p>
            <p><strong>Location:</strong> ${escapeHTML(service.service_area)}</p>
            <p><strong>Description:</strong> ${escapeHTML(service.description)}</p>
        `;

    } catch (error) {
        console.error(error);
    }
}


// Safely display information
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(character) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[character];
    });
}


// Accept or reject a booking
async function updateBookingStatus(bookingId, status) {
    const confirmAction = confirm(
        "Are you sure you want to " + status.toLowerCase() + " this booking?"
    );

    if (!confirmAction) return;

    try {
        const response = await fetch(
            `/api/provider/bookings/${bookingId}/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ status })
            }
        );

        const data = await response.json();

        alert(data.message);

        if (response.ok) {
            loadProviderBookings();
        }

    } catch (error) {
        console.error(error);
        alert("Unable to update booking status.");
    }
}


// Load customer bookings
async function loadProviderBookings() {
    const container = document.getElementById("providerBookings");

    try {
        const response = await fetch("/api/provider/bookings");

        if (!response.ok) {
            container.textContent = "Unable to load bookings.";
            return;
        }

        const data = await response.json();

        if (data.bookings.length === 0) {
            container.innerHTML = "<p>You have no customer bookings yet.</p>";
            return;
        }

        container.innerHTML = data.bookings.map(booking => `
            <div class="dashboard-card">
                <h3>${escapeHTML(booking.service_name)}</h3>

                <p><strong>Customer:</strong> ${escapeHTML(booking.customer_name)}</p>
                <p><strong>Phone:</strong> ${escapeHTML(booking.customer_phone)}</p>
                <p><strong>Date:</strong> ${escapeHTML(booking.booking_date)}</p>
                <p><strong>Time:</strong> ${escapeHTML(booking.booking_time)}</p>
                <p><strong>Description:</strong> ${escapeHTML(booking.description)}</p>
                <p><strong>Status:</strong> ${escapeHTML(booking.status)}</p>

                ${booking.status === "Pending" ? `
                    <button type="button" onclick="updateBookingStatus(${Number(booking.id)}, 'Accepted')">
                        Accept Booking
                    </button>

                    <button type="button" onclick="updateBookingStatus(${Number(booking.id)}, 'Rejected')">
                        Reject Booking
                    </button>
                ` : ""}
            </div>
        `).join("");

    } catch (error) {
        console.error(error);
        container.textContent = "Unable to connect to the server.";
    }
}


// Logout
document.getElementById("logoutBtn").addEventListener("click", async () => {
    try {
        const response = await fetch("/api/logout", {
            method: "POST"
        });

        if (response.ok) {
            window.location.href = "login.html";
        }
    } catch (error) {
        alert("Unable to log out.");
    }
});


// Load dashboard
loadProviderDashboard();

