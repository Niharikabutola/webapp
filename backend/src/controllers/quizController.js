const axios = require('axios');
const Quiz = require('../models/Quiz');
const Progress = require('../models/Progress');
const Course = require('../models/Course');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:5001';

const resolveCorrectIndex = (options, correctAnswer) => {
    if (typeof correctAnswer === 'number' && correctAnswer >= 0 && correctAnswer < options.length) {
        return correctAnswer;
    }

    const answerStr = String(correctAnswer ?? '').trim();
    if (!answerStr) return 0;

    const letterIndex = answerStr.toUpperCase().charCodeAt(0) - 65;
    if (answerStr.length === 1 && letterIndex >= 0 && letterIndex < options.length) {
        return letterIndex;
    }

    const byText = options.findIndex(
        (opt) => String(opt).trim().toLowerCase() === answerStr.toLowerCase()
    );
    return byText >= 0 ? byText : 0;
};

const isBadOption = (text) => {
    const s = String(text ?? '').trim();
    if (!s) return true;
    if (/^option\s*[1-4a-d]$/i.test(s)) return true;
    if (['a', 'b', 'c', 'd'].includes(s.toLowerCase())) return true;
    return false;
};

const tokenSet = (text) =>
    String(text || '')
        .toLowerCase()
        .match(/[a-z0-9]+/g) || [];

const optionSimilarity = (a, b) => {
    const ta = new Set(tokenSet(a));
    const tb = new Set(tokenSet(b));
    if (!ta.size || !tb.size) return 1;
    let overlap = 0;
    ta.forEach((t) => {
        if (tb.has(t)) overlap += 1;
    });
    return overlap / Math.min(ta.size, tb.size);
};

const optionsAreDistinct = (options = []) => {
    if (options.length !== 4) return false;
    const lowered = options.map((o) => String(o).trim().toLowerCase());
    if (new Set(lowered).size < 4) return false;
    for (let i = 0; i < options.length; i += 1) {
        for (let j = i + 1; j < options.length; j += 1) {
            if (optionSimilarity(options[i], options[j]) > 0.45) return false;
        }
    }
    return true;
};

const sanitizeOptions = (rawOptions = []) => {
    const list = Array.isArray(rawOptions) ? rawOptions : Object.values(rawOptions || {});
    const unique = [];
    const seen = new Set();

    list.forEach((opt) => {
        const text = String(opt ?? '').trim();
        if (isBadOption(text)) return;
        const key = text.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        unique.push(text);
    });

    return unique.slice(0, 4);
};

const normalizeQuestions = (questions = [], topic = '') => {
    const normalized = [];

    questions.forEach((q) => {
        const options = sanitizeOptions(q.options);
        if (options.length !== 4 || !optionsAreDistinct(options)) {
            return;
        }

        const correctRaw = q.correctAnswer ?? q.correct_answer;
        let correctAnswer = 0;

        if (typeof correctRaw === 'string' && correctRaw.trim().length > 1) {
            const match = options.findIndex(
                (opt) => opt.toLowerCase() === correctRaw.trim().toLowerCase()
            );
            if (match < 0) return;
            correctAnswer = match;
        } else {
            correctAnswer = resolveCorrectIndex(options, correctRaw);
        }

        normalized.push({
            question: String(q.question || '').trim(),
            type: q.type || 'multiple-choice',
            options,
            correctAnswer,
            points: q.points || 1,
            explanation: q.explanation || ''
        });
    });

    if (!normalized.length) {
        throw new Error(
            `Quiz for "${topic}" failed quality checks. Each question needs 4 clearly different options.`
        );
    }

    return normalized;
};

const mapMlQuizToQuestions = (mlQuiz = []) =>
    mlQuiz.map((item) => ({
        question: item.question,
        type: 'multiple-choice',
        options: item.options || [],
        correctAnswer: item.correct_answer ?? item.correctAnswer,
        points: 1
    }));

const stripCorrectAnswers = (quiz) => {
    const quizObj = quiz.toObject ? quiz.toObject() : { ...quiz };
    quizObj.questions = (quizObj.questions || []).map((q) => ({
        question: q.question,
        type: q.type,
        options: q.options,
        points: q.points
    }));
    return quizObj;
};

const callMlQuizService = async (topic, numQuestions, difficulty, variationKey) => {
    const response = await axios.post(
        `${ML_SERVICE_URL}/quiz`,
        {
            topic,
            num_questions: numQuestions,
            difficulty,
            variation_key: variationKey || `${Date.now()}-${Math.random()}`
        },
        { timeout: 120000 }
    );
    return response.data;
};

