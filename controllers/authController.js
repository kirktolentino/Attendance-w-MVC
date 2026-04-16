const bcrypt = require('bcrypt');
const db = require('../config/database');

// Show login page
const showLogin = (req, res) => {
    const flash = req.session.flash || null;
    req.session.flash = null;
    res.render('auth/login', { flash, title: 'Login' });
};

// Show register page
const showRegister = (req, res) => {
    const flash = req.session.flash || null;
    req.session.flash = null;
    res.render('auth/register', { flash, title: 'Register' });
};

// Handle registration
const register = async (req, res) => {
    try {
        const { email, password, confirm_password, role } = req.body;

        if (!email || !password || !role) {
            req.session.flash = { type: 'error', message: 'All fields are required.' };
            return res.redirect('/auth/register');
        }

        if (password !== confirm_password) {
            req.session.flash = { type: 'error', message: 'Passwords do not match.' };
            return res.redirect('/auth/register');
        }

        if (password.length < 6) {
            req.session.flash = { type: 'error', message: 'Password must be at least 6 characters.' };
            return res.redirect('/auth/register');
        }

        // Check if email exists
        const [existingUsers] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUsers.length > 0) {
            req.session.flash = { type: 'error', message: 'Email already registered.' };
            return res.redirect('/auth/register');
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert user
        const [result] = await db.execute(
            'INSERT INTO users (email, password, role) VALUES (?, ?, ?)',
            [email, hashedPassword, role]
        );

        const userId = result.insertId;

        // Create profile placeholder
        if (role === 'teacher') {
            await db.execute(
                'INSERT INTO teachers (user_id, full_name) VALUES (?, ?)',
                [userId, 'New Teacher']
            );
        } else if (role === 'student') {
            await db.execute(
                'INSERT INTO students (user_id, full_name) VALUES (?, ?)',
                [userId, 'New Student']
            );
        }

        req.session.flash = { type: 'success', message: 'Account created successfully. Please login.' };
        res.redirect('/auth/login');

    } catch (error) {
        console.error('Register error:', error);
        req.session.flash = { type: 'error', message: 'Registration failed. Please try again.' };
        res.redirect('/auth/register');
    }
};

// Handle login
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            req.session.flash = { type: 'error', message: 'Email and password are required.' };
            return res.redirect('/auth/login');
        }

        const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            req.session.flash = { type: 'error', message: 'Invalid email or password.' };
            return res.redirect('/auth/login');
        }

        const user = users[0];
        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
            req.session.flash = { type: 'error', message: 'Invalid email or password.' };
            return res.redirect('/auth/login');
        }

        // Get profile info
        let profile = null;
        if (user.role === 'teacher') {
            const [teachers] = await db.execute('SELECT * FROM teachers WHERE user_id = ?', [user.id]);
            profile = teachers[0];
        } else if (user.role === 'student') {
            const [students] = await db.execute('SELECT * FROM students WHERE user_id = ?', [user.id]);
            profile = students[0];
        }

        req.session.user = {
            id: user.id,
            email: user.email,
            role: user.role,
            profileId: profile ? profile.id : null,
            name: profile ? profile.full_name : user.email,
            avatar: profile ? (profile.avatar || null) : null,
            profileComplete: profile ? (profile.full_name !== 'New Teacher' && profile.full_name !== 'New Student') : false
        };

        if (user.role === 'teacher') {
            res.redirect('/teacher/dashboard');
        } else {
            res.redirect('/student/dashboard');
        }

    } catch (error) {
        console.error('Login error:', error);
        req.session.flash = { type: 'error', message: 'Login failed. Please try again.' };
        res.redirect('/auth/login');
    }
};

// Handle logout
const logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) console.error('Logout error:', err);
        res.redirect('/auth/login');
    });
};

module.exports = { showLogin, showRegister, register, login, logout };
