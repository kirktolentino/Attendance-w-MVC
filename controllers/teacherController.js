const db = require('../config/database');
const bcrypt = require('bcrypt');

// Generate 4-digit session code
const generateSessionCode = () => {
    return Math.floor(1000 + Math.random() * 9000).toString();
};

// Teacher Dashboard
const dashboard = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const today = new Date().toISOString().split('T')[0];

        // Get teacher profile
        const [teachers] = await db.execute(
            'SELECT t.*, u.email FROM teachers t JOIN users u ON t.user_id = u.id WHERE t.id = ?',
            [teacherId]
        );
        const teacher = teachers[0];

        // Today's classes
        const [todayClasses] = await db.execute(
            `SELECT c.*, 
             (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = c.id) as student_count,
             (SELECT id FROM attendance_sessions s WHERE s.class_id = c.id AND s.session_date = ? AND s.status = 'active' LIMIT 1) as active_session_id,
             (SELECT session_code FROM attendance_sessions s WHERE s.class_id = c.id AND s.session_date = ? AND s.status = 'active' LIMIT 1) as session_code
             FROM classes c WHERE c.teacher_id = ?`,
            [today, today, teacherId]
        );

        // Active sessions
        const [activeSessions] = await db.execute(
            `SELECT s.*, c.class_name, c.subject_code,
             (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = s.id AND ar.status = 'present') as present_count,
             (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = s.id AND ar.status = 'late') as late_count,
             (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = c.id) as total_students
             FROM attendance_sessions s 
             JOIN classes c ON s.class_id = c.id
             WHERE s.teacher_id = ? AND s.status = 'active'`,
            [teacherId]
        );

        // Total students across all classes
        const [totalStudents] = await db.execute(
            `SELECT COUNT(DISTINCT e.student_id) as count 
             FROM enrollments e 
             JOIN classes c ON e.class_id = c.id 
             WHERE c.teacher_id = ?`,
            [teacherId]
        );

        // Recent attendance
        const [recentAttendance] = await db.execute(
            `SELECT ar.*, s.full_name as student_name, s.student_id as sid, c.class_name, ases.session_date
             FROM attendance_records ar
             JOIN students s ON ar.student_id = s.id
             JOIN classes c ON ar.class_id = c.id
             JOIN attendance_sessions ases ON ar.session_id = ases.id
             WHERE c.teacher_id = ?
             ORDER BY ar.recorded_at DESC LIMIT 10`,
            [teacherId]
        );

        const flash = req.session.flash || null;
        req.session.flash = null;

        res.render('teacher/dashboard', {
            title: 'Teacher Dashboard',
            teacher,
            todayClasses,
            activeSessions,
            totalStudents: totalStudents[0].count,
            recentAttendance,
            flash,
            user: req.session.user,
            today
        });
    } catch (error) {
        console.error('Teacher dashboard error:', error);
        res.render('teacher/dashboard', { 
            title: 'Teacher Dashboard', teacher: {}, todayClasses: [], 
            activeSessions: [], totalStudents: 0, recentAttendance: [], 
            flash: { type: 'error', message: 'Error loading dashboard.' },
            user: req.session.user, today: new Date().toISOString().split('T')[0]
        });
    }
};

// Manage Classes
const classes = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const [classList] = await db.execute(
            `SELECT c.*, 
             (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = c.id) as student_count,
             (SELECT COUNT(*) FROM attendance_sessions s WHERE s.class_id = c.id) as session_count
             FROM classes c WHERE c.teacher_id = ? ORDER BY c.created_at DESC`,
            [teacherId]
        );
        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('teacher/classes', { title: 'My Classes', classes: classList, flash, user: req.session.user });
    } catch (error) {
        console.error(error);
        res.render('teacher/classes', { title: 'My Classes', classes: [], flash: { type: 'error', message: 'Error loading classes.' }, user: req.session.user });
    }
};

// Add class
const addClass = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const { class_name, subject_code, description, schedule, room, checkin_deadline_time } = req.body;
        const deadlineTime = checkin_deadline_time || null;
        await db.execute(
            'INSERT INTO classes (teacher_id, class_name, subject_code, description, schedule, room, checkin_deadline_time) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [teacherId, class_name, subject_code, description, schedule, room, deadlineTime]
        );
        req.session.flash = { type: 'success', message: 'Class created successfully.' };
        res.redirect('/teacher/classes');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error creating class.' };
        res.redirect('/teacher/classes');
    }
};

