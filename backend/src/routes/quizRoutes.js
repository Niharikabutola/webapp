const express = require('express');
const router = express.Router();
const {
    createQuiz,
    generateQuizPreview,
    getQuizzes,
    getStudentQuizzes,
    getQuizById,
    getQuizForStudent,
    updateQuiz,
    deleteQuiz,
    submitQuiz,
    getTeacherQuizzes
} = require('../controllers/quizController');
const { protect, authorize } = require('../middleware/auth');

router.post('/', protect, authorize('teacher', 'admin'), createQuiz);
router.post('/generate', protect, authorize('teacher', 'admin'), generateQuizPreview);
router.get('/teacher', protect, authorize('teacher', 'admin'), getTeacherQuizzes);
router.get('/student', protect, authorize('student'), getStudentQuizzes);
router.get('/', getQuizzes);
router.get('/:id/take', protect, authorize('student'), getQuizForStudent);
router.post('/:id/submit', protect, authorize('student'), submitQuiz);
router.get('/:id', getQuizById);
router.put('/:id', protect, authorize('teacher', 'admin'), updateQuiz);
router.delete('/:id', protect, authorize('teacher', 'admin'), deleteQuiz);

module.exports = router;
