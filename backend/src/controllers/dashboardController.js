const mongoose = require('mongoose');
const Course = require('../models/Course');
const Quiz = require('../models/Quiz');
const Video = require('../models/Video');
const Progress = require('../models/Progress');
const User = require('../models/User');

const quizPercentExpression = {
    $cond: [
        { $gt: ['$quizScores.maxScore', 0] },
        {
            $multiply: [
                { $divide: ['$quizScores.score', '$quizScores.maxScore'] },
                100
            ]
        },
        0
    ]
};

const calcQuizPercent = (quizScores = []) => {
    let totalScore = 0;
    let totalMax = 0;
    quizScores.forEach((entry) => {
        totalScore += entry.score || 0;
        totalMax += entry.maxScore || 0;
    });
    return totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;
};

const gradeFromPercent = (percent) => {
    if (percent >= 90) return 'A+';
    if (percent >= 80) return 'A';
    if (percent >= 70) return 'B+';
    if (percent >= 60) return 'B';
    if (percent >= 50) return 'C+';
    return 'C';
};

const getTeacherStats = async (req, res) => {
    try {
        const teacherId = req.user.id;

        const coursesCount = await Course.countDocuments({ teacher: teacherId });
        const teacherCourses = await Course.find({ teacher: teacherId }).distinct('_id');
        const totalStudents = await Progress.distinct('student', {
            course: { $in: teacherCourses }
        });
        const videosCount = await Video.countDocuments({ uploadedBy: teacherId });
        
        const teacherObjectId = new mongoose.Types.ObjectId(teacherId);

        const quizScores = await Progress.aggregate([
            {
                $lookup: {
                    from: 'courses',
                    localField: 'course',
                    foreignField: '_id',
                    as: 'courseInfo'
                }
            },
            { $unwind: '$courseInfo' },
            { $match: { 'courseInfo.teacher': teacherObjectId } },
            { $unwind: '$quizScores' },
            {
                $group: {
                    _id: null,
                    avgScore: { $avg: quizPercentExpression }
                }
            }
        ]);

        let avgQuizScore = quizScores.length > 0
            ? Math.round(quizScores[0].avgScore || 0)
            : 0;

        if (avgQuizScore === 0 && teacherCourses.length > 0) {
            const courseIds = await Course.find({ teacher: teacherId }).distinct('_id');
            const progressRows = await Progress.find({ course: { $in: courseIds } });
            let totalScore = 0;
            let totalMax = 0;
            progressRows.forEach((row) => {
                (row.quizScores || []).forEach((q) => {
                    totalScore += q.score || 0;
                    totalMax += q.maxScore || 0;
                });
            });
            if (totalMax > 0) {
                avgQuizScore = Math.round((totalScore / totalMax) * 100);
            }
        }

        res.json({
            success: true,
            data: {
                coursesCreated: coursesCount,
                totalStudents: totalStudents.length,
                videosUploaded: videosCount,
                avgQuizScore: `${avgQuizScore}%`
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getRecentActivity = async (req, res) => {
    try {
        const teacherId = req.user.id;
        const limit = parseInt(req.query.limit) || 10;

        const recentQuizzes = await Quiz.find({ createdBy: teacherId })
            .populate('course', 'title')
            .sort({ createdAt: -1 })
            .limit(limit);

        const recentVideos = await Video.find({ uploadedBy: teacherId })
            .populate('course', 'title')
            .sort({ createdAt: -1 })
            .limit(limit);

        const recentCourses = await Course.find({ teacher: teacherId })
            .sort({ updatedAt: -1 })
            .limit(limit);

        const activities = [
            ...recentQuizzes.map(quiz => ({
                id: quiz._id,
                text: `New quiz: ${quiz.title}`,
                color: 'bg-orange-400',
                type: 'quiz',
                createdAt: quiz.createdAt
            })),
            ...recentVideos.map(video => ({
                id: video._id,
                text: `Video: ${video.title}`,
                color: 'bg-blue-400',
                type: 'video',
                createdAt: video.createdAt
            })),
            ...recentCourses.map(course => ({
                id: course._id,
                text: `Course update: ${course.title}`,
                color: 'bg-teal-400',
                type: 'course',
                createdAt: course.updatedAt
            }))
        ];

        activities.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.json({
            success: true,
            data: activities.slice(0, limit)
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getCourseAnalytics = async (req, res) => {
    try {
        const teacherId = req.user.id;
        const courseId = req.params.id;

        const course = await Course.findOne({ _id: courseId, teacher: teacherId });
        if (!course) {
            return res.status(404).json({
                success: false,
                message: 'Course not found or not authorized'
            });
        }

        const progressData = await Progress.find({ course: courseId })
            .populate('student', 'name email')
            .sort({ overallProgress: -1 });

        const totalEnrolled = progressData.length;
        const completedStudents = progressData.filter(p => p.overallProgress === 100).length;
        const avgProgress = totalEnrolled > 0 ? 
            Math.round(progressData.reduce((sum, p) => sum + p.overallProgress, 0) / totalEnrolled) : 0;

        const quizPerformance = await Progress.aggregate([
            { $match: { course: courseId } },
            { $unwind: '$quizScores' },
            {
                $lookup: {
                    from: 'quizzes',
                    localField: 'quizScores.quiz',
                    foreignField: '_id',
                    as: 'quizInfo'
                }
            },
            { $unwind: '$quizInfo' },
            {
                $group: {
                    _id: '$quizInfo._id',
                    quizTitle: { $first: '$quizInfo.title' },
                    avgScore: { $avg: quizPercentExpression },
                    attempts: { $sum: 1 }
                }
            }
        ]);

        res.json({
            success: true,
            data: {
                course: course,
                totalEnrolled,
                completedStudents,
                avgProgress,
                studentProgress: progressData,
                quizPerformance
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getVideoLibrary = async (req, res) => {
    try {
        const teacherId = req.user.id;
        const { page = 1, limit = 10, search } = req.query;

        const query = { uploadedBy: teacherId };
        if (search) {
            query.title = { $regex: search, $options: 'i' };
        }

        const videos = await Video.find(query)
            .populate('course', 'title')
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .sort({ createdAt: -1 });

        const total = await Video.countDocuments(query);

        res.json({
            success: true,
            data: videos,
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

const getTeacherStudents = async (req, res) => {
    try {
        const teacherId = req.user.id;
        const { page = 1, limit = 10, courseId } = req.query;

        // Get all courses taught by this teacher
        const courseQuery = { teacher: teacherId };
        if (courseId) {
            courseQuery._id = courseId;
        }
        const teacherCourses = await Course.find(courseQuery).distinct('_id');

        // Get all students enrolled in teacher's courses via Progress model
        const progressData = await Progress.find({
            course: { $in: teacherCourses }
        })
            .populate('student', 'name email')
            .populate('course', 'title')
            .sort({ updatedAt: -1 });

        // Get unique students with their progress and quiz scores
        const studentsMap = new Map();
        progressData.forEach((progress) => {
            const studentId = progress.student._id.toString();
            if (!studentsMap.has(studentId)) {
                studentsMap.set(studentId, {
                    student: progress.student,
                    courses: [],
                    totalProgress: 0,
                    totalQuizScore: 0,
                    totalQuizMax: 0,
                    enrolledCourses: 0,
                    lastAccessedAt: progress.lastAccessedAt
                });
            }
            const studentData = studentsMap.get(studentId);
            const coursePercent = Math.max(
                progress.overallProgress || 0,
                calcQuizPercent(progress.quizScores)
            );
            studentData.courses.push({
                courseId: progress.course._id,
                courseTitle: progress.course.title,
                progress: coursePercent
            });
            studentData.totalProgress += coursePercent;
            studentData.enrolledCourses += 1;
            (progress.quizScores || []).forEach((q) => {
                studentData.totalQuizScore += q.score || 0;
                studentData.totalQuizMax += q.maxScore || 0;
            });
            if (
                progress.lastAccessedAt &&
                (!studentData.lastAccessedAt ||
                    progress.lastAccessedAt > studentData.lastAccessedAt)
            ) {
                studentData.lastAccessedAt = progress.lastAccessedAt;
            }
        });

        const students = Array.from(studentsMap.values()).map((data) => ({
            ...data.student.toObject(),
            enrolledCourses: data.enrolledCourses,
            courses: data.courses,
            avgProgress: Math.round(data.totalProgress / data.enrolledCourses),
            avgQuizScore: data.totalQuizMax > 0
                ? Math.round((data.totalQuizScore / data.totalQuizMax) * 100)
                : 0,
            lastAccessedAt: data.lastAccessedAt
        }));

        const total = await Progress.countDocuments({
            course: { $in: teacherCourses }
        });

        res.json({
            success: true,
            data: students,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: students.length,
                pages: Math.ceil(students.length / limit)
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getStudentStats = async (req, res) => {
    try {
        const studentId = req.user.id;

        const enrolledCourses = await Progress.countDocuments({ student: studentId });
        const progressRecords = await Progress.find({ student: studentId });

        let quizzesTaken = 0;
        let totalScore = 0;
        let totalMax = 0;

        progressRecords.forEach((record) => {
            quizzesTaken += record.quizScores?.length || 0;
            (record.quizScores || []).forEach((q) => {
                totalScore += q.score;
                totalMax += q.maxScore;
            });
        });

        const avgScore =
            totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

        const videosAvailable = await Video.countDocuments({ status: 'ready' });
        const quizzesAvailable = await Quiz.countDocuments({ status: 'published' });

        res.json({
            success: true,
            data: {
                coursesEnrolled: enrolledCourses,
                quizzesTaken,
                avgScore: `${avgScore}%`,
                quizzesAvailable,
                videosAvailable,
                studyHours: progressRecords.reduce((sum, p) => sum + (p.timeSpent || 0), 0)
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getTeacherAnalytics = async (req, res) => {
    try {
        const teacherId = req.user.id;
        const teacherObjectId = new mongoose.Types.ObjectId(teacherId);

        const courses = await Course.find({ teacher: teacherId });
        const courseIds = courses.map((course) => course._id);

        const progressData = await Progress.find({ course: { $in: courseIds } })
            .populate('student', 'name email')
            .populate('course', 'title');

        const coursePerformance = courses.map((course) => {
            const courseProgress = progressData.filter(
                (record) => record.course._id.toString() === course._id.toString()
            );
            const enrolled = courseProgress.length;
            let totalScore = 0;
            let totalMax = 0;

            courseProgress.forEach((record) => {
                (record.quizScores || []).forEach((q) => {
                    totalScore += q.score || 0;
                    totalMax += q.maxScore || 0;
                });
            });

            const avgScore = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;
            const avgProgress = enrolled > 0
                ? Math.round(
                    courseProgress.reduce(
                        (sum, record) =>
                            sum +
                            Math.max(
                                record.overallProgress || 0,
                                calcQuizPercent(record.quizScores)
                            ),
                        0
                    ) / enrolled
                )
                : 0;

            return {
                courseId: course._id,
                name: course.title,
                students: enrolled,
                completion: avgProgress,
                avgScore
            };
        });

        const studentsMap = new Map();
        progressData.forEach((record) => {
            const studentId = record.student._id.toString();
            if (!studentsMap.has(studentId)) {
                studentsMap.set(studentId, {
                    name: record.student.name,
                    email: record.student.email,
                    totalProgress: 0,
                    totalQuizScore: 0,
                    totalQuizMax: 0,
                    courses: 0,
                    lastAccessedAt: record.lastAccessedAt
                });
            }
            const entry = studentsMap.get(studentId);
            entry.totalProgress += Math.max(
                record.overallProgress || 0,
                calcQuizPercent(record.quizScores)
            );
            entry.courses += 1;
            (record.quizScores || []).forEach((q) => {
                entry.totalQuizScore += q.score || 0;
                entry.totalQuizMax += q.maxScore || 0;
            });
            if (
                record.lastAccessedAt &&
                (!entry.lastAccessedAt || record.lastAccessedAt > entry.lastAccessedAt)
            ) {
                entry.lastAccessedAt = record.lastAccessedAt;
            }
        });

        const studentProgress = Array.from(studentsMap.values()).map((entry) => ({
            name: entry.name,
            email: entry.email,
            progress: entry.courses > 0
                ? Math.round(entry.totalProgress / entry.courses)
                : 0,
            avgScore: entry.totalQuizMax > 0
                ? Math.round((entry.totalQuizScore / entry.totalQuizMax) * 100)
                : 0,
            lastActive: entry.lastAccessedAt
        }));

        let totalScore = 0;
        let totalMax = 0;
        let totalAttempts = 0;
        let passedAttempts = 0;

        progressData.forEach((record) => {
            (record.quizScores || []).forEach((q) => {
                totalAttempts += 1;
                totalScore += q.score || 0;
                totalMax += q.maxScore || 0;
                if (q.maxScore > 0 && (q.score / q.maxScore) * 100 >= 70) {
                    passedAttempts += 1;
                }
            });
        });

        const avgScore = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;
        const passRate = totalAttempts > 0
            ? Math.round((passedAttempts / totalAttempts) * 100)
            : 0;
        const avgAttempts = progressData.length > 0
            ? Math.round((totalAttempts / progressData.length) * 10) / 10
            : 0;

        const uniqueStudents = await Progress.distinct('student', {
            course: { $in: courseIds }
        });

        res.json({
            success: true,
            data: {
                summary: {
                    totalStudents: uniqueStudents.length,
                    totalCourses: courses.length,
                    avgScore,
                    completionRate: coursePerformance.length > 0
                        ? Math.round(
                            coursePerformance.reduce((sum, c) => sum + c.completion, 0) /
                            coursePerformance.length
                        )
                        : 0,
                    passRate,
                    avgAttempts
                },
                coursePerformance,
                studentProgress,
                quizSummary: {
                    avgScore,
                    passRate,
                    avgAttempts
                }
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getStudentProgress = async (req, res) => {
    try {
        const studentId = req.user.id;
        const progressRecords = await Progress.find({ student: studentId })
            .populate('course', 'title category');

        const courseProgress = progressRecords.map((record) => {
            const percent = Math.max(
                record.overallProgress || 0,
                calcQuizPercent(record.quizScores)
            );
            return {
                courseId: record.course?._id,
                name: record.course?.title || 'Course',
                percent,
                grade: gradeFromPercent(percent),
                quizzesTaken: record.quizScores?.length || 0
            };
        });

        let quizzesTaken = 0;
        let quizzesPassed = 0;
        let totalScore = 0;
        let totalMax = 0;
        const dayBuckets = { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 };
        const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

        progressRecords.forEach((record) => {
            (record.quizScores || []).forEach((q) => {
                quizzesTaken += 1;
                totalScore += q.score || 0;
                totalMax += q.maxScore || 0;
                if (q.maxScore > 0 && (q.score / q.maxScore) * 100 >= 70) {
                    quizzesPassed += 1;
                }
                if (q.attemptedAt) {
                    const day = dayLabels[new Date(q.attemptedAt).getDay()];
                    dayBuckets[day] += 1;
                }
            });
        });

        const avgPercent = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;
        const maxBucket = Math.max(...Object.values(dayBuckets), 1);
        const weeklyHours = dayLabels.map((day) => {
            const count = dayBuckets[day];
            const hours = count * 0.5;
            return {
                day,
                hrs: hours > 0 ? `${hours.toFixed(1)}h` : '0h',
                heightPercent: Math.max(12, Math.round((count / maxBucket) * 100))
            };
        });

        const achievements = {
            firstQuizPassed: quizzesPassed > 0,
            streak: quizzesTaken >= 5,
            courseCompleted: courseProgress.some((c) => c.percent >= 100),
            perfectScore: progressRecords.some((record) =>
                (record.quizScores || []).some(
                    (q) => q.maxScore > 0 && q.score === q.maxScore
                )
            ),
            tenQuizzes: quizzesTaken >= 10,
            studyHours: progressRecords.reduce((sum, p) => sum + (p.timeSpent || 0), 0) >= 100
        };

        res.json({
            success: true,
            data: {
                summary: {
                    avgPercent,
                    coursesActive: progressRecords.length,
                    quizzesPassed,
                    quizzesTaken,
                    achievementsUnlocked: Object.values(achievements).filter(Boolean).length
                },
                courseProgress,
                weeklyHours,
                achievements
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    getTeacherStats,
    getRecentActivity,
    getCourseAnalytics,
    getVideoLibrary,
    getTeacherStudents,
    getStudentStats,
    getTeacherAnalytics,
    getStudentProgress
};