// Edit class
const editClass = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const { class_id, class_name, subject_code, description, schedule, room, checkin_deadline_time } = req.body;
        const deadlineTime = checkin_deadline_time || null;

        const [cls] = await db.execute('SELECT id FROM classes WHERE id = ? AND teacher_id = ?', [class_id, teacherId]);
        if (cls.length === 0) {
            req.session.flash = { type: 'error', message: 'Class not found.' };
            return res.redirect('/teacher/classes');
        }

        await db.execute(
            'UPDATE classes SET class_name = ?, subject_code = ?, description = ?, schedule = ?, room = ?, checkin_deadline_time = ? WHERE id = ? AND teacher_id = ?',
            [class_name, subject_code, description, schedule, room, deadlineTime, class_id, teacherId]
        );
        req.session.flash = { type: 'success', message: 'Class updated successfully.' };
        res.redirect('/teacher/classes');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error updating class.' };
        res.redirect('/teacher/classes');
    }
};

// Delete class
const deleteClass = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const { class_id } = req.body;

        // Verify ownership
        const [cls] = await db.execute('SELECT id, class_name FROM classes WHERE id = ? AND teacher_id = ?', [class_id, teacherId]);
        if (cls.length === 0) {
            req.session.flash = { type: 'error', message: 'Class not found.' };
            return res.redirect('/teacher/classes');
        }

        // Cascade delete handled by FK constraints (enrollments, attendance_sessions, attendance_records)
        await db.execute('DELETE FROM classes WHERE id = ? AND teacher_id = ?', [class_id, teacherId]);
        req.session.flash = { type: 'success', message: `Class "${cls[0].class_name}" deleted successfully.` };
        res.redirect('/teacher/classes');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error deleting class.' };
        res.redirect('/teacher/classes');
    }
};

// View class students
const classStudents = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const classId = req.params.id;

        const [classInfo] = await db.execute(
            'SELECT * FROM classes WHERE id = ? AND teacher_id = ?',
            [classId, teacherId]
        );
        if (classInfo.length === 0) return res.redirect('/teacher/classes');

        const [students] = await db.execute(
            `SELECT s.*, u.email,
             (SELECT COUNT(*) FROM attendance_records ar JOIN attendance_sessions ases ON ar.session_id = ases.id WHERE ar.student_id = s.id AND ar.class_id = ? AND ar.status = 'present') as present_count,
             (SELECT COUNT(*) FROM attendance_records ar JOIN attendance_sessions ases ON ar.session_id = ases.id WHERE ar.student_id = s.id AND ar.class_id = ?) as total_count
             FROM enrollments e 
             JOIN students s ON e.student_id = s.id
             JOIN users u ON s.user_id = u.id
             WHERE e.class_id = ?
             ORDER BY s.full_name`,
            [classId, classId, classId]
        );

        // All students not enrolled (to add)
        const [availableStudents] = await db.execute(
            `SELECT s.*, u.email FROM students s 
             JOIN users u ON s.user_id = u.id
             WHERE s.id NOT IN (SELECT student_id FROM enrollments WHERE class_id = ?)
             ORDER BY s.full_name`,
            [classId]
        );

        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('teacher/class-students', { 
            title: classInfo[0].class_name, classInfo: classInfo[0], 
            students, availableStudents, flash, user: req.session.user 
        });
    } catch (error) {
        console.error(error);
        res.redirect('/teacher/classes');
    }
};

// Add student to class
const addStudentToClass = async (req, res) => {
    try {
        const { class_id, student_id } = req.body;
        await db.execute(
            'INSERT IGNORE INTO enrollments (student_id, class_id) VALUES (?, ?)',
            [student_id, class_id]
        );

        // Pre-populate attendance_records for all active sessions of this class
        const [sessions] = await db.execute(
            "SELECT id FROM attendance_sessions WHERE class_id = ? AND status = 'active'",
            [class_id]
        );
        for (const session of sessions) {
            await db.execute(
                'INSERT IGNORE INTO attendance_records (session_id, student_id, class_id, status) VALUES (?, ?, ?, "absent")',
                [session.id, student_id, class_id]
            );
        }

        req.session.flash = { type: 'success', message: 'Student added to class.' };
        res.redirect(`/teacher/classes/${class_id}/students`);
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error adding student.' };
        res.redirect(`/teacher/classes/${req.body.class_id}/students`);
    }
};

