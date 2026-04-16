const express = require('express');
const router = express.Router();
const teacherController = require('../controllers/teacherController');
const { isTeacher } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(isTeacher);

router.get('/dashboard', teacherController.dashboard);
router.get('/classes', teacherController.classes);
router.post('/classes/add', teacherController.addClass);
router.post('/classes/edit', teacherController.editClass);
router.post('/classes/delete', teacherController.deleteClass);
router.get('/classes/:id/students', teacherController.classStudents);
router.post('/classes/add-student', teacherController.addStudentToClass);
router.post('/classes/remove-student', teacherController.removeStudentFromClass);
router.get('/attendance', teacherController.attendance);
router.post('/attendance/start-session', teacherController.startSession);
router.get('/attendance/session/:id', teacherController.viewSession);
router.post('/attendance/update', teacherController.updateAttendance);
router.post('/attendance/end-session', teacherController.endSession);
router.get('/reports', teacherController.reports);
router.get('/profile', teacherController.profile);
router.post('/profile/upload-avatar', upload.single('avatar'), teacherController.uploadAvatar);
router.post('/profile/remove-avatar', teacherController.removeAvatar);
router.post('/profile/update', teacherController.updateProfile);
router.post('/profile/change-password', teacherController.changePassword);

module.exports = router;
