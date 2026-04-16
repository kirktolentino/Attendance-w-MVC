const db = require('../config/database');
const bcrypt = require('bcrypt');

// Student Dashboard
const dashboard = async (req, res) => {
    try {
        const studentId = req.session.user.profileId;
        const today = new Date().toISOString().split('T')[0];

        // Get student profile
        const [students] = await db.execute(
            'SELECT s.*, u.email FROM students s JOIN users u ON s.user_id = u.id WHERE s.id = ?',
            [studentId]
        );
        const student = students[0];

        // Today's classes
        const [todayClasses] = await db.execute(
            `SELECT c.*, t.full_name as teacher_name,
             (SELECT ases.id FROM attendance_sessions ases WHERE ases.class_id = c.id AND ases.session_date = ? AND ases.status = 'active' LIMIT 1) as active_session_id,
             (SELECT ar.status FROM attendance_records ar JOIN attendance_sessions ases ON ar.session_id = ases.id WHERE ar.student_id = ? AND ases.class_id = c.id AND ases.session_date = ? LIMIT 1) as today_status
             FROM enrollments e
             JOIN classes c ON e.class_id = c.id
             JOIN teachers t ON c.teacher_id = t.id
             WHERE e.student_id = ?`,
            [today, studentId, today, studentId]
        );

        // Attendance summary
        const [summary] = await db.execute(
            `SELECT 
             COUNT(*) as total,
             SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
             SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count,
             SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_count
             FROM attendance_records WHERE student_id = ?`,
            [studentId]
        );

        // Recent records
        const [recentRecords] = await db.execute(
            `SELECT ar.*, c.class_name, c.subject_code, t.full_name as teacher_name, ases.session_date
             FROM attendance_records ar
             JOIN classes c ON ar.class_id = c.id
             JOIN teachers t ON c.teacher_id = t.id
             JOIN attendance_sessions ases ON ar.session_id = ases.id
             WHERE ar.student_id = ?
             ORDER BY ases.session_date DESC, ar.recorded_at DESC LIMIT 5`,
            [studentId]
        );

        const stats = summary[0];
        // Late counts as present for rate calculation
        const attendanceRate = stats.total > 0
            ? Math.round(((parseInt(stats.present_count) + parseInt(stats.late_count)) / stats.total) * 100)
            : 0;

        // Per-class attendance rates
        const [classRates] = await db.execute(
            `SELECT c.id, c.class_name, c.subject_code,
             COUNT(ar.id) as total,
             SUM(CASE WHEN ar.status = 'present' OR ar.status = 'late' THEN 1 ELSE 0 END) as attended,
             SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) as present_count,
             SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
             SUM(CASE WHEN ar.status = 'late' THEN 1 ELSE 0 END) as late_count
             FROM classes c
             JOIN enrollments e ON c.id = e.class_id
             LEFT JOIN attendance_records ar ON ar.class_id = c.id AND ar.student_id = ?
             WHERE e.student_id = ?
             GROUP BY c.id ORDER BY c.class_name`,
            [studentId, studentId]
        );

        const flash = req.session.flash || null;
        req.session.flash = null;

        res.render('student/dashboard', {
            title: 'Student Dashboard',
            student, todayClasses, stats, attendanceRate, recentRecords,
            classRates, flash, user: req.session.user, today
        });
    } catch (error) {
        console.error('Student dashboard error:', error);
        res.render('student/dashboard', {
            title: 'Student Dashboard', student: {}, todayClasses: [],
            stats: {}, attendanceRate: 0, recentRecords: [], classRates: [],
            flash: { type: 'error', message: 'Error loading dashboard.' },
            user: req.session.user, today: new Date().toISOString().split('T')[0]
        });
    }
};

// My Classes page
const myClasses = async (req, res) => {
    try {
        const studentId = req.session.user.profileId;

        const [classes] = await db.execute(
            `SELECT c.*, t.full_name as teacher_name,
             COUNT(DISTINCT ar.session_id) as total_sessions,
             SUM(CASE WHEN ar.status = 'present' OR ar.status = 'late' THEN 1 ELSE 0 END) as attended,
             SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) as present_count,
             SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
             SUM(CASE WHEN ar.status = 'late' THEN 1 ELSE 0 END) as late_count
             FROM classes c
             JOIN enrollments e ON c.id = e.class_id
             JOIN teachers t ON c.teacher_id = t.id
             LEFT JOIN attendance_records ar ON ar.class_id = c.id AND ar.student_id = ?
             WHERE e.student_id = ?
             GROUP BY c.id
             ORDER BY c.class_name`,
            [studentId, studentId]
        );

        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('student/classes', { title: 'My Classes', classes, flash, user: req.session.user });
    } catch (error) {
        console.error(error);
        res.redirect('/student/dashboard');
    }
};