// Remove student from class
const removeStudentFromClass = async (req, res) => {
    try {
        const { class_id, student_id } = req.body;
        await db.execute('DELETE FROM enrollments WHERE student_id = ? AND class_id = ?', [student_id, class_id]);
        req.session.flash = { type: 'success', message: 'Student removed from class.' };
        res.redirect(`/teacher/classes/${class_id}/students`);
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error removing student.' };
        res.redirect(`/teacher/classes/${req.body.class_id}/students`);
    }
};

// Start attendance session
const startSession = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const { class_id } = req.body;
        const today = new Date().toISOString().split('T')[0];

        // Check if session already active for this class today
        const [existing] = await db.execute(
            "SELECT id FROM attendance_sessions WHERE class_id = ? AND session_date = ? AND status = 'active'",
            [class_id, today]
        );
        if (existing.length > 0) {
            req.session.flash = { type: 'error', message: 'An active session already exists for this class today.' };
            return res.redirect('/teacher/attendance');
        }

        // Get class deadline time setting (stored as HH:MM:SS e.g. "14:30:00")
        const [classRows] = await db.execute(
            'SELECT checkin_deadline_time FROM classes WHERE id = ?', [class_id]
        );
        const deadlineTime = classRows[0] && classRows[0].checkin_deadline_time; // e.g. "14:30:00"

        let deadlineStr = null;
        let deadlineLabel = 'No time limit';
        if (deadlineTime) {
            // Build a full datetime string: "YYYY-MM-DD HH:MM:SS"
            deadlineStr = today + ' ' + deadlineTime;
            // Format for flash message e.g. "2:30 PM"
            const [hh, mm] = deadlineTime.split(':');
            const h = parseInt(hh);
            const ampm = h >= 12 ? 'PM' : 'AM';
            const h12 = h % 12 || 12;
            deadlineLabel = `${h12}:${mm} ${ampm}`;
        }

        const sessionCode = generateSessionCode();
        const [result] = await db.execute(
            'INSERT INTO attendance_sessions (class_id, teacher_id, session_code, session_date, checkin_deadline) VALUES (?, ?, ?, ?, ?)',
            [class_id, teacherId, sessionCode, today, deadlineStr]
        );

        const sessionId = result.insertId;

        // Auto-create absence records for all enrolled students
        const [enrolled] = await db.execute(
            'SELECT student_id FROM enrollments WHERE class_id = ?', [class_id]
        );
        for (const e of enrolled) {
            await db.execute(
                'INSERT IGNORE INTO attendance_records (session_id, student_id, class_id, status) VALUES (?, ?, ?, "absent")',
                [sessionId, e.student_id, class_id]
            );
        }

        req.session.flash = { type: 'success', message: `Session started! Code: ${sessionCode}${deadlineTime ? ` — Check-in closes at ${deadlineLabel}` : ''}` };
        res.redirect(`/teacher/attendance/session/${sessionId}`);
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error starting session.' };
        res.redirect('/teacher/attendance');
    }
};

// View/manage attendance session
const viewSession = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const sessionId = req.params.id;

        const [sessions] = await db.execute(
            `SELECT s.*, c.class_name, c.subject_code 
             FROM attendance_sessions s 
             JOIN classes c ON s.class_id = c.id
             WHERE s.id = ? AND s.teacher_id = ?`,
            [sessionId, teacherId]
        );
        if (sessions.length === 0) return res.redirect('/teacher/attendance');

        const session = sessions[0];

        const [records] = await db.execute(
            `SELECT ar.*, st.full_name, st.student_id as sid, st.program, st.section
             FROM attendance_records ar
             JOIN students st ON ar.student_id = st.id
             WHERE ar.session_id = ?
             ORDER BY st.full_name`,
            [sessionId]
        );

        const stats = {
            present: records.filter(r => r.status === 'present').length,
            absent: records.filter(r => r.status === 'absent').length,
            late: records.filter(r => r.status === 'late').length,
            total: records.length
        };

        const flash = req.session.flash || null;
        req.session.flash = null;

        // checkin_deadline is stored as "YYYY-MM-DD HH:MM:SS" in local time.
        // new Date() without a Z suffix parses it as local time — exactly what we want.
        let deadlineMs = null;
        let startedMs  = null;
        if (session.checkin_deadline) {
            const raw = session.checkin_deadline;
            // MySQL returns either a Date object or string depending on driver version
            deadlineMs = (raw instanceof Date) ? raw.getTime() : new Date(String(raw).replace(' ', 'T')).getTime();
        }
        if (session.started_at) {
            const raw = session.started_at;
            startedMs = (raw instanceof Date) ? raw.getTime() : new Date(String(raw).replace(' ', 'T')).getTime();
        }

        res.render('teacher/session', { title: 'Attendance Session', session, records, stats, flash, user: req.session.user, deadlineMs, startedMs });
    } catch (error) {
        console.error(error);
        res.redirect('/teacher/attendance');
    }
};

