
const readline = require("readline");
const bcrypt = require("bcryptjs");
const db = require("./database");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise(resolve => {
        rl.question(question, resolve);
    });
}

async function createAdmin() {
    try {
        console.log("\n=== CareConnect Admin Account ===\n");

        const fullname = (await ask("Enter admin full name: ")).trim();
        const email = (await ask("Enter admin email: ")).trim().toLowerCase();
        const password = await ask("Create admin password (minimum 8 characters): ");

        if (!fullname || !email || password.length < 8) {
            console.log("Please provide valid details and a password of at least 8 characters.");
            return;
        }

        const existingAdmin = db.prepare(
            "SELECT id FROM admins WHERE email = ?"
        ).get(email);

        if (existingAdmin) {
            console.log("An administrator with this email already exists.");
            return;
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        db.prepare(`
            INSERT INTO admins (fullname, email, password)
            VALUES (?, ?, ?)
        `).run(fullname, email, hashedPassword);

        console.log("\nAdministrator account created successfully!");

    } catch (error) {
        console.error("Error creating administrator:", error.message);
    } finally {
        rl.close();
        db.close();
    }
}

createAdmin();