// Check-in page
const checkIn = async (req, res) => {
    try {
        const studentId = req.session.user.profileId;
        const today = new Date().toISOString().split('T')[0];

        // Get active sessions the student is enrolled in
        const [activeSessions] = await db.execute(
            `SELECT ases.id as session_id, ases.checkin_deadline, ases.started_at, c.class_name
             FROM attendance_sessions ases
             JOIN classes c ON ases.class_id = c.id
             JOIN enrollments e ON e.class_id = c.id
             WHERE ases.status = 'active'
               AND ases.session_date = ?
               AND e.student_id = ?
             ORDER BY ases.started_at DESC`,
            [today, studentId]
        );

        // Pre-compute ms timestamps — treat stored datetimes as local time (no UTC conversion)
        const sessionsWithMs = activeSessions.map(s => {
            let deadlineMs = null;
            let startedMs  = null;
            if (s.checkin_deadline) {
                const raw = s.checkin_deadline;
                deadlineMs = (raw instanceof Date) ? raw.getTime() : new Date(String(raw).replace(' ', 'T')).getTime();
            }
            if (s.started_at) {
                const raw = s.started_at;
                startedMs = (raw instanceof Date) ? raw.getTime() : new Date(String(raw).replace(' ', 'T')).getTime();
            }
            return { ...s, deadlineMs, startedMs };
        });

        // Today's completed check-ins for this student
        const [todayCheckIns] = await db.execute(
            `SELECT ar.status, ar.check_in_time, c.class_name, c.subject_code, ases.checkin_deadline
             FROM attendance_records ar
             JOIN attendance_sessions ases ON ar.session_id = ases.id
             JOIN classes c ON ar.class_id = c.id
             WHERE ar.student_id = ? AND ases.session_date = ?
             ORDER BY ar.check_in_time DESC`,
            [studentId, today]
        );

        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('student/checkin', { title: 'Check-In', flash, user: req.session.user, activeSessions: sessionsWithMs, todayCheckIns });
    } catch (error) {
        console.error(error);
        res.redirect('/student/dashboard');
    }
};

// Process check-in
const processCheckIn = async (req, res) => {
    try {
        const studentId = req.session.user.profileId;
        const { session_code } = req.body;
        const today = new Date().toISOString().split('T')[0];

        if (!session_code || session_code.length !== 4) {
            req.session.flash = { type: 'error', message: 'Please enter a valid 4-digit session code.' };
            return res.redirect('/student/checkin');
        }

        // Find active session with this code
        const [sessions] = await db.execute(
            "SELECT s.*, c.class_name FROM attendance_sessions s JOIN classes c ON s.class_id = c.id WHERE s.session_code = ? AND s.session_date = ? AND s.status = 'active'",
            [session_code, today]
        );

        if (sessions.length === 0) {
            req.session.flash = { type: 'error', message: 'Invalid or expired session code. Please check with your teacher.' };
            return res.redirect('/student/checkin');
        }

        const session = sessions[0];

        // Check if student is enrolled
        const [enrolled] = await db.execute(
            'SELECT id FROM enrollments WHERE student_id = ? AND class_id = ?',
            [studentId, session.class_id]
        );
        if (enrolled.length === 0) {
            req.session.flash = { type: 'error', message: 'You are not enrolled in this class.' };
            return res.redirect('/student/checkin');
        }

        // Determine on-time vs late based on checkin_deadline
        const now = new Date();
        let status = 'present';
        let lateMsg = '';
        if (session.checkin_deadline) {
            const raw = session.checkin_deadline;
            const deadline = (raw instanceof Date) ? raw : new Date(String(raw).replace(' ', 'T'));
            if (now > deadline) {
                status = 'late';
                lateMsg = ' (marked Late — check-in window has closed)';
            }
        }

        // Check if already checked in as present
        const [existing] = await db.execute(
            "SELECT id, status FROM attendance_records WHERE session_id = ? AND student_id = ?",
            [session.id, studentId]
        );

        if (existing.length > 0 && existing[0].status === 'present') {
            req.session.flash = { type: 'info', message: `You are already marked Present for ${session.class_name}.` };
            return res.redirect('/student/checkin');
        }

        if (existing.length > 0) {
            await db.execute(
                'UPDATE attendance_records SET status = ?, check_in_time = NOW() WHERE id = ?',
                [status, existing[0].id]
            );
        } else {
            await db.execute(
                'INSERT INTO attendance_records (session_id, student_id, class_id, status, check_in_time) VALUES (?, ?, ?, ?, NOW())',
                [session.id, studentId, session.class_id, status]
            );
        }

        const icon = status === 'present' ? '✓' : '⏰';
        req.session.flash = { type: status === 'present' ? 'success' : 'info', message: `${icon} Attendance Recorded for ${session.class_name}${lateMsg}.` };
        res.redirect('/student/checkin');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error recording attendance. Please try again.' };
        res.redirect('/student/checkin');
    }
};