// Update attendance status
const updateAttendance = async (req, res) => {
    try {
        const { record_id, status, session_id } = req.body;
        await db.execute(
            'UPDATE attendance_records SET status = ? WHERE id = ?',
            [status, record_id]
        );
        req.session.flash = { type: 'success', message: 'Attendance updated.' };
        res.redirect(`/teacher/attendance/session/${session_id}`);
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error updating attendance.' };
        res.redirect('/teacher/attendance');
    }
};

// End session
const endSession = async (req, res) => {
    try {
        const { session_id } = req.body;
        await db.execute(
            "UPDATE attendance_sessions SET status = 'ended', ended_at = NOW() WHERE id = ?",
            [session_id]
        );
        req.session.flash = { type: 'success', message: 'Attendance session ended.' };
        res.redirect('/teacher/attendance');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error ending session.' };
        res.redirect('/teacher/attendance');
    }
};

// Attendance management page
const attendance = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;
        const { date, class_id, search, status } = req.query;
        const today = new Date().toISOString().split('T')[0];

        // Get all teacher's classes for filter
        const [teacherClasses] = await db.execute(
            'SELECT * FROM classes WHERE teacher_id = ?', [teacherId]
        );

        // Active sessions
        const [activeSessions] = await db.execute(
            `SELECT s.*, c.class_name, c.subject_code,
             (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = s.id AND ar.status = 'present') as present_count,
             (SELECT COUNT(*) FROM enrollments e WHERE e.class_id = c.id) as total_students
             FROM attendance_sessions s 
             JOIN classes c ON s.class_id = c.id
             WHERE s.teacher_id = ? AND s.status = 'active'`,
            [teacherId]
        );

        // Build history query with filters
        let historyQuery = `
            SELECT ases.*, c.class_name, c.subject_code,
            (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = ases.id AND ar.status = 'present') as present_count,
            (SELECT COUNT(*) FROM attendance_records ar WHERE ar.session_id = ases.id) as total_count
            FROM attendance_sessions ases
            JOIN classes c ON ases.class_id = c.id
            WHERE ases.teacher_id = ?`;
        const params = [teacherId];

        if (date) { historyQuery += ' AND ases.session_date = ?'; params.push(date); }
        if (class_id) { historyQuery += ' AND ases.class_id = ?'; params.push(class_id); }

        historyQuery += " AND ases.status = 'ended' ORDER BY ases.session_date DESC, ases.started_at DESC LIMIT 20";

        const [sessionHistory] = await db.execute(historyQuery, params);

        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('teacher/attendance', { 
            title: 'Attendance Management', 
            teacherClasses, activeSessions, sessionHistory, 
            flash, user: req.session.user,
            filters: { date, class_id, search, status }
        });
    } catch (error) {
        console.error(error);
        res.render('teacher/attendance', { 
            title: 'Attendance Management', teacherClasses: [], 
            activeSessions: [], sessionHistory: [], 
            flash: { type: 'error', message: 'Error loading attendance.' },
            user: req.session.user, filters: {}
        });
    }
};

// Reports
const reports = async (req, res) => {
    try {
        const teacherId = req.session.user.profileId;

        const [teacherClasses] = await db.execute(
            'SELECT * FROM classes WHERE teacher_id = ?', [teacherId]
        );

        const { class_id } = req.query;
        let studentReport = [];

        if (class_id) {
            const [report] = await db.execute(
                `SELECT s.full_name, s.student_id as sid, s.program, s.section,
                 COUNT(ar.id) as total_sessions,
                 SUM(CASE WHEN ar.status = 'present' THEN 1 ELSE 0 END) as present_count,
                 SUM(CASE WHEN ar.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
                 SUM(CASE WHEN ar.status = 'late' THEN 1 ELSE 0 END) as late_count
                 FROM students s
                 JOIN enrollments e ON s.id = e.student_id
                 LEFT JOIN attendance_records ar ON s.id = ar.student_id AND ar.class_id = ?
                 WHERE e.class_id = ?
                 GROUP BY s.id
                 ORDER BY s.full_name`,
                [class_id, class_id]
            );
            studentReport = report;
        }

        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('teacher/reports', { 
            title: 'Reports', teacherClasses, studentReport, 
            selectedClass: class_id, flash, user: req.session.user 
        });
    } catch (error) {
        console.error(error);
        res.render('teacher/reports', { title: 'Reports', teacherClasses: [], studentReport: [], selectedClass: null, flash: null, user: req.session.user });
    }
};

