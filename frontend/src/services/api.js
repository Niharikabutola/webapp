const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const ML_API_BASE_URL = import.meta.env.VITE_ML_API_URL || 'http://localhost:5001';

const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` })
    };
};

const apiRequest = async (endpoint, options = {}) => {
    const url = `${API_BASE_URL}${endpoint}`;
    const config = {
        headers: getAuthHeaders(),
        ...options
    };

    try {
        console.log(`Making API request to: ${url}`, config); // Debug log
        const response = await fetch(url, config);
        const data = await response.json();

        console.log(`API response from: ${url}`, data); // Debug log

        if (!response.ok) {
            throw new Error(data.message || 'API request failed');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
};

// Auth APIs
export const authAPI = {
    login: (credentials) => apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials)
    }),
    register: (userData) => apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
    }),
    getProfile: () => apiRequest('/auth/profile')
};

// Course APIs
export const courseAPI = {
    createCourse: (courseData) => apiRequest('/courses', {
        method: 'POST',
        body: JSON.stringify(courseData)
    }),
    getCourses: (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return apiRequest(`/courses${queryString ? `?${queryString}` : ''}`);
    },
    getCourseById: (id) => apiRequest(`/courses/${id}`),
    updateCourse: (id, courseData) => apiRequest(`/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify(courseData)
    }),
    deleteCourse: (id) => apiRequest(`/courses/${id}`, {
        method: 'DELETE'
    }),
    enrollInCourse: (id) => apiRequest(`/courses/${id}/enroll`, {
        method: 'POST'
    }),
    getTeacherCourses: () => apiRequest('/courses/teacher')
};

// Quiz APIs
export const quizAPI = {
    createQuiz: (quizData) => apiRequest('/quizzes', {
        method: 'POST',
        body: JSON.stringify(quizData)
    }),
    generateQuizPreview: (data) => apiRequest('/quizzes/generate', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    getQuizzes: (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return apiRequest(`/quizzes${queryString ? `?${queryString}` : ''}`);
    },
    getStudentQuizzes: () => apiRequest('/quizzes/student'),
    getQuizById: (id) => apiRequest(`/quizzes/${id}`),
    getQuizForStudent: (id) => apiRequest(`/quizzes/${id}/take`),
    updateQuiz: (id, quizData) => apiRequest(`/quizzes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(quizData)
    }),
    deleteQuiz: (id) => apiRequest(`/quizzes/${id}`, {
        method: 'DELETE'
    }),
    submitQuiz: (id, answers) => apiRequest(`/quizzes/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers })
    }),
    getTeacherQuizzes: () => apiRequest('/quizzes/teacher')
};

// Dashboard APIs
export const dashboardAPI = {
    getStudentStats: () => apiRequest('/dashboard/student/stats'),
    getStudentProgress: () => apiRequest('/dashboard/student/progress'),
    getTeacherStats: () => apiRequest('/dashboard/stats'),
    getTeacherAnalytics: () => apiRequest('/dashboard/teacher/analytics'),
    getRecentActivity: (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return apiRequest(`/dashboard/activity${queryString ? `?${queryString}` : ''}`);
    },
    getCourseAnalytics: (id) => apiRequest(`/dashboard/analytics/${id}`),
    getVideoLibrary: (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return apiRequest(`/dashboard/videos${queryString ? `?${queryString}` : ''}`);
    },
    getTeacherStudents: (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return apiRequest(`/dashboard/students${queryString ? `?${queryString}` : ''}`);
    }
};

// Video APIs
export const videoAPI = {
    uploadVideo: (videoData) => apiRequest('/videos', {
        method: 'POST',
        body: JSON.stringify(videoData)
    }),
    getVideos: (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return apiRequest(`/videos${queryString ? `?${queryString}` : ''}`);
    },
    getStudentVideos: (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        return apiRequest(`/videos/student${queryString ? `?${queryString}` : ''}`);
    },
    updateVideo: (id, videoData) => apiRequest(`/videos/${id}`, {
        method: 'PUT',
        body: JSON.stringify(videoData)
    }),
    deleteVideo: (id) => apiRequest(`/videos/${id}`, {
        method: 'DELETE'
    })
};

// ML Planner APIs
export const plannerAPI = {
    generatePlan: async (payload) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 180000);

        try {
            const response = await fetch(`${ML_API_BASE_URL}/plan`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal,
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Failed to generate plan');
            }
            return data;
        } catch (error) {
            if (error.name === 'AbortError') {
                throw new Error('Planner took too long. Try fewer days or keep ml-service running.');
            }
            if (error.message?.includes('Failed to fetch')) {
                throw new Error('Cannot reach ml-service. Run: cd ml-service/server && python app.py');
            }
            throw error;
        } finally {
            clearTimeout(timeoutId);
        }
    },
};

export default {
    authAPI,
    courseAPI,
    quizAPI,
    dashboardAPI,
    videoAPI,
    plannerAPI
};
