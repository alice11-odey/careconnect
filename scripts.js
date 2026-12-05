
// CareConnect JavaScript

// Smooth navigation
document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', function(event) {
        const target = document.querySelector(this.getAttribute('href'));

        if (target) {
            event.preventDefault();
            target.scrollIntoView({
                behavior: 'smooth'
            });
        }
    });
});

// Get Started button
document.querySelector('.register-btn').addEventListener('click', function(event) {
    event.preventDefault();
    alert('Welcome to CareConnect! Registration will be available soon.');
});

// Login button
document.querySelector('.login-btn').addEventListener('click', function(event) {
    event.preventDefault();
    alert('Welcome back! Login will be available soon.');
});

// Become a Provider button
document.querySelector('.secondary-btn').addEventListener('click', function(event) {
    event.preventDefault();
    alert('Thank you for your interest in becoming a CareConnect provider!');
});

// Find Care Provider button
document.querySelector('.primary-btn').addEventListener('click', function(event) {
    event.preventDefault();

    document.querySelector('#providers').scrollIntoView({
        behavior: 'smooth'
    });
});

console.log('CareConnect website loaded successfully!');