// Profile
const profile = async (req, res) => {
    try {
        const [teachers] = await db.execute(
            'SELECT t.*, u.email FROM teachers t JOIN users u ON t.user_id = u.id WHERE t.id = ?',
            [req.session.user.profileId]
        );
        // Keep session avatar in sync
        if (teachers[0]) req.session.user.avatar = teachers[0].avatar || null;
        const flash = req.session.flash || null;
        req.session.flash = null;
        res.render('teacher/profile', { title: 'Profile', teacher: teachers[0], flash, user: req.session.user });
    } catch (error) {
        console.error(error);
        res.redirect('/teacher/dashboard');
    }
};

// Update profile
const updateProfile = async (req, res) => {
    try {
        const { full_name, employee_id, department, contact_number } = req.body;
        await db.execute(
            'UPDATE teachers SET full_name = ?, employee_id = ?, department = ?, contact_number = ? WHERE id = ?',
            [full_name, employee_id, department, contact_number, req.session.user.profileId]
        );
        req.session.user.name = full_name;
        req.session.flash = { type: 'success', message: 'Profile updated successfully.' };
        res.redirect('/teacher/profile');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error updating profile.' };
        res.redirect('/teacher/profile');
    }
};

// Change password
const changePassword = async (req, res) => {
    try {
        const { current_password, new_password, confirm_password } = req.body;
        if (new_password !== confirm_password) {
            req.session.flash = { type: 'error', message: 'New passwords do not match.' };
            return res.redirect('/teacher/profile');
        }
        const [users] = await db.execute('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
        const match = await bcrypt.compare(current_password, users[0].password);
        if (!match) {
            req.session.flash = { type: 'error', message: 'Current password is incorrect.' };
            return res.redirect('/teacher/profile');
        }
        const hashed = await bcrypt.hash(new_password, 10);
        await db.execute('UPDATE users SET password = ? WHERE id = ?', [hashed, req.session.user.id]);
        req.session.flash = { type: 'success', message: 'Password changed successfully.' };
        res.redirect('/teacher/profile');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error changing password.' };
        res.redirect('/teacher/profile');
    }
};

// Upload avatar
const uploadAvatar = async (req, res) => {
    try {
        if (!req.file) {
            req.session.flash = { type: 'error', message: 'No file uploaded or invalid file type.' };
            return res.redirect('/teacher/profile');
        }

        const fs = require('fs');
        const path = require('path');
        const avatarPath = '/uploads/avatars/' + req.file.filename;

        // Delete old avatar if it exists and isn't the default
        const [rows] = await db.execute('SELECT avatar FROM teachers WHERE id = ?', [req.session.user.profileId]);
        if (rows[0] && rows[0].avatar) {
            const oldPath = path.join(__dirname, '../public', rows[0].avatar);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }

        await db.execute('UPDATE teachers SET avatar = ? WHERE id = ?', [avatarPath, req.session.user.profileId]);
        req.session.user.avatar = avatarPath;
        req.session.flash = { type: 'success', message: 'Profile picture updated successfully.' };
        res.redirect('/teacher/profile');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error uploading profile picture.' };
        res.redirect('/teacher/profile');
    }
};

// Remove avatar
const removeAvatar = async (req, res) => {
    try {
        const fs = require('fs');
        const path = require('path');

        const [rows] = await db.execute('SELECT avatar FROM teachers WHERE id = ?', [req.session.user.profileId]);
        if (rows[0] && rows[0].avatar) {
            const oldPath = path.join(__dirname, '../public', rows[0].avatar);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }

        await db.execute('UPDATE teachers SET avatar = NULL WHERE id = ?', [req.session.user.profileId]);
        req.session.user.avatar = null;
        req.session.flash = { type: 'success', message: 'Profile picture removed.' };
        res.redirect('/teacher/profile');
    } catch (error) {
        console.error(error);
        req.session.flash = { type: 'error', message: 'Error removing profile picture.' };
        res.redirect('/teacher/profile');
    }
};

module.exports = { 
    dashboard, classes, addClass, editClass, deleteClass, classStudents, addStudentToClass, removeStudentFromClass,
    startSession, viewSession, updateAttendance, endSession, attendance, reports, 
    profile, updateProfile, changePassword, uploadAvatar, removeAvatar
};