const createQuiz = async (req, res) => {
    try {
        let questions = req.body.questions || [];
        const {
            title,
            description,
            course,
            lesson,
            timeLimit,
            passingScore,
            maxAttempts,
            status,
            generateFromMl,
            topic,
            numQuestions,
            difficulty,
            variationKey
        } = req.body;

        if (generateFromMl || (!questions.length && topic)) {
            const mlResult = await callMlQuizService(
                topic || title,
                numQuestions || 5,
                difficulty || 'medium',
                variationKey || req.body.variation_key
            );

            if (mlResult.error && !(mlResult.quiz || mlResult.questions)) {
                return res.status(502).json({
                    success: false,
                    message: 'Quiz generation failed',
                    details: mlResult.error
                });
            }

            const mlQuestions = mlResult.quiz || mlResult.questions || [];
            if (!mlQuestions.length) {
                return res.status(502).json({
                    success: false,
                    message: 'ML service returned no questions'
                });
            }

            questions = normalizeQuestions(
                mapMlQuizToQuestions(mlQuestions),
                topic || title
            );
        }

        if (!title || !course) {
            return res.status(400).json({
                success: false,
                message: 'Title and course are required'
            });
        }

        if (!questions.length) {
            return res.status(400).json({
                success: false,
                message: 'Add at least one question or use AI generation'
            });
        }

        const quiz = new Quiz({
            title,
            description,
            course,
            lesson,
            questions: normalizeQuestions(questions, topic || title),
            timeLimit: timeLimit || 30,
            passingScore: passingScore ?? 70,
            maxAttempts: maxAttempts || 3,
            status: status || 'published',
            createdBy: req.user.id
        });

        await quiz.save();
        await quiz.populate('course', 'title');
        await quiz.populate('createdBy', 'name email');

        res.status(201).json({
            success: true,
            data: quiz
        });
    } catch (error) {
        const message =
            error.code === 'ECONNREFUSED'
                ? 'ML service is not running. Start ml-service or add questions manually.'
                : error.message;

        res.status(error.response?.status || 400).json({
            success: false,
            message
        });
    }
};

const generateQuizPreview = async (req, res) => {
    try {
        const { topic, numQuestions = 5, difficulty = 'medium' } = req.body;

        if (!topic) {
            return res.status(400).json({
                success: false,
                message: 'Topic is required'
            });
        }

        const variationKey = req.body.variationKey || req.body.variation_key || `${Date.now()}`;
        const mlResult = await callMlQuizService(topic, numQuestions, difficulty, variationKey);

        if (mlResult.error && !(mlResult.quiz || mlResult.questions)) {
            return res.status(502).json({
                success: false,
                message: 'Quiz generation failed',
                details: mlResult.error
            });
        }

        const mlQuestions = mlResult.quiz || mlResult.questions || [];
        const questions = normalizeQuestions(
            mapMlQuizToQuestions(mlQuestions),
            topic
        );

        res.json({
            success: true,
            data: { questions }
        });
    } catch (error) {
        const message =
            error.code === 'ECONNREFUSED'
                ? 'ML service is not running on ' + ML_SERVICE_URL
                : error.message;

        res.status(502).json({
            success: false,
            message
        });
    }
};

