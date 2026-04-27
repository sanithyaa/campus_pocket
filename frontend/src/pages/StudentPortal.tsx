import { useState, useRef, useEffect } from 'react';
import { BookOpen, GraduationCap, Layout, PlayCircle, TrendingUp, Sparkles, MessageSquare, X, CheckCircle, Loader2, Send, Trophy, Star, CalendarDays, Clock } from 'lucide-react';
import { generatePracticeQuiz, type QuizResult, sendChatMessage, type ChatMessage, generateStudyPlan, type StudyPlanDay } from '../lib/gemini';
import { supabase } from '../lib/supabase';

const MOCK_CALENDAR = [
  { day: "Mon", date: "24", events: ['math', 'physics'], schedule: [
    { time: "08:00 AM", subject: "Math 101", type: "class", room: "Room 302" },
    { time: "10:30 AM", subject: "Science 301", type: "lab", room: "Lab A" }
  ]},
  { day: "Tue", date: "25", isToday: true, events: ['cs', 'history', 'warning'], schedule: [
    { time: "09:00 AM", subject: "Computer Science", type: "class", room: "Lab C" },
    { time: "11:00 AM", subject: "History 201", type: "class", room: "Room 105" },
    { time: "14:00 PM", subject: "Calculus Problem Set Due", type: "warning", room: "Online" }
  ]},
  { day: "Wed", date: "26", events: ['math'], schedule: [
    { time: "08:00 AM", subject: "Math 101", type: "exam", room: "Main Hall" }
  ]},
  { day: "Thu", date: "27", events: ['physics', 'english', 'cs'], schedule: [
    { time: "09:00 AM", subject: "Science 301", type: "class", room: "Room 204" },
    { time: "11:00 AM", subject: "English Lit", type: "class", room: "Room 110" },
  ]},
  { day: "Fri", date: "28", events: ['history'], schedule: [
    { time: "10:00 AM", subject: "History 201", type: "class", room: "Room 105" }
  ]},
  { day: "Sat", date: "29", events: [], schedule: [] },
  { day: "Sun", date: "30", events: [], schedule: [] },
];

