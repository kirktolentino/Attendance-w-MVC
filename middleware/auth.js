// Middleware to check if user is authenticated
const isAuthenticated = (req, res, next) => {
    if (req.session && req.session.user) {
        return next();
    }
    req.session.flash = { type: 'error', message: 'Please login to continue.' };
    res.redirect('/auth/login');
};

// Middleware to check if user is a teacher
const isTeacher = (req, res, next) => {
    if (req.session && req.session.user && req.session.user.role === 'teacher') {
        return next();
    }
    res.redirect('/auth/login');
};

// Middleware to check if user is a student
const isStudent = (req, res, next) => {
    if (req.session && req.session.user && req.session.user.role === 'student') {
        return next();
    }
    res.redirect('/auth/login');
};

// Middleware to redirect if already logged in
const redirectIfLoggedIn = (req, res, next) => {
    if (req.session && req.session.user) {
        if (req.session.user.role === 'teacher') return res.redirect('/teacher/dashboard');
        if (req.session.user.role === 'student') return res.redirect('/student/dashboard');
    }
    return next();
};

module.exports = { isAuthenticated, isTeacher, isStudent, redirectIfLoggedIn };
