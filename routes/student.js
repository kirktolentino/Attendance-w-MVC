const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { isStudent } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(isStudent);

router.get('/dashboard', studentController.dashboard);
router.get('/classes', studentController.myClasses);
router.get('/checkin', studentController.checkIn);
router.post('/checkin', studentController.processCheckIn);
router.get('/records', studentController.records);
router.get('/profile', studentController.profile);
router.post('/profile/upload-avatar', upload.single('avatar'), studentController.uploadAvatar);
router.post('/profile/remove-avatar', studentController.removeAvatar);
router.post('/profile/update', studentController.updateProfile);
router.post('/profile/change-password', studentController.changePassword);

module.exports = router;