const getQuizzes = async (req, res) => {
    try {
        const { page = 1, limit = 10, course, status } = req.query;
        const query = {};

        if (course) query.course = course;
        if (status) query.status = status;

        const quizzes = await Quiz.find(query)
            .populate('course', 'title')
            .populate('createdBy', 'name email')
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .sort({ createdAt: -1 });

        const total = await Quiz.countDocuments(query);

        res.json({
            success: true,
            data: quizzes,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getStudentQuizzes = async (req, res) => {
    try {
        const quizzes = await Quiz.find({ status: 'published' })
            .populate('course', 'title category')
            .populate('createdBy', 'name')
            .select('-questions.correctAnswer')
            .sort({ createdAt: -1 });

        const progressList = await Progress.find({ student: req.user.id });
        const attemptMap = new Map();

        progressList.forEach((p) => {
            (p.quizScores || []).forEach((score) => {
                const quizId = score.quiz.toString();
                const existing = attemptMap.get(quizId);
                if (!existing || score.attemptedAt > existing.attemptedAt) {
                    attemptMap.set(quizId, score);
                }
            });
        });

        const data = quizzes.map((quiz) => {
            const lastAttempt = attemptMap.get(quiz._id.toString());
            return {
                ...quiz.toObject(),
                questionCount: quiz.questions.length,
                lastScore: lastAttempt
                    ? {
                          score: lastAttempt.score,
                          maxScore: lastAttempt.maxScore,
                          percentage: Math.round((lastAttempt.score / lastAttempt.maxScore) * 100),
                          attemptedAt: lastAttempt.attemptedAt
                      }
                    : null
            };
        });

        res.json({
            success: true,
            data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getQuizById = async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id)
            .populate('course', 'title')
            .populate('createdBy', 'name email');

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: 'Quiz not found'
            });
        }

        res.json({
            success: true,
            data: quiz
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getQuizForStudent = async (req, res) => {
    try {
        const quiz = await Quiz.findOne({
            _id: req.params.id,
            status: 'published'
        }).populate('course', 'title');

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: 'Quiz not found or not available'
            });
        }

        res.json({
            success: true,
            data: stripCorrectAnswers(quiz)
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const updateQuiz = async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: 'Quiz not found'
            });
        }

        if (quiz.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to update this quiz'
            });
        }

        const updates = { ...req.body };
        if (updates.questions) {
            updates.questions = normalizeQuestions(updates.questions);
        }

        Object.assign(quiz, updates);
        await quiz.save();
        await quiz.populate('course', 'title');

        res.json({
            success: true,
            data: quiz
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

const deleteQuiz = async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: 'Quiz not found'
            });
        }

        if (quiz.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to delete this quiz'
            });
        }

        await Quiz.findByIdAndDelete(req.params.id);

        res.json({
            success: true,
            message: 'Quiz deleted successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const submitQuiz = async (req, res) => {
    try {
        const { answers } = req.body;

        if (!Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                message: 'Answers must be an array'
            });
        }

        const quiz = await Quiz.findById(req.params.id);

        if (!quiz) {
            return res.status(404).json({
                success: false,
                message: 'Quiz not found'
            });
        }

        if (quiz.status !== 'published') {
            return res.status(403).json({
                success: false,
                message: 'This quiz is not available'
            });
        }

        let score = 0;
        let maxScore = 0;

        const results = quiz.questions.map((question, index) => {
            maxScore += question.points;
            const selectedIndex =
                answers[index] !== undefined && answers[index] !== null
                    ? Number(answers[index])
                    : -1;
            const correctIndex = resolveCorrectIndex(question.options, question.correctAnswer);
            const isCorrect = selectedIndex === correctIndex;

            if (isCorrect) {
                score += question.points;
            }

            return {
                questionIndex: index,
                question: question.question,
                options: question.options,
                selectedIndex,
                selectedAnswer:
                    selectedIndex >= 0 ? question.options[selectedIndex] : null,
                correctIndex,
                correctAnswer: question.options[correctIndex],
                isCorrect,
                points: question.points,
                earnedPoints: isCorrect ? question.points : 0
            };
        });

        const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
        const passed = percentage >= quiz.passingScore;
        const correctCount = results.filter((r) => r.isCorrect).length;

        let progress = await Progress.findOne({
            student: req.user.id,
            course: quiz.course
        });

        if (!progress) {
            progress = new Progress({
                student: req.user.id,
                course: quiz.course,
                quizScores: []
            });
        }

        const priorAttempts = progress.quizScores.filter(
            (q) => q.quiz.toString() === quiz._id.toString()
        ).length;

        if (quiz.maxAttempts && priorAttempts >= quiz.maxAttempts) {
            return res.status(403).json({
                success: false,
                message: `Maximum attempts (${quiz.maxAttempts}) reached for this quiz`
            });
        }

        progress.quizScores.push({
            quiz: quiz._id,
            score,
            maxScore,
            attemptedAt: new Date(),
            attemptNumber: priorAttempts + 1
        });

        const publishedQuizzes = await Quiz.countDocuments({
            course: quiz.course,
            status: 'published'
        });
        const uniqueQuizzesDone = new Set(
            progress.quizScores.map((q) => q.quiz.toString())
        ).size;
        const completionPct = publishedQuizzes > 0
            ? Math.round((uniqueQuizzesDone / publishedQuizzes) * 100)
            : percentage;

        progress.overallProgress = Math.max(
            progress.overallProgress || 0,
            percentage,
            completionPct
        );
        progress.lastAccessedAt = new Date();
        await progress.save();

        const course = await Course.findById(quiz.course);
        if (course) {
            const studentId = req.user.id.toString();
            const isListed = course.enrolledStudents.some(
                (id) => id.toString() === studentId
            );
            if (!isListed) {
                course.enrolledStudents.push(req.user.id);
                await course.save();
            }
        }

        res.json({
            success: true,
            data: {
                score,
                maxScore,
                percentage,
                passed,
                correctCount,
                totalQuestions: quiz.questions.length,
                passingScore: quiz.passingScore,
                results
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getTeacherQuizzes = async (req, res) => {
    try {
        const quizzes = await Quiz.find({ createdBy: req.user.id })
            .populate('course', 'title')
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            data: quizzes
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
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
};