// View attendance records
const records = async (req, res) => {
    try {
        const studentId = req.session.user.profileId;
        const { class_id, status, search } = req.query;

        // Get student's classes
        const [myClasses] = await db.execute(
            `SELECT c.* FROM classes c JOIN enrollments e ON c.id = e.class_id WHERE e.student_id = ?`,
            [studentId]
        );

        let query = `
            SELECT ar.*, c.class_name, c.subject_code, t.full_name as teacher_name, ases.session_date, ases.session_code
            FROM attendance_records ar
            JOIN classes c ON ar.class_id = c.id
            JOIN teachers t ON c.teacher_id = t.id
            JOIN attendance_sessions ases ON ar.session_id = ases.id
            WHERE ar.student_id = ?`;
        const params = [studentId];

        if (class_id) { query += ' AND ar.class_id = ?'; params.push(class_id); }
        if (status) { query += ' AND ar.status = ?'; params.push(status); }
        if (search) { query += ' AND (c.class_name LIKE ? OR c.subject_code LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
        query += ' ORDER BY ases.session_date DESC LIMIT 100';

        const [attendanceRecords] = await db.execute(query, params);

        // Stats
        const [stats] = await db.execute(
            `SELECT 
             COUNT(*) as total,
             SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
             SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count,
             SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_count
             FROM attendance_records WHERE student_id = ?`,
            [studentId]
        );

        const s = stats[0];
        const attendanceRate = s.total > 0
            ? Math.round(((parseInt(s.present_count) + parseInt(s.late_count)) / s.total) * 100)
            : 0;

        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('student/records', {
            title: 'My Attendance', myClasses, attendanceRecords, stats: s, attendanceRate,
            flash, user: req.session.user, filters: { class_id, status, search }
        });
    } catch (error) {
        console.error(error);
        res.redirect('/student/dashboard');
    }
};

// Profile
const profile = async (req, res) => {
    try {
        const [students] = await db.execute(
            'SELECT s.*, u.email FROM students s JOIN users u ON s.user_id = u.id WHERE s.id = ?',
            [req.session.user.profileId]
        );
        // Keep session avatar in sync
        if (students[0]) req.session.user.avatar = students[0].avatar || null;
        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('student/profile', { title: 'My Profile', student: students[0], flash, user: req.session.user });
    } catch (error) {
        console.error(error);
        res.redirect('/student/dashboard');
    }
};

// Update profile
const updateProfile = async (req, res) => {
    try {
        const { full_name, student_id, program, year_level, section, contact_number } = req.body;
        await db.execute(
            'UPDATE students SET full_name = ?, student_id = ?, program = ?, year_level = ?, section = ?, contact_number = ? WHERE id = ?',
            [full_name, student_id, program, year_level, section, contact_number, req.session.user.profileId]
        );
        req.session.user.name = full_name;
        req.session.flash = { type: 'success', message: 'Profile updated successfully.' };
        res.redirect('/student/profile');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error updating profile.' };
        res.redirect('/student/profile');
    }
};

// Change password
const changePassword = async (req, res) => {
    try {
        const { current_password, new_password, confirm_password } = req.body;
        if (new_password !== confirm_password) {
            req.session.flash = { type: 'error', message: 'New passwords do not match.' };
            return res.redirect('/student/profile');
        }
        const [users] = await db.execute('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
        const match = await bcrypt.compare(current_password, users[0].password);
        if (!match) {
            req.session.flash = { type: 'error', message: 'Current password is incorrect.' };
            return res.redirect('/student/profile');
        }
        const hashed = await bcrypt.hash(new_password, 10);
        await db.execute('UPDATE users SET password = ? WHERE id = ?', [hashed, req.session.user.id]);
        req.session.flash = { type: 'success', message: 'Password changed successfully.' };
        res.redirect('/student/profile');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error changing password.' };
        res.redirect('/student/profile');
    }
};

// Upload avatar
const uploadAvatar = async (req, res) => {
    try {
        if (!req.file) {
            req.session.flash = { type: 'error', message: 'No file uploaded or invalid file type.' };
            return res.redirect('/student/profile');
        }

        const fs = require('fs');
        const path = require('path');
        const avatarPath = '/uploads/avatars/' + req.file.filename;

        // Delete old avatar if exists
        const [rows] = await db.execute('SELECT avatar FROM students WHERE id = ?', [req.session.user.profileId]);
        if (rows[0] && rows[0].avatar) {
            const oldPath = path.join(__dirname, '../public', rows[0].avatar);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }

        await db.execute('UPDATE students SET avatar = ? WHERE id = ?', [avatarPath, req.session.user.profileId]);
        req.session.user.avatar = avatarPath;
        req.session.flash = { type: 'success', message: 'Profile picture updated successfully.' };
        res.redirect('/student/profile');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error uploading profile picture.' };
        res.redirect('/student/profile');
    }
};

// Remove avatar
const removeAvatar = async (req, res) => {
    try {
        const fs = require('fs');
        const path = require('path');

        const [rows] = await db.execute('SELECT avatar FROM students WHERE id = ?', [req.session.user.profileId]);
        if (rows[0] && rows[0].avatar) {
            const oldPath = path.join(__dirname, '../public', rows[0].avatar);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }

        await db.execute('UPDATE students SET avatar = NULL WHERE id = ?', [req.session.user.profileId]);
        req.session.user.avatar = null;
        req.session.flash = { type: 'success', message: 'Profile picture removed.' };
        res.redirect('/student/profile');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error removing profile picture.' };
        res.redirect('/student/profile');
    }
};

module.exports = { dashboard, myClasses, checkIn, processCheckIn, records, profile, updateProfile, changePassword, uploadAvatar, removeAvatar };