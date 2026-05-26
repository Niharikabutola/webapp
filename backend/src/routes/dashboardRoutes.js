const express = require('express');
const router = express.Router();
const {
    getTeacherStats,
    getRecentActivity,
    getCourseAnalytics,
    getVideoLibrary,
    getTeacherStudents,
    getStudentStats,
    getTeacherAnalytics,
    getStudentProgress
} = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

router.get('/student/stats', protect, authorize('student'), getStudentStats);
router.get('/student/progress', protect, authorize('student'), getStudentProgress);
router.get('/stats', protect, authorize('teacher'), getTeacherStats);
router.get('/teacher/analytics', protect, authorize('teacher'), getTeacherAnalytics);
router.get('/activity', protect, authorize('teacher'), getRecentActivity);
router.get('/analytics/:id', protect, authorize('teacher'), getCourseAnalytics);
router.get('/videos', protect, authorize('teacher'), getVideoLibrary);
router.get('/students', protect, authorize('teacher'), getTeacherStudents);

module.exports = router;
