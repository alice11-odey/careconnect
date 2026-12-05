
async function loadCustomerDashboard() {
    try {
        const response = await fetch("/api/me");

        if (!response.ok) {
            window.location.href = "login.html";
            return;
        }

        const data = await response.json();

        if (data.user.role !== "customer") {
            window.location.href = "login.html";
            return;
        }

        document.getElementById("customerName").textContent =
            data.user.fullname;

        loadProviders();
        loadCustomerBookings();

    } catch (error) {
        console.error(error);
        alert("Unable to load your dashboard.");
    }
}


// Search for providers by service or location
async function searchServices() {
    const searchInput = document.getElementById("serviceSearch");
    const container = document.getElementById("providersList");

    const search = searchInput.value.trim().toLowerCase();

    if (!search) {
        alert("Please enter a service or location.");
        loadProviders();
        return;
    }

    container.textContent = "Searching for providers...";

    try {
        const response = await fetch("/api/providers");

        if (!response.ok) {
            container.textContent = "Unable to search providers.";
            return;
        }

        const data = await response.json();

        const results = data.providers.filter(provider => {
            const service = String(provider.service_name || "").toLowerCase();
            const location = String(provider.service_area || "").toLowerCase();

            return service.includes(search) || location.includes(search);
        });

        if (results.length === 0) {
            container.innerHTML =
                "<p>No approved providers found for your search.</p>";
            return;
        }

        displayProviders(results);

    } catch (error) {
        console.error(error);
        container.textContent = "Unable to connect to the server.";
    }
}


// Load all approved providers
async function loadProviders() {
    const container = document.getElementById("providersList");
   

    try {
        const response = await fetch("/api/providers");

        if (!response.ok) {
            container.textContent = "Unable to load providers.";
            return;
        }

        const data = await response.json();

        if (data.providers.length === 0) {
            container.textContent =
                "No approved service providers are available yet.";
            return;
        }

        displayProviders(data.providers);

    } catch (error) {
        console.error(error);
        container.textContent = "Unable to connect to the server.";
    }
}


// Display provider information
function displayProviders(providers) {
    const container = document.getElementById("providersList");

    container.innerHTML = providers.map(provider => `
        <div class="dashboard-card">
            <h3>${escapeHTML(provider.fullname)}</h3>
            <p><strong>Service:</strong> ${escapeHTML(provider.service_name)}</p>
            <p><strong>Experience:</strong> ${escapeHTML(provider.experience)} years</p>
            <p><strong>Location:</strong> ${escapeHTML(provider.service_area)}</p>
            <p><strong>About:</strong> ${escapeHTML(provider.description)}</p>
            <p><strong>Phone:</strong> ${escapeHTML(provider.phone)}</p>
            <a href="tel:${encodeURIComponent(provider.phone)}">
    Call Provider
</a>

<button onclick="openBookingForm(
    ${provider.id},
    '${escapeHTML(provider.service_name)}',
    '${escapeHTML(provider.fullname)}'
)">
    Book Now
</button>
        </div>
    `).join("");
}


// Protect displayed text
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// Customer logout
document.getElementById("logoutBtn").addEventListener("click", async () => {
    const response = await fetch("/api/logout", {
        method: "POST"
    });

    if (response.ok) {
        window.location.href = "login.html";
    }
});


// Load dashboard
loadCustomerDashboard();

// Open booking form
function openBookingForm(providerId, serviceName, providerName) {
    document.getElementById("bookingProviderId").value = providerId;

    document.getElementById("bookingService").value = serviceName;

    document.getElementById("selectedProvider").textContent =
        "You are booking: " + providerName;

    document.getElementById("bookingSection").style.display = "block";

    document.getElementById("bookingSection").scrollIntoView({
        behavior: "smooth"
    });
}

// Submit customer booking
document.getElementById("bookingForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const bookingData = {
        provider_id: document.getElementById("bookingProviderId").value,
        service_name: document.getElementById("bookingService").value,
        booking_date: document.getElementById("bookingDate").value,
        booking_time: document.getElementById("bookingTime").value,
        description: document.getElementById("bookingDescription").value
    };

    try {
        const response = await fetch("/api/bookings", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(bookingData)
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message || "Booking failed.");
            return;
        }

        alert("Your booking has been submitted successfully!");

        document.getElementById("bookingForm").reset();
        document.getElementById("bookingSection").style.display = "none";

    } catch (error) {
        console.error(error);
        alert("Unable to submit your booking.");
    }
});


// Load bookings made by the logged-in customer
async function loadCustomerBookings() {
    const container = document.getElementById("customerBookings");

    try {
        const response = await fetch("/api/customer/bookings");

        if (!response.ok) {
            container.textContent = "Unable to load your bookings.";
            return;
        }

        const data = await response.json();

        if (data.bookings.length === 0) {
            container.innerHTML = "<p>You have not made any bookings yet.</p>";
            return;
        }

        container.innerHTML = data.bookings.map(booking => `
            <div class="dashboard-card">
                <h3>${escapeHTML(booking.service_name)}</h3>

                <p><strong>Provider:</strong> ${escapeHTML(booking.provider_name)}</p>
                <p><strong>Phone:</strong> ${escapeHTML(booking.provider_phone)}</p>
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
