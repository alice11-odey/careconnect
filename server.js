
const express = require("express");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const db = require("./database");

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: process.env.SESSION_SECRET || "careconnect-development-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 1000 * 60 * 60 * 24
    }
}));

// Serve website files
app.use(express.static(__dirname));

// Homepage
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// Register account
app.post("/api/register", async (req, res) => {
    try {
        const { fullname, email, phone, password, role } = req.body;

        if (!fullname || !email || !phone || !password || !role) {
            return res.status(400).json({
                message: "Please complete all fields."
            });
        }

        if (!["customer", "provider"].includes(role)) {
            return res.status(400).json({
                message: "Invalid account type."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const existingUser = db.prepare(
            "SELECT id FROM users WHERE email = ?"
        ).get(cleanEmail);

        if (existingUser) {
            return res.status(409).json({
                message: "This email is already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        db.prepare(`
            INSERT INTO users (fullname, email, phone, password, role)
            VALUES (?, ?, ?, ?, ?)
        `).run(
            fullname.trim(),
            cleanEmail,
            phone.trim(),
            hashedPassword,
            role
        );

        res.status(201).json({
            message: role === "provider"
                ? "Registration successful! Your profile is awaiting administrator approval."
                : "Registration successful! You can now log in."
        });

    } catch (error) {
        console.error("Registration error:", error);

        res.status(500).json({
            message: "Something went wrong during registration."
        });
    }
});

// Login account
app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Please enter your email and password."
            });
        }

        const user = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        ).get(email.trim().toLowerCase());

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        if (user.role === "provider" && user.approved !== 1) {
            return res.status(403).json({
                message: "Your provider account is awaiting administrator approval."
            });
        }

        req.session.user = {
            id: user.id,
            fullname: user.fullname,
            email: user.email,
            role: user.role
        };

        res.json({
            message: "Login successful!",
            role: user.role
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            message: "Something went wrong during login."
        });
    }
});
// Get logged-in user details
app.get("/api/me", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            message: "Please log in first."
        });
    }

    res.json({
        user: req.session.user
    });
});


// Logout
app.post("/api/logout", (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                message: "Unable to log out."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            message: "Logged out successfully."
        });
    });
});


 // Save provider service information
app.post("/api/provider/services", (req, res) => {
    if (!req.session.user || req.session.user.role !== "provider") {
        return res.status(403).json({
            message: "Only logged-in providers can save service information."
        });
    }

    const {
        serviceName,
        experience,
        serviceArea,
        description
    } = req.body;

    if (!serviceName || experience === undefined ||
        !serviceArea || !description) {
        return res.status(400).json({
            message: "Please complete all service information fields."
        });
    }

    const years = Number(experience);

    if (!Number.isInteger(years) || years < 0) {
        return res.status(400).json({
            message: "Please enter a valid number of years."
        });
    }

    try {
        const provider = db.prepare(
            "SELECT approved FROM users WHERE id = ? AND role = 'provider'"
        ).get(req.session.user.id);

        if (!provider || provider.approved !== 1) {
            return res.status(403).json({
                message: "Your provider account has not been approved."
            });
        }

        db.prepare(`
            INSERT INTO provider_services
            (provider_id, service_name, experience, service_area, description)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(provider_id) DO UPDATE SET
                service_name = excluded.service_name,
                experience = excluded.experience,
                service_area = excluded.service_area,
                description = excluded.description
        `).run(
            req.session.user.id,
            serviceName.trim(),
            years,
            serviceArea.trim(),
            description.trim()
        );

        res.json({
            message: "Your service information has been saved successfully."
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to save service information."
        });
    }
});

// Get provider service information
app.get("/api/provider/services", (req, res) => {
    if (!req.session.user || req.session.user.role !== "provider") {
        return res.status(403).json({
            message: "Access denied."
        });
    }

    const service = db.prepare(
        "SELECT service_name, experience, service_area, description FROM provider_services WHERE provider_id = ?"
    ).get(req.session.user.id);

    res.json({ service: service || null });
});


// Administrator login
app.post("/api/admin/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Please enter your email and password."
            });
        }

        const admin = db.prepare(
            "SELECT * FROM admins WHERE email = ?"
        ).get(email.trim().toLowerCase());

        if (!admin) {
            return res.status(401).json({
                message: "Invalid administrator email or password."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            admin.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid administrator email or password."
            });
        }

        req.session.regenerate((error) => {
            if (error) {
                return res.status(500).json({
                    message: "Unable to start administrator session."
                });
            }

            req.session.user = {
                id: admin.id,
                fullname: admin.fullname,
                email: admin.email,
                role: "admin"
            };

            res.json({
                message: "Administrator login successful!"
            });
        });

    } catch (error) {
        console.error("Admin login error:", error);

        res.status(500).json({
            message: "Something went wrong during administrator login."
        });
    }
});


 // Protect administrator operations
function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== "admin") {
        return res.status(403).json({
            message: "Administrator access required."
        });
    }

    next();
}

// Get dashboard statistics
app.get("/api/admin/stats", requireAdmin, (req, res) => {
    const totalUsers = db.prepare(
        "SELECT COUNT(*) AS count FROM users"
    ).get().count;

    const totalCustomers = db.prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'customer'"
    ).get().count;

    const totalProviders = db.prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'provider'"
    ).get().count;

    const pendingProviders = db.prepare(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'provider' AND approved = 0"
    ).get().count;

    res.json({
        totalUsers,
        totalCustomers,
        totalProviders,
        pendingProviders
    });
});
// Get registered users
app.get("/api/admin/users", requireAdmin, (req, res) => {
    const users = db.prepare(`
        SELECT id, fullname, email, phone, role, approved, created_at
        FROM users
        ORDER BY created_at DESC
    `).all();

    res.json({ users });
});


// Get all customer bookings (Admin only)
app.get("/api/admin/bookings", requireAdmin, (req, res) => {

    try {
        const bookings = db.prepare(`
            SELECT
                bookings.id,
                bookings.service_name,
                bookings.booking_date,
                bookings.booking_time,
                bookings.description,
                bookings.status,
                customer.fullname AS customer_name,
                customer.phone AS customer_phone,
                provider.fullname AS provider_name,
                provider.phone AS provider_phone
            FROM bookings
            JOIN users AS customer
                ON bookings.customer_id = customer.id
            JOIN users AS provider
                ON bookings.provider_id = provider.id
            ORDER BY bookings.created_at DESC
        `).all();

        res.json({ bookings });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to load all bookings."
        });
    }
});

// Get providers awaiting approval
app.get("/api/admin/providers/pending", requireAdmin, (req, res) => {
    const providers = db.prepare(`
        SELECT id, fullname, email, phone, created_at
        FROM users
        WHERE role = 'provider' AND approved = 0
        ORDER BY created_at DESC
    `).all();

    res.json({ providers });
});

// Approve a provider
app.patch("/api/admin/providers/:id/approve", requireAdmin, (req, res) => {
    const result = db.prepare(`
        UPDATE users
        SET approved = 1
        WHERE id = ? AND role = 'provider' AND approved = 0
    `).run(Number(req.params.id));

    if (result.changes === 0) {
        return res.status(404).json({
            message: "Pending provider not found."
        });
    }

    res.json({
        message: "Provider approved successfully."
    });
});

// Reject a provider
app.patch("/api/admin/providers/:id/reject", requireAdmin, (req, res) => {
    const result = db.prepare(`
        UPDATE users
        SET approved = 2
        WHERE id = ? AND role = 'provider' AND approved = 0
    `).run(Number(req.params.id));

    if (result.changes === 0) {
        return res.status(404).json({
            message: "Pending provider not found."
        });
    }

    res.json({
        message: "Provider rejected successfully."
    });
});

// Get currently logged-in user
app.get("/api/me", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            message: "Please log in first."
        });
    }

    res.json({
        user: req.session.user
    });
});

// Logout user
app.post("/api/logout", (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                message: "Unable to log out."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            message: "Logged out successfully."
        });
    });
});

// Get bookings belonging to the logged-in provider
app.get("/api/provider/bookings", (req, res) => {

    if (!req.session.user || req.session.user.role !== "provider") {
        return res.status(403).json({
            message: "Access denied."
        });
    }

    try {
        const bookings = db.prepare(`
            SELECT
                bookings.id,
                bookings.service_name,
                bookings.booking_date,
                bookings.booking_time,
                bookings.description,
                bookings.status,
                users.fullname AS customer_name,
                users.phone AS customer_phone
            FROM bookings
            JOIN users ON bookings.customer_id = users.id
            WHERE bookings.provider_id = ?
            ORDER BY bookings.created_at DESC
        `).all(req.session.user.id);

        res.json({ bookings });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to load bookings."
        });
    }
});
 // Display approved service providers to customers
app.get("/api/providers", (req, res) => {
    try {
        const providers = db.prepare(`
            SELECT
                users.id,
                users.fullname,
                users.phone,
                provider_services.service_name,
                provider_services.experience,
                provider_services.service_area,
                provider_services.description
            FROM users
            INNER JOIN provider_services
                ON users.id = provider_services.provider_id
            WHERE users.role = 'provider'
            AND users.approved = 1
            ORDER BY users.created_at DESC
        `).all();

        res.json({ providers });

    } catch (error) {
        console.error("Error loading providers:", error);

        res.status(500).json({
            message: "Unable to load service providers."
        });
    }
});

// Customer creates a booking
app.post("/api/bookings", (req, res) => {
    if (!req.session.user || req.session.user.role !== "customer") {
        return res.status(401).json({
            message: "Please log in as a customer."
        });
    }

    const {
        provider_id,
        service_name,
        booking_date,
        booking_time,
        description
    } = req.body;

    if (!provider_id || !service_name || !booking_date || !booking_time) {
        return res.status(400).json({
            message: "Please complete all required booking fields."
        });
    }

    try {
        const provider = db.prepare(`
            SELECT id FROM users
            WHERE id = ? AND role = 'provider' AND approved = 1
        `).get(provider_id);

        if (!provider) {
            return res.status(404).json({
                message: "Provider not found or not approved."
            });
        }

        const result = db.prepare(`
            INSERT INTO bookings (
                customer_id,
                provider_id,
                service_name,
                booking_date,
                booking_time,
                description
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            req.session.user.id,
            provider_id,
            service_name,
            booking_date,
            booking_time,
            description || ""
        );

        res.status(201).json({
            message: "Booking submitted successfully!",
            bookingId: result.lastInsertRowid
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to create booking."
        });
    }
});// Customer creates a booking
app.post("/api/bookings", (req, res) => {
    if (!req.session.user || req.session.user.role !== "customer") {
        return res.status(401).json({
            message: "Please log in as a customer."
        });
    }

    const {
        provider_id,
        service_name,
        booking_date,
        booking_time,
        description
    } = req.body;

    if (!provider_id || !service_name || !booking_date || !booking_time) {
        return res.status(400).json({
            message: "Please complete all required booking fields."
        });
    }

    try {
        const provider = db.prepare(`
            SELECT id FROM users
            WHERE id = ? AND role = 'provider' AND approved = 1
        `).get(provider_id);

        if (!provider) {
            return res.status(404).json({
                message: "Provider not found or not approved."
            });
        }

        const result = db.prepare(`
            INSERT INTO bookings (
                customer_id,
                provider_id,
                service_name,
                booking_date,
                booking_time,
                description
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            req.session.user.id,
            provider_id,
            service_name,
            booking_date,
            booking_time,
            description || ""
        );

        res.status(201).json({
            message: "Booking submitted successfully!",
            bookingId: result.lastInsertRowid
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to create booking."
        });
    }
});
// Test backend
app.get("/api/test", (req, res) => {
    res.json({
        message: "CareConnect backend is working successfully!"
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`CareConnect running at http://localhost:${PORT}`);
});


// Get bookings belonging to the logged-in provider
app.get("/api/provider/bookings", (req, res) => {

    if (!req.session.user || req.session.user.role !== "provider") {
        return res.status(403).json({
            message: "Access denied."
        });
    }

    try {
        const bookings = db.prepare(`
            SELECT
                bookings.id,
                bookings.service_name,
                bookings.booking_date,
                bookings.booking_time,
                bookings.description,
                bookings.status,
                users.fullname AS customer_name,
                users.phone AS customer_phone
            FROM bookings
            JOIN users ON bookings.customer_id = users.id
            WHERE bookings.provider_id = ?
            ORDER BY bookings.created_at DESC
        `).all(req.session.user.id);

        res.json({ bookings });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to load bookings."
        });
    }
});
// Provider accepts or rejects a booking
app.patch("/api/provider/bookings/:id/status", (req, res) => {

    if (!req.session.user || req.session.user.role !== "provider") {
        return res.status(403).json({
            message: "Access denied."
        });
    }

    const { status } = req.body;
    const bookingId = req.params.id;

    if (!["Accepted", "Rejected"].includes(status)) {
        return res.status(400).json({
            message: "Invalid booking status."
        });
    }

    try {
        const result = db.prepare(`
            UPDATE bookings
            SET status = ?
            WHERE id = ? AND provider_id = ? AND status = 'Pending'
        `).run(status, bookingId, req.session.user.id);

        if (result.changes === 0) {
            return res.status(404).json({
                message: "Booking not found or already processed."
            });
        }

        res.json({
            message: "Booking " + status.toLowerCase() + " successfully."
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to update booking."
        });
    }
});



 // Get bookings belonging to the logged-in customer
app.get("/api/customer/bookings", (req, res) => {

    if (!req.session.user || req.session.user.role !== "customer") {
        return res.status(403).json({
            message: "Access denied."
        });
    }

    try {
        const bookings = db.prepare(`
            SELECT
                bookings.id,
                bookings.service_name,
                bookings.booking_date,
                bookings.booking_time,
                bookings.description,
                bookings.status,
                users.fullname AS provider_name,
                users.phone AS provider_phone
            FROM bookings
            JOIN users ON bookings.provider_id = users.id
            WHERE bookings.customer_id = ?
            ORDER BY bookings.created_at DESC
        `).all(req.session.user.id);

        res.json({ bookings });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to load your bookings."
        });
    }
});
