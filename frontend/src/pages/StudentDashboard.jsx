import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  LayoutDashboard, BookOpen, CheckSquare, Calendar, BarChart3, 
  LogOut, Users, Clock, Search, CheckCircle, ArrowRight,
  TrendingUp, Book, Award, X, PlayCircle 
} from "lucide-react";
import { videoAPI, quizAPI, dashboardAPI, courseAPI, plannerAPI } from "../services/api";
import QuizPlayer from "../components/QuizPlayer";

function StudentDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [teacherVideos, setTeacherVideos] = useState([]);
  const [courses, setCourses] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [studentStats, setStudentStats] = useState({
    coursesEnrolled: 0,
    quizzesTaken: 0,
    avgScore: "0%",
    studyHours: 0
  });
  const [activeQuizId, setActiveQuizId] = useState(null);
  const [playingVideo, setPlayingVideo] = useState(null);
  
  const [courseSearch, setCourseSearch] = useState("");
  const [plannerInput, setPlannerInput] = useState({ exam: "GATE", days: 30, hours: 3 });
  const [plannerResult, setPlannerResult] = useState(null);
  const [plannerLoading, setPlannerLoading] = useState(false);
  const [plannerError, setPlannerError] = useState("");
  const [progressData, setProgressData] = useState(null);
  const [progressLoading, setProgressLoading] = useState(false);
  const [enrolledIds, setEnrolledIds] = useState(new Set());
  const [enrollingId, setEnrollingId] = useState(null);
  const [courseFilter, setCourseFilter] = useState('all');

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!token || user.role !== 'student') {
      navigate('/login');
      return;
    }
    loadStudentData();
  }, [navigate]);

  const loadStudentData = async () => {
    await Promise.all([
      loadTeacherVideos(),
      loadQuizzes(),
      loadStudentStats(),
      loadCourses(),
      loadStudentProgress(),
    ]);
  };

  const loadStudentProgress = async () => {
    try {
      setProgressLoading(true);
      const response = await dashboardAPI.getStudentProgress();
      if (response.success) {
        setProgressData(response.data);
      }
    } catch (error) {
      console.error('Error loading student progress:', error);
    } finally {
      setProgressLoading(false);
    }
  };

  const loadCourses = async () => {
    try {
      const response = await courseAPI.getCourses({ limit: 100 });
      if (response.success) {
        const list = response.data || [];
        setCourses(list);
        setEnrolledIds(
          new Set(list.filter((c) => c.isEnrolled).map((c) => c._id))
        );
      }
    } catch (error) {
      console.error("Error loading courses:", error);
    }
  };

  const handleEnroll = async (courseId) => {
    try {
      setEnrollingId(courseId);
      const response = await courseAPI.enrollInCourse(courseId);
      if (response.success) {
        setEnrolledIds((prev) => new Set([...prev, courseId]));
        setCourses((prev) =>
          prev.map((c) => (c._id === courseId ? { ...c, isEnrolled: true } : c))
        );
        await Promise.all([loadStudentStats(), loadStudentProgress(), loadQuizzes()]);
      }
    } catch (error) {
      alert(error.message || 'Could not enroll in course');
    } finally {
      setEnrollingId(null);
    }
  };

  const loadTeacherVideos = async () => {
    try {
      const response = await videoAPI.getStudentVideos();
      if (response.success) {
        setTeacherVideos(response.data);
      }
    } catch (error) {
      console.error('Error loading teacher videos:', error);
    }
  };

  const loadQuizzes = async () => {
    try {
      const response = await quizAPI.getStudentQuizzes();
      if (response.success) {
        setQuizzes(response.data);
      }
    } catch (error) {
      console.error('Error loading quizzes:', error);
    }
  };

  const loadStudentStats = async () => {
    try {
      const response = await dashboardAPI.getStudentStats();
      if (response.success) {
        setStudentStats(response.data);
      }
    } catch (error) {
      console.error('Error loading student stats:', error);
    }
  };

  const isDisplayableImage = (value) =>
    typeof value === 'string' &&
    (value.startsWith('data:image/') || value.startsWith('http://') || value.startsWith('https://'));

  const getYouTubeEmbedUrl = (url) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    if (match && match[2].length === 11) {
      return `https://www.youtube.com/embed/${match[2]}`;
    }
    return null;
  };

  const generatePlanner = async () => {
    try {
      setPlannerLoading(true);
      setPlannerError("");
      const response = await plannerAPI.generatePlan({
        exam: plannerInput.exam,
        days: Number(plannerInput.days),
        hours: Number(plannerInput.hours),
      });
      setPlannerResult(response);
    } catch (error) {
      setPlannerError(error.message || "Failed to generate plan");
    } finally {
      setPlannerLoading(false);
    }
  };

  const filteredCourses = courses.filter((course) => {
    const text = `${course.title || ""} ${course.category || ""} ${course.teacher?.name || ""}`.toLowerCase();
    const matchesSearch = text.includes(courseSearch.toLowerCase());
    const isEnrolled = enrolledIds.has(course._id) || course.isEnrolled;
    const matchesFilter = courseFilter === 'enrolled' ? isEnrolled : true;
    return matchesSearch && matchesFilter;
  });

  const courseProgress = progressData?.courseProgress?.length
    ? progressData.courseProgress
    : [{ name: "No enrolled courses yet", grade: "-", percent: 0 }];

  const weeklyHours = progressData?.weeklyHours || [
    { day: "Mon", hrs: "0h", heightPercent: 12 },
    { day: "Tue", hrs: "0h", heightPercent: 12 },
    { day: "Wed", hrs: "0h", heightPercent: 12 },
    { day: "Thu", hrs: "0h", heightPercent: 12 },
    { day: "Fri", hrs: "0h", heightPercent: 12 },
    { day: "Sat", hrs: "0h", heightPercent: 12 },
    { day: "Sun", hrs: "0h", heightPercent: 12 },
  ];

  const achievements = progressData?.achievements || {};

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] font-sans text-left relative">
      
      {/* Sidebar */}
      <aside className="w-64 bg-[#0F172A] text-white flex flex-col fixed h-full z-20">
        <div className="p-6 border-b border-gray-800">
          <Link to="/" className="flex items-center text-xl font-bold text-white">
            <span className="mr-2">🎓</span> EduVexa
          </Link>
          <p className="text-[10px] text-gray-400 mt-4 uppercase tracking-widest font-bold">Student Panel</p>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2">
          <SidebarButton active={activeTab === "Dashboard"} onClick={() => setActiveTab("Dashboard")} icon={<LayoutDashboard size={20}/>} label="Dashboard" />
          <SidebarButton active={activeTab === "Courses"} onClick={() => setActiveTab("Courses")} icon={<BookOpen size={20}/>} label="Courses" />
          <SidebarButton active={activeTab === "Quizzes"} onClick={() => setActiveTab("Quizzes")} icon={<CheckSquare size={20}/>} label="Quizzes" />
          <SidebarButton active={activeTab === "Planner"} onClick={() => setActiveTab("Planner")} icon={<Calendar size={20}/>} label="Planner" />
          <SidebarButton active={activeTab === "Progress"} onClick={() => { setActiveTab("Progress"); loadStudentProgress(); }} icon={<BarChart3 size={20}/>} label="Progress" />
        </nav>

        <div className="p-6 border-t border-gray-800">
          <Link to="/login" className="flex items-center text-gray-400 hover:text-white transition px-4"><LogOut className="mr-3 w-5 h-5" /> Sign Out</Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 ml-64 p-10">
        <div className="max-w-7xl mx-auto">
          
          {/* 1. DASHBOARD VIEW */}
          {activeTab === "Dashboard" && (
            <>
              <header className="mb-10 text-left">
                <h1 className="text-3xl font-bold text-gray-900">Welcome back, Student!</h1>
                <p className="text-gray-500 mt-1">Here's your learning overview.</p>
              </header>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10 text-left">
                <StatCard label="Courses Enrolled" value={String(studentStats.coursesEnrolled)} icon="📖" color="bg-teal-50" />
                <StatCard label="Quizzes Taken" value={String(studentStats.quizzesTaken)} icon="📋" color="bg-orange-50" />
                <StatCard label="Avg Score" value={studentStats.avgScore} icon="📈" color="bg-green-50" />
                <StatCard label="Videos Available" value={String(studentStats.videosAvailable || teacherVideos.length)} icon="📅" color="bg-blue-50" />
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm text-left">
                <h3 className="text-lg font-bold text-gray-800 mb-6">Recent Activity</h3>
                <ul className="space-y-4">
                  <ActivityItem text="Completed Quiz: React Fundamentals" color="bg-teal-500" />
                  <ActivityItem text="Watched: Intro to Machine Learning" color="bg-orange-500" />
                  <ActivityItem text="Started Course: Data Structures" color="bg-blue-500" />
                </ul>
              </div>
            </>
          )}

          {/* 2. COURSES VIEW - Functional Search */}
          {activeTab === "Courses" && (
            <>
              <header className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">Courses & Videos</h1>
                <p className="text-gray-500 mt-1">Browse courses and enroll to start learning — like Udemy.</p>
              </header>

              <div className="flex flex-wrap gap-3 mb-6">
                <button
                  onClick={() => setCourseFilter('all')}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold ${courseFilter === 'all' ? 'bg-teal-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}
                >
                  All Courses
                </button>
                <button
                  onClick={() => setCourseFilter('enrolled')}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold ${courseFilter === 'enrolled' ? 'bg-teal-500 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}
                >
                  My Learning ({enrolledIds.size})
                </button>
              </div>

              <div className="relative mb-10 max-w-2xl">
                <Search className="absolute left-4 top-3.5 text-gray-400 w-5 h-5" />
                <input 
                  type="text" 
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Search by course title, category, or teacher..." 
                  className="w-full pl-12 pr-4 py-3.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-teal-500 bg-white shadow-sm transition" 
                />
              </div>

              {filteredCourses.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <BookOpen className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                  <p className="text-lg font-medium">No courses available yet</p>
                  <p className="text-sm mt-1">Create/publish courses from teacher panel</p>
                </div>
              ) : (
                <div className="space-y-10">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredCourses.map((course) => {
                      const isEnrolled = enrolledIds.has(course._id) || course.isEnrolled;
                      return (
                      <div key={course._id} className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm text-left flex flex-col">
                        <div className="h-36 bg-gradient-to-br from-teal-500 to-slate-800 flex items-center justify-center">
                          {isDisplayableImage(course.thumbnail) ? (
                            <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover" />
                          ) : (
                            <BookOpen className="w-12 h-12 text-white/80" />
                          )}
                        </div>
                        <div className="p-5 flex-1 flex flex-col">
                          <span className="text-[10px] font-bold text-teal-600 bg-teal-50 px-2.5 py-1 rounded-lg uppercase tracking-wider w-fit">
                            {course.category || "Course"}
                          </span>
                          <h3 className="font-bold text-gray-900 mt-3 line-clamp-2">{course.title}</h3>
                          <p className="text-sm text-gray-500 mt-1 line-clamp-2 flex-1">{course.description || "No description"}</p>
                          <p className="text-xs text-gray-400 mt-3 mb-4">By {course.teacher?.name || "Teacher"} • {course.enrolledCount || 0} students</p>
                          {isEnrolled ? (
                            <button
                              disabled
                              className="w-full py-2.5 rounded-lg bg-gray-100 text-gray-600 font-bold text-sm cursor-default"
                            >
                              Enrolled
                            </button>
                          ) : (
                            <button
                              onClick={() => handleEnroll(course._id)}
                              disabled={enrollingId === course._id}
                              className="w-full py-2.5 rounded-lg bg-teal-500 hover:bg-teal-600 text-white font-bold text-sm disabled:opacity-60"
                            >
                              {enrollingId === course._id ? 'Enrolling...' : 'Enroll'}
                            </button>
                          )}
                        </div>
                      </div>
                    );})}
                  </div>

                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-4">Teacher Videos</h3>
                    {teacherVideos.length === 0 ? (
                      <p className="text-gray-400">No videos uploaded yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {teacherVideos
                          .filter((v) =>
                            v.title.toLowerCase().includes(courseSearch.toLowerCase()) ||
                            (v.uploadedBy?.name || "").toLowerCase().includes(courseSearch.toLowerCase())
                          )
                          .map((video) => (
                            <div key={video._id} onClick={() => setPlayingVideo(video)} className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-xl transition group cursor-pointer text-left">
                              <div className="h-48 bg-[#F1F5F9] flex items-center justify-center relative">
                                {isDisplayableImage(video.thumbnailUrl) ? (
                                  <img src={video.thumbnailUrl} alt={video.title} className="w-full h-full object-cover" />
                                ) : (
                                  <PlayCircle className="w-16 h-16 text-gray-300 group-hover:text-teal-500 transition-colors" />
                                )}
                              </div>
                              <div className="p-5">
                                <h4 className="font-bold text-gray-900">{video.title}</h4>
                                <p className="text-xs text-gray-400 mt-2">By {video.uploadedBy?.name || "Teacher"}</p>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* 3. QUIZZES VIEW */}
          {activeTab === "Quizzes" && (
            <>
              <header className="mb-10 text-left">
                <h1 className="text-3xl font-bold text-gray-900">My Quizzes</h1>
                <p className="text-gray-500 mt-1">Test your knowledge with interactive quizzes.</p>
              </header>
              {quizzes.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <CheckSquare className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                  <p className="text-lg font-medium">No quizzes available yet</p>
                  <p className="text-sm mt-1">Your teacher will publish quizzes for you to take</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-left">
                  {quizzes.map((quiz) => (
                    <div key={quiz._id} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm relative">
                      <div className="flex justify-between items-start mb-4">
                        <span className="text-[10px] font-bold text-teal-600 bg-teal-50 px-2.5 py-1 rounded-lg uppercase tracking-wider">
                          {quiz.course?.category || quiz.course?.title || 'Quiz'}
                        </span>
                        {quiz.lastScore && (
                          <span className="text-sm font-bold text-green-600">{quiz.lastScore.percentage}%</span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 mb-4">{quiz.title}</h3>
                      <div className="flex items-center space-x-4 text-xs text-gray-400 mb-6">
                        <span className="flex items-center"><CheckSquare className="w-3.5 h-3.5 mr-1" /> {quiz.questionCount || quiz.questions?.length || 0} questions</span>
                        <span className="flex items-center"><Clock className="w-3.5 h-3.5 mr-1" /> {quiz.timeLimit} min</span>
                      </div>
                      {quiz.lastScore ? (
                        <div className="space-y-2">
                          <div className="flex items-center text-green-600 font-semibold text-sm">
                            <CheckCircle className="w-4 h-4 mr-2" /> Last score: {quiz.lastScore.percentage}%
                          </div>
                          <button
                            onClick={() => setActiveQuizId(quiz._id)}
                            className="flex items-center px-4 py-2 border border-teal-200 rounded-xl text-sm font-bold text-teal-700 hover:bg-teal-50 transition w-full justify-center"
                          >
                            Retake Quiz <ArrowRight className="w-4 h-4 ml-2" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setActiveQuizId(quiz._id)}
                          className="flex items-center px-4 py-2 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-50 transition w-full justify-center"
                        >
                          Start Quiz <ArrowRight className="w-4 h-4 ml-2" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* 4. PLANNER VIEW */}
          {activeTab === "Planner" && (
            <>
              <header className="mb-8 text-left">
                <h1 className="text-3xl font-bold text-gray-900">Exam Study Planner</h1>
                <p className="text-gray-500 mt-1">Generate GATE or NDA study plan from your datasets.</p>
              </header>

              <div className="max-w-md space-y-4 mb-8">
                <div className="bg-sky-100 border border-sky-200 rounded-2xl p-5 text-black">
                  <label className="block text-sm font-bold mb-2">Exam Type</label>
                  <select
                    value={plannerInput.exam}
                    onChange={(e) => setPlannerInput({ ...plannerInput, exam: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-sky-300 bg-white text-black focus:ring-2 focus:ring-sky-400 outline-none"
                  >
                    <option value="GATE">GATE</option>
                    <option value="NDA">NDA</option>
                  </select>
                </div>

                <div className="bg-sky-100 border border-sky-200 rounded-2xl p-5 text-black">
                  <label className="block text-sm font-bold mb-2">Remaining Days</label>
                  <input
                    type="number"
                    min="1"
                    value={plannerInput.days}
                    onChange={(e) => setPlannerInput({ ...plannerInput, days: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-sky-300 bg-white text-black focus:ring-2 focus:ring-sky-400 outline-none"
                    placeholder="Enter number of days"
                  />
                </div>

                <div className="bg-sky-100 border border-sky-200 rounded-2xl p-5 text-black">
                  <label className="block text-sm font-bold mb-2">Hours Per Day</label>
                  <input
                    type="number"
                    min="1"
                    value={plannerInput.hours}
                    onChange={(e) => setPlannerInput({ ...plannerInput, hours: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-sky-300 bg-white text-black focus:ring-2 focus:ring-sky-400 outline-none"
                    placeholder="Enter hours per day"
                  />
                </div>

                <button
                  onClick={generatePlanner}
                  disabled={plannerLoading}
                  className="w-full px-4 py-3.5 bg-black text-white rounded-2xl font-bold hover:bg-gray-900 disabled:opacity-50"
                >
                  {plannerLoading ? "Generating Plan (may take 20-40 sec)..." : "Generate Plan"}
                </button>
                {plannerError && <p className="text-red-600 text-sm">{plannerError}</p>}
              </div>

              {plannerResult && (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600">
                    Plan for <strong>{plannerInput.exam}</strong> — {plannerResult.days} days, {plannerResult.hours} hours/day
                  </p>
                  {Object.entries(plannerResult)
                    .filter(([key]) => !["days", "hours"].includes(key))
                    .map(([section, items]) => (
                      <div key={section} className="bg-sky-50 rounded-2xl border border-sky-200 shadow-sm p-6 text-black">
                        <h3 className="text-lg font-bold mb-4">{section}</h3>
                        {!Array.isArray(items) || items.length === 0 ? (
                          <p className="text-gray-600">No topics generated.</p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm text-black">
                              <thead>
                                <tr className="text-left border-b border-sky-300">
                                  <th className="py-2 pr-3">Subject</th>
                                  <th className="py-2 pr-3">Chapter</th>
                                  <th className="py-2 pr-3">Questions</th>
                                  <th className="py-2 pr-3">Marks</th>
                                  <th className="py-2 pr-3">Time (hrs)</th>
                                  {plannerInput.exam === "GATE" && <th className="py-2">Score</th>}
                                </tr>
                              </thead>
                              <tbody>
                                {items.map((item, idx) => (
                                  <tr key={idx} className="border-b border-sky-100">
                                    <td className="py-2 pr-3">{item.Subject ?? "-"}</td>
                                    <td className="py-2 pr-3">{item.Chapter ?? "-"}</td>
                                    <td className="py-2 pr-3">
                                      {item.Q_Low != null && item.Q_High != null
                                        ? `${item.Q_Low} - ${item.Q_High}`
                                        : item.Q_High ?? "-"}
                                    </td>
                                    <td className="py-2 pr-3">
                                      {item.Marks_Low != null && item.Marks_High != null
                                        ? `${Math.round(item.Marks_Low)} - ${Math.round(item.Marks_High)}`
                                        : item.Marks_High ?? "-"}
                                    </td>
                                    <td className="py-2 pr-3">{item.Total_time_required ?? "-"}</td>
                                    {plannerInput.exam === "GATE" && (
                                      <td className="py-2">{item.Score != null ? Number(item.Score).toFixed(2) : "-"}</td>
                                    )}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </>
          )}

          {/* 5. PROGRESS VIEW */}
          {activeTab === "Progress" && (
            <>
              <header className="mb-10 text-left">
                <h1 className="text-3xl font-bold text-gray-900">My Progress</h1>
                <p className="text-gray-500 mt-1">Track your learning journey and achievements.</p>
              </header>
              {progressLoading && (
                <p className="text-gray-500 mb-6">Updating progress...</p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
                <ProgressStatCard label="Avg Score" value={`${progressData?.summary?.avgPercent ?? 0}%`} icon={<TrendingUp size={18}/>} color="text-teal-500 bg-teal-50" />
                <ProgressStatCard label="Courses Active" value={String(progressData?.summary?.coursesActive ?? studentStats.coursesEnrolled ?? 0)} icon={<Book size={18}/>} color="text-orange-500 bg-orange-50" />
                <ProgressStatCard label="Quizzes Passed" value={`${progressData?.summary?.quizzesPassed ?? 0}/${progressData?.summary?.quizzesTaken ?? 0}`} icon={<CheckSquare size={18}/>} color="text-green-500 bg-green-50" />
                <ProgressStatCard label="Achievements" value={`${progressData?.summary?.achievementsUnlocked ?? 0}/6`} icon={<Award size={18}/>} color="text-yellow-500 bg-yellow-50" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10 text-left">
                <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm">
                  <h3 className="text-lg font-bold text-gray-800 mb-8">Course Progress</h3>
                  <div className="space-y-7">
                    {courseProgress.map((p, i) => (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-2 font-medium">
                          <span className="text-gray-900">{p.name}</span>
                          <span className="text-gray-400">{p.grade} • {p.percent}%</span>
                        </div>
                        <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                          <div className="bg-teal-500 h-full rounded-full transition-all duration-500" style={{ width: `${p.percent}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm flex flex-col">
                  <h3 className="text-lg font-bold text-gray-800 mb-10">Weekly Study Hours</h3>
                  <div className="flex-1 flex items-end justify-between px-2">
                    {weeklyHours.map((w, i) => (
                      <div key={i} className="flex flex-col items-center group w-full h-40 justify-end">
                        <span className="text-[10px] font-bold text-gray-900 mb-2 opacity-0 group-hover:opacity-100 transition-opacity">{w.hrs}</span>
                        <div
                          className="w-10 bg-gray-100 rounded-t-lg group-hover:bg-teal-500 transition-colors duration-300"
                          style={{ height: `${w.heightPercent || 12}%` }}
                        ></div>
                        <span className="text-xs text-gray-400 mt-4 font-medium">{w.day}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm text-left">
                <h3 className="text-lg font-bold text-gray-800 mb-8">Achievements</h3>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                  <AchievementBox label="First Quiz Passed" icon="🏆" active={!!achievements.firstQuizPassed} />
                  <AchievementBox label="5 Quizzes Done" icon="🔥" active={!!achievements.streak} />
                  <AchievementBox label="Course Completed" icon="🎓" active={!!achievements.courseCompleted} />
                  <AchievementBox label="Perfect Score" icon="💯" active={!!achievements.perfectScore} />
                  <AchievementBox label="10 Quizzes Done" icon="📝" active={!!achievements.tenQuizzes} />
                  <AchievementBox label="100 Study Hours" icon="⏰" active={!!achievements.studyHours} />
                </div>
              </div>
            </>
          )}

        </div>
      </main>

      {activeQuizId && (
        <QuizPlayer
          quizId={activeQuizId}
          onClose={() => {
            setActiveQuizId(null);
            loadQuizzes();
            loadStudentStats();
          }}
          onComplete={() => {
            loadQuizzes();
            loadStudentStats();
            loadStudentProgress();
          }}
        />
      )}

      {playingVideo && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-bold text-gray-900">{playingVideo.title}</h2>
              <button onClick={() => setPlayingVideo(null)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            <div className="p-6">
              <div className="aspect-video bg-black rounded-lg overflow-hidden">
                {getYouTubeEmbedUrl(playingVideo.videoUrl) ? (
                  <iframe
                    src={getYouTubeEmbedUrl(playingVideo.videoUrl)}
                    title={playingVideo.title}
                    className="w-full h-full"
                    allowFullScreen
                  />
                ) : playingVideo.videoUrl ? (
                  <video src={playingVideo.videoUrl} controls className="w-full h-full" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white">
                    No video URL provided
                  </div>
                )}
              </div>
              {playingVideo.description && (
                <p className="text-gray-600 mt-4">{playingVideo.description}</p>
              )}
              <p className="text-sm text-gray-500 mt-2">
                By {playingVideo.uploadedBy?.name || 'Teacher'} • {playingVideo.duration}
              </p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// Sub-components - No changes here
const SidebarButton = ({ active, onClick, icon, label }) => (
  <button onClick={onClick} className={`w-full flex items-center px-4 py-3 rounded-lg transition font-semibold ${active ? "bg-teal-500/10 text-teal-400 border-l-4 border-teal-500 rounded-r-lg" : "text-gray-400 hover:bg-gray-800 hover:text-white"}`}>
    <span className="mr-3">{icon}</span> {label}
  </button>
);

const ProgressStatCard = ({ label, value, icon, color }) => (
  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between text-left">
    <div>
      <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">{label}</p>
      <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
    </div>
    <div className={`w-9 h-9 ${color} rounded-lg flex items-center justify-center`}>{icon}</div>
  </div>
);

const AchievementBox = ({ label, icon, active }) => (
  <div className={`flex flex-col items-center justify-center p-6 rounded-2xl border transition-all ${active ? 'border-teal-100 bg-white shadow-sm' : 'border-gray-50 bg-gray-50/30 opacity-40'}`}>
    <div className="text-3xl mb-3">{icon}</div>
    <span className="text-[10px] font-bold text-center text-gray-600 leading-tight uppercase px-1">{label}</span>
  </div>
);

const StatCard = ({ label, value, icon, color }) => (
  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
    <div className="text-left">
      <p className="text-sm text-gray-500 font-medium">{label}</p>
      <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
    </div>
    <div className={`w-10 h-10 ${color} rounded-lg flex items-center justify-center text-xl`}>{icon}</div>
  </div>
);

const ActivityItem = ({ text, color }) => (
  <li className="flex items-center text-gray-600 text-left">
    <span className={`w-2 h-2 ${color} rounded-full mr-3`}></span>
    {text}
  </li>
);

export default StudentDashboard;