export default function StudentPortal() {
  const [studentData, setStudentData] = useState<any>(null);
  const [performanceData, setPerformanceData] = useState<any[]>([]);
  const [attendanceRate, setAttendanceRate] = useState('0%');
  const [overallGrade, setOverallGrade] = useState('C');
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [badges, setBadges] = useState<string[]>([]);
  const [weakestSubject, setWeakestSubject] = useState<{subject: string, score: number}>({ subject: 'General', score: 100 });
  
  const [studyPlan, setStudyPlan] = useState<StudyPlanDay[]>([]);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);

  const [selectedSubject, setSelectedSubject] = useState<any>(null);
  const [selectedDayIndex, setSelectedDayIndex] = useState(1);
  const selectedDayData = MOCK_CALENDAR[selectedDayIndex];
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // AI Quiz States
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [quizData, setQuizData] = useState<QuizResult | null>(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);

  // AI Chat States
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isSendingChat, setIsSendingChat] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    fetchStudentData();
  }, []);

  const fetchStudentData = async () => {
    try {
      // 1. Fetch Student Profile
      const { data: user, error: userErr } = await supabase.from('users').select('*').eq('email', 'student1@test.com').single();
      if (userErr || !user) {
        console.error("Failed to fetch student user");
        return;
      }
      const studentId = user.id;
      
      // 2. Fetch Attendance
      const { data: attendance } = await supabase.from('attendance').select('*').eq('student_id', studentId);
      let presentCount = 0;
      let totalDays = attendance ? attendance.length : 0;
      if (attendance) {
        presentCount = attendance.filter(a => a.status === 'present').length;
      }
      const attRate = totalDays > 0 ? Math.round((presentCount / totalDays) * 100) : 100;
      setAttendanceRate(`${attRate}%`);

      // 3. Fetch Assignments and Classrooms
      const { data: assignments } = await supabase.from('assignment_submissions').select(`
        *, classrooms(name, teacher_name)
      `).eq('student_id', studentId);

      let subjectsMap: any = {};
      let totalEarned = 0;
      let totalMax = 0;

      if (assignments) {
        assignments.forEach(sub => {
          const className = (sub.classrooms as any)?.name || 'General';
          const teacherName = (sub.classrooms as any)?.teacher_name || 'Teacher';
          if (!subjectsMap[className]) {
            subjectsMap[className] = { scores: [], maxScores: [], teacher: teacherName, color: 'blue' };
          }
          subjectsMap[className].scores.push(sub.score);
          subjectsMap[className].maxScores.push(sub.max_score);
          totalEarned += sub.score;
          totalMax += sub.max_score;
        });
      }

      const colors = ['purple', 'primary-light', 'warning', 'accent', 'primary'];
      let idx = 0;
      const perfData = Object.keys(subjectsMap).map(className => {
        const tScore = subjectsMap[className].scores.reduce((a:number, b:number) => a + b, 0);
        const tMax = subjectsMap[className].maxScores.reduce((a:number, b:number) => a + b, 0);
        const percent = tMax > 0 ? Math.round((tScore / tMax) * 100) : 100;
        const color = colors[idx % colors.length];
        idx++;

        const lessonMapping: Record<string, any[]> = {
          'Math 101': [
            { title: "Unit 1: Functions & Graphs", status: "completed", date: "Sep 05" },
            { title: "Unit 2: Polynomials", status: "completed", date: "Sep 20" },
            { title: "Chapter 3: Integrals", status: "upcoming", date: "Oct 20" },
            { title: "Chapter 4: Limits", status: "upcoming", date: "Oct 22" }
          ],
          'History 201': [
            { title: "Unit 1: Ancient Civilizations", status: "completed", date: "Sep 01" },
            { title: "Unit 2: The Middle Ages", status: "completed", date: "Sep 15" },
            { title: "Chapter 3: Renaissance", status: "upcoming", date: "Oct 10" }
          ],
          'Science 301': [
            { title: "Chapter 1: Units & Measurements", status: "completed", date: "Sep 10" },
            { title: "Chapter 2: Kinematics in 1D", status: "completed", date: "Sep 25" },
            { title: "Chapter 3: Newton's Laws", status: "upcoming", date: "Oct 25" }
          ]
        };

        return {
          id: className.toLowerCase().replace(' ', '-'),
          subject: className,
          name: className,
          teacher: subjectsMap[className].teacher,
          score: percent,
          progress: percent, // Use score as course progress mock
          color: color,
          lessons: lessonMapping[className] || [
            { title: "Chapter 1: Introduction", status: "completed", date: "Sep 01" },
            { title: "Chapter 2: Core Concepts", status: "completed", date: "Oct 01" },
            { title: "Chapter 3: Advanced Topics", status: "upcoming", date: "Nov 01" }
          ]
        };
      });

      setPerformanceData(perfData);
      if (perfData.length > 0) {
        setSelectedSubject(perfData[0]);
        const sorted = [...perfData].sort((a, b) => a.score - b.score);
        setWeakestSubject({ subject: sorted[0].subject, score: sorted[0].score });
        generatePlannerForWeakestSubject(sorted[0].subject, sorted[0].score);
      }

      // Overall Grade
      const overPct = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 100;
      let grade = 'C';
      if (overPct >= 90) grade = 'A';
      else if (overPct >= 80) grade = 'B';
      setOverallGrade(grade);

      // Gamification Logic (XP = Attendance Rate * Overall Percent)
      const calculatedXp = (attRate * overPct) + 500;
      setXp(calculatedXp);
      setLevel(Math.floor(calculatedXp / 1000) + 1);

      const earnedBadges = [];
      if (attRate > 95) earnedBadges.push("Perfect Attendance");
      if (overPct > 85) earnedBadges.push("Academic Scholar");
      if (perfData.some(p => p.score === 100)) earnedBadges.push("Flawless Victory");
      setBadges(earnedBadges);

      setStudentData(user);

    } catch (err) {
      console.error('Error fetching student data:', err);
    }
  };

  const generatePlannerForWeakestSubject = async (subject: string, score: number) => {
    setIsGeneratingPlan(true);
    const plan = await generateStudyPlan(subject, score);
    if (plan) setStudyPlan(plan);
    setIsGeneratingPlan(false);
  };

  // ---- AI Methods ----
  const handleGenerateQuiz = async () => {
    setIsGeneratingQuiz(true);
    const result = await generatePracticeQuiz(weakestSubject.subject);
    setIsGeneratingQuiz(false);
    
    if (result) {
      setQuizData(result);
      setCurrentQuestionIdx(0);
      setSelectedOption(null);
      setIsAnswerRevealed(false);
    } else {
      showToast("❌ Failed to connect to Gemini API. Check your API key.");
    }
  };

  const handleOptionSelect = (idx: number) => {
    if (isAnswerRevealed) return;
    setSelectedOption(idx);
    setIsAnswerRevealed(true);
  };

  const nextQuestion = () => {
    if (quizData && currentQuestionIdx < quizData.questions.length - 1) {
      setCurrentQuestionIdx(currentQuestionIdx + 1);
      setSelectedOption(null);
      setIsAnswerRevealed(false);
    } else {
      // Reward XP for completing Quiz
      setXp(prev => prev + 150);
      showToast("🎉 Quiz Completed! +150 XP Earned!");
      setQuizData(null);
    }
  };

  const openChatTutor = () => {
    if (chatHistory.length === 0) {
      setChatHistory([
        { role: "model", text: `Hi Johnny! I'm your AI Tutor. I notice you've been working on ${weakestSubject.subject}. How can I help you understand the concepts better today?` }
      ]);
    }
    setIsChatOpen(true);
  };

  const handleSendChat = async () => {
    if (!chatInput.trim()) return;
    
    const userMsg: ChatMessage = { role: "user", text: chatInput };
    const newHistory = [...chatHistory, userMsg];
    
    setChatHistory(newHistory);
    setChatInput("");
    setIsSendingChat(true);

    const aiResponseText = await sendChatMessage(weakestSubject.subject, chatHistory, userMsg.text);
    
    setChatHistory([...newHistory, { role: "model", text: aiResponseText }]);
    setIsSendingChat(false);
  };

  useEffect(() => {
    if (isChatOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatHistory, isChatOpen]);

  if (!studentData || performanceData.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh', flexDirection: 'column', gap: '16px' }}>
        <Loader2 size={48} className="animate-pulse-danger" style={{ animation: 'spin 1s linear infinite', color: 'var(--primary)' }} />
        <h3 style={{ color: 'var(--text-muted)' }}>Syncing with Supabase...</h3>
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: '40px', position: 'relative' }}>
      
      {/* Premium Toast Notification */}
      {toastMessage && (
        <div style={{
          position: 'fixed', bottom: '40px', left: '50%', transform: 'translateX(-50%)',
          zIndex: 1000, background: 'rgba(30, 58, 138, 0.9)', backdropFilter: 'blur(10px)',
          color: 'white', padding: '16px 32px', borderRadius: '999px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center',
          gap: '12px', fontWeight: 600, animation: 'slideUp 0.3s ease-out'
        }}>
          <Sparkles size={20} color="var(--accent-purple)" />
          {toastMessage}
        </div>
      )}

      {/* AI Chat Modal */}
      {isChatOpen && (
        <div className="modal-overlay" onClick={() => setIsChatOpen(false)}>
          <div className="quiz-modal" onClick={e => e.stopPropagation()} style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-purple)' }}>
                <MessageSquare size={24} /> AI Tutor: {weakestSubject.subject}
              </h2>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setIsChatOpen(false)}><X size={24} /></button>
            </div>
            
            <div className="chat-container">
              <div className="chat-messages">
                {chatHistory.map((msg, idx) => (
                  <div key={idx} className={`chat-bubble ${msg.role}`}>{msg.text}</div>
                ))}
                {isSendingChat && (
                  <div className="chat-bubble model" style={{ width: '60px', display: 'flex', justifyContent: 'center' }}>
                    <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
              
              <div className="chat-input-wrapper">
                <input 
                  type="text" className="chat-input" placeholder="Ask a question..." 
                  value={chatInput} onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendChat()} disabled={isSendingChat}
                />
                <button className="chat-send-btn" onClick={handleSendChat} disabled={isSendingChat || !chatInput.trim()}>
                  <Send size={20} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AI Quiz Modal */}
      {quizData && (
        <div className="modal-overlay">
          <div className="quiz-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-purple)' }}>
                <Sparkles size={24} /> {quizData.title}
              </h2>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setQuizData(null)}><X size={24} /></button>
            </div>
            
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                <span>Question {currentQuestionIdx + 1} of {quizData.questions.length}</span>
              </div>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '24px', lineHeight: 1.5 }}>
                {quizData.questions[currentQuestionIdx].question}
              </h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {quizData.questions[currentQuestionIdx].options.map((option, idx) => {
                  const isCorrectAnswer = idx === quizData.questions[currentQuestionIdx].correctAnswerIndex;
                  const isSelected = selectedOption === idx;
                  let optionClass = "";
                  if (isAnswerRevealed) {
                    if (isCorrectAnswer) optionClass = "correct";
                    else if (isSelected) optionClass = "incorrect";
                  }
                  return (
                    <button key={idx} className={`quiz-option ${optionClass}`} disabled={isAnswerRevealed} onClick={() => handleOptionSelect(idx)}>
                      {option}
                      {isAnswerRevealed && isCorrectAnswer && <CheckCircle size={18} style={{ float: 'right', color: 'var(--accent)' }} />}
                    </button>
                  );
                })}
              </div>

              {isAnswerRevealed && (
                <div style={{ 
                  marginTop: '24px', padding: '16px', 
                  background: selectedOption === quizData.questions[currentQuestionIdx].correctAnswerIndex ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                  borderRadius: '12px', borderLeft: `4px solid ${selectedOption === quizData.questions[currentQuestionIdx].correctAnswerIndex ? 'var(--accent)' : 'var(--accent-danger)'}`
                }}>
                  <p style={{ margin: 0, fontWeight: 600, color: 'var(--text-main)', marginBottom: '8px' }}>
                    {selectedOption === quizData.questions[currentQuestionIdx].correctAnswerIndex ? 'Correct! 🎉' : 'Not quite!'}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                    {quizData.questions[currentQuestionIdx].explanation}
                  </p>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn-primary" disabled={!isAnswerRevealed} onClick={nextQuestion}>
                {currentQuestionIdx < quizData.questions.length - 1 ? 'Next Question' : 'Finish Quiz (+150 XP)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header Area & Gamification */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', flexWrap: 'wrap', gap: '24px' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            Welcome back, {studentData.full_name.split(' ')[0]}!
            <span className="badge badge-purple" style={{ fontSize: '0.9rem' }}>Lvl {level}</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Star size={18} color="var(--accent-warning)" /> {xp} Academic XP • Keep it up!
          </p>
        </div>
        <div className="glass-card" style={{ padding: '16px 24px', display: 'flex', gap: '24px' }}>
          <div style={{ textAlign: 'center' }}>
            <span style={{ display: 'block', fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary)' }}>{attendanceRate}</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Attendance</span>
          </div>
          <div style={{ width: '1px', backgroundColor: 'rgba(0,0,0,0.1)' }}></div>
          <div style={{ textAlign: 'center' }}>
            <span style={{ display: 'block', fontSize: '1.5rem', fontWeight: 800, color: 'var(--accent)' }}>{overallGrade}</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Avg Grade</span>
          </div>
        </div>
      </div>

      {/* Badges Ribbon */}
      {badges.length > 0 && (
        <div style={{ display: 'flex', gap: '12px', marginBottom: '32px', overflowX: 'auto', paddingBottom: '8px' }}>
          {badges.map((badge, idx) => (
            <div key={idx} style={{ 
              background: 'linear-gradient(135deg, rgba(255,215,0,0.1), rgba(255,165,0,0.1))',
              border: '1px solid rgba(255,215,0,0.3)', padding: '8px 16px', borderRadius: '999px',
              display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-warning)', fontWeight: 600, fontSize: '0.9rem'
            }}>
              <Trophy size={16} /> {badge}
            </div>
          ))}
        </div>
      )}

      {/* Main Dashboard Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '24px', marginBottom: '32px' }}>
        
        {/* Weekly Calendar & Day Schedule */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0' }}>
            <CalendarDays size={24} /> Weekly Agenda
          </h2>
          
          <div className="calendar-grid">
            {MOCK_CALENDAR.map((day, idx) => {
              const isSelected = selectedDayIndex === idx;
              return (
                <div key={idx}>
                  <div className="calendar-header">{day.day}</div>
                  <div 
                    className={`calendar-day ${isSelected ? 'active' : ''}`}
                    style={{ 
                      cursor: 'pointer', 
                      boxShadow: isSelected ? '0 4px 12px rgba(59, 130, 246, 0.3)' : undefined,
                      border: day.isToday && !isSelected ? '2px solid var(--primary-light)' : undefined
                    }}
                    onClick={() => setSelectedDayIndex(idx)}
                  >
                    <span className="calendar-date">{day.date}</span>
                    <div className="calendar-dots">
                      {day.events.map((evt, i) => (
                        <div key={i} className="calendar-dot" style={{ 
                          backgroundColor: evt === 'warning' ? 'var(--accent-danger)' : 
                                         isSelected ? 'rgba(255,255,255,0.8)' : 'var(--primary-light)' 
                        }}></div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inline Day Details */}
          <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid rgba(0,0,0,0.05)', flex: 1 }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.1rem', marginBottom: '16px' }}>
              <Clock size={18} color="var(--primary-light)" /> 
              Schedule for {selectedDayData.day}, Oct {selectedDayData.date}
            </h3>
            
            {selectedDayData.schedule.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {selectedDayData.schedule.map((item, idx) => (
                  <div key={idx} style={{ 
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '12px 16px', backgroundColor: 'rgba(255,255,255,0.5)',
                    borderRadius: '8px', borderLeft: `4px solid ${item.type === 'warning' ? 'var(--accent-danger)' : item.type === 'exam' ? 'var(--accent-purple)' : 'var(--primary-light)'}`
                  }}>
                    <div>
                      <div style={{ fontWeight: 600, color: item.type === 'warning' ? 'var(--accent-danger)' : 'var(--text-main)' }}>
                        {item.subject}
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{item.room}</div>
                    </div>
                    <div className={`badge ${item.type === 'warning' ? 'badge-danger' : item.type === 'exam' ? 'badge-purple' : 'badge-blue'}`}>
                      {item.time}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0' }}>
                No events scheduled for this day! Relax. 🌴
              </div>
            )}
          </div>
        </div>

        {/* Performance Analytics */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={24} /> Subject Performance
          </h2>
          <div className="chart-container" style={{ flex: 1, marginTop: '24px' }}>
            {performanceData.map((item, idx) => (
              <div key={idx} className="chart-bar-wrapper">
                <span className="chart-value">{item.score}%</span>
                <div className="chart-bar" style={{ height: `${item.score}%`, background: `linear-gradient(to top, var(--primary-light), var(--${item.color === 'blue' ? 'primary' : 'accent-purple'}))` }}></div>
                <span className="chart-label" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '60px' }}>{item.subject}</span>
              </div>
            ))}
          </div>
        </div>

        {/* AI Study Planner */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="glass-card ai-glow-card">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-purple)', marginBottom: '16px' }}>
              <Sparkles size={24} /> AI Study Coach
            </h2>
            <p style={{ margin: '0 0 16px 0', lineHeight: 1.6, color: 'var(--text-main)' }}>
              I noticed your <strong>{weakestSubject.subject}</strong> grade is at {weakestSubject.score}%. 
              Don't worry, I've generated a customized recovery plan for you!
            </p>
            
            {isGeneratingPlan ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--text-muted)', padding: '16px', background: 'rgba(255,255,255,0.5)', borderRadius: '8px' }}>
                <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} /> Generating your personalized planner...
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
                {studyPlan.map((plan, idx) => (
                  <div key={idx} style={{ padding: '12px', background: 'rgba(255,255,255,0.6)', borderRadius: '8px', borderLeft: '3px solid var(--accent-purple)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <strong style={{ color: 'var(--text-main)' }}>{plan.day}</strong>
                      <span style={{ fontSize: '0.85rem', color: 'var(--accent-purple)', fontWeight: 600 }}>{plan.focus}</span>
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                      {plan.tasks.map((task, tIdx) => <li key={tIdx}>{task}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn-primary" style={{ background: 'var(--accent-purple)', flex: 1 }} onClick={handleGenerateQuiz} disabled={isGeneratingQuiz}>
                {isGeneratingQuiz ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : 'Take Practice Quiz'}
              </button>
              <button className="btn-outline" style={{ flex: 1 }} onClick={openChatTutor}>
                <MessageSquare size={18} /> Chat Tutor
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Classrooms Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px' }}>
        
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <BookOpen size={24} /> My Classrooms
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {performanceData.map(subject => (
              <div 
                key={subject.id} className="glass-card interactive" 
                style={{ cursor: 'pointer', borderColor: selectedSubject?.id === subject.id ? `var(--primary)` : undefined, boxShadow: selectedSubject?.id === subject.id ? '0 8px 24px rgba(0,0,0,0.08)' : undefined }}
                onClick={() => setSelectedSubject(subject)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '1.2rem', margin: 0 }}>{subject.name}</h3>
                  <div className={`badge badge-blue`}><GraduationCap size={14} style={{ marginRight: '4px' }}/> {subject.teacher}</div>
                </div>
                <div style={{ marginTop: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    <span>Course Progress</span>
                    <span>{subject.progress}%</span>
                  </div>
                  <div className="progress-bar-container">
                    <div className="progress-bar-fill" style={{ width: `${subject.progress}%`, background: 'var(--primary)' }}></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Lessons Timeline */}
        {selectedSubject && (
          <div className="glass-panel" style={{ padding: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(0,0,0,0.1)', paddingBottom: '16px', marginBottom: '24px' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layout size={24} color={`var(--primary)`} /> 
                {selectedSubject.name} Syllabus
              </h2>
              <button className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.9rem' }} onClick={() => showToast(`▶️ Opening last lesson for ${selectedSubject.name}...`)}>
                <PlayCircle size={18} /> Resume Last Lesson
              </button>
            </div>
            
            <div className="timeline">
              {selectedSubject.lessons.map((lesson: any, idx: number) => (
                <div key={idx} className={`timeline-item ${lesson.status === 'completed' ? 'completed' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', color: lesson.status === 'completed' ? 'var(--text-main)' : 'var(--primary)' }}>
                        {lesson.title}
                      </h3>
                      <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {lesson.status === 'completed' ? `Completed on ${lesson.date}` : `Scheduled for ${lesson.date}`}
                      </p>
                    </div>
                    <span className={`badge ${lesson.status === 'completed' ? 'badge-green' : 'badge-blue'}`} style={{ textTransform: 'capitalize' }}>
                      {lesson.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
