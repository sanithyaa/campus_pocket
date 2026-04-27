import { useState, useEffect } from 'react';
import VoiceAgent from '../components/VoiceAgent';
import { supabase } from '../lib/supabase';
import { AlertCircle, CreditCard, Calendar, BookOpen, TrendingUp, CalendarOff, ShieldAlert, ShieldCheck, Activity, Loader2, Users, MessageSquare, Send, X, AlertTriangle } from 'lucide-react';

const SHARED_HOLIDAYS = [
  { title: "Thanksgiving Break", date: "Nov 25 - Nov 29", daysLeft: 12 },
  { title: "Winter Recess", date: "Dec 20 - Jan 3", daysLeft: 37 }
];

export default function ParentPortal() {
  const [childrenData, setChildrenData] = useState<any[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  const [activeAlerts, setActiveAlerts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Messaging Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<any>(null);
  const [messageText, setMessageText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    fetchParentData();
  }, []);

  useEffect(() => {
    if (activeChildId && childrenData.length > 0) {
      const activeChild = childrenData.find(c => c.id === activeChildId);
      if (activeChild) {
        setActiveAlerts(activeChild.alerts);
      }
    }
  }, [activeChildId, childrenData]);

  const fetchParentData = async () => {
    setIsLoading(true);
    try {
      // 1. Get Parent (Hardcoded to parent1@test.com for MVP demo)
      const { data: parentData, error: parentErr } = await supabase
        .from('users')
        .select('*')
        .eq('email', 'parent1@test.com')
        .single();
      
      if (parentErr || !parentData) throw new Error("Could not find parent profile.");

      // 2. Get Linked Students
      const { data: links, error: linkErr } = await supabase
        .from('parent_student_link')
        .select('student_id')
        .eq('parent_id', parentData.id);
      
      if (linkErr || !links || links.length === 0) throw new Error("No children found.");

      const studentIds = links.map(l => l.student_id);

      // 3. Fetch Student Profiles
      const { data: studentsData, error: stuErr } = await supabase
        .from('users')
        .select('*')
        .in('id', studentIds);

      if (stuErr) throw stuErr;

      // 4. Assemble Data for each child
      const assembledChildren = await Promise.all(studentsData.map(async (student) => {
        // Fetch Attendance
        const { data: attendanceData } = await supabase
          .from('attendance')
          .select('status')
          .eq('student_id', student.id);
        
        let totalClasses = 0;
        let classesAttended = 0;
        let classesMissed = 0;
        
        if (attendanceData) {
          totalClasses = attendanceData.length;
          classesAttended = attendanceData.filter(a => a.status === 'present').length;
          classesMissed = attendanceData.filter(a => a.status === 'absent' || a.status === 'late').length;
        }
        const attendanceRate = totalClasses > 0 ? Math.round((classesAttended / totalClasses) * 100) : 100;

        // Fetch Fees
        const { data: feesData } = await supabase
          .from('fees')
          .select('*')
          .eq('student_id', student.id);
        
        let paid = 0;
        let pending = 0;
        let paidReason = "No Payments";
        let pendingReason = "None";

        if (feesData) {
          feesData.forEach(fee => {
            if (fee.status === 'PAID') {
              paid += fee.amount;
              paidReason = fee.description;
            } else {
              pending += fee.amount;
              pendingReason = fee.description;
            }
          });
        }

        // Fetch Assignments & Generate Subjects Progress
        const { data: assignmentData } = await supabase
          .from('assignment_submissions')
          .select('*, classrooms(name)')
          .eq('student_id', student.id);

        let subjectsMap: any = {};
        if (assignmentData) {
          assignmentData.forEach(sub => {
            const className = sub.classrooms?.name || 'General';
            if (!subjectsMap[className]) subjectsMap[className] = { scores: [], maxScores: [], exams: [] };
            subjectsMap[className].scores.push(sub.score);
            subjectsMap[className].maxScores.push(sub.max_score);
            subjectsMap[className].exams.push({
              title: sub.assignment_name,
              score: sub.score,
              maxScore: sub.max_score,
              percentage: Math.round((sub.score / sub.max_score) * 100)
            });
          });
        }

        const subjects = Object.keys(subjectsMap).map((className) => {
          const totalScore = subjectsMap[className].scores.reduce((a:number, b:number) => a + b, 0);
          const totalMax = subjectsMap[className].maxScores.reduce((a:number, b:number) => a + b, 0);
          const percent = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 100;
          
          let grade = "C";
          let color = "warning";
          if (percent >= 90) { grade = "A"; color = "green"; }
          else if (percent >= 80) { grade = "B"; color = "blue"; }
          
          // AI Projection Logic (Mock algorithm based on current percent)
          let projectedGrade = grade;
          let trend = "stable"; // stable, up, down
          if (percent >= 85 && percent < 90) { projectedGrade = "A-"; trend = "up"; }
          else if (percent >= 75 && percent < 80) { projectedGrade = "B+"; trend = "up"; }
          else if (percent < 70) { trend = "down"; }
          else if (percent >= 95) { projectedGrade = "A+"; trend = "up"; }

          return {
            name: className,
            grade: grade,
            score: percent,
            progress: Math.floor(Math.random() * 40) + 40,
            color: color,
            exams: subjectsMap[className].exams,
            projection: {
              grade: projectedGrade,
              trend: trend
            }
          };
        });

        // Fetch Teachers via Classroom Memberships
        const { data: membershipData } = await supabase
          .from('classroom_memberships')
          .select('classrooms(name, teacher_name)')
          .eq('student_id', student.id);
        
        let teachers: any[] = [];
        if (membershipData) {
          membershipData.forEach(mem => {
            const classroom: any = mem.classrooms;
            if (classroom) {
              teachers.push({
                subject: classroom.name,
                name: classroom.teacher_name
              });
            }
          });
        }

        // Determine active alerts
        let alerts = [];
        if (classesMissed > 0) {
          alerts.push({
            id: 1, type: "danger", title: "Proactive Alert: Missed Classes", 
            message: `${student.full_name.split(' ')[0]} has missed ${classesMissed} classes recently. Please review attendance.`, 
            date: "Recent"
          });
        }

        return {
          id: student.id,
          studentName: student.full_name,
          grade: "High School",
          overallGrade: subjects.length > 0 ? subjects[0].grade : "B",
          attendanceRate: `${attendanceRate}%`,
          attendanceDetails: { totalClasses, classesAttended, classesMissed },
          teacherNote: "Doing well, but keep an eye on attendance.",
          fees: { paid, paidReason, pending, pendingReason },
          alerts: alerts,
          teachers: teachers,
          assignments: [
            { subject: "General", title: "Upcoming Homework", dueDate: "Tomorrow", urgency: "medium" } 
          ],
          subjects: subjects.length > 0 ? subjects : [
            { name: "General Education", grade: "B", score: 85, progress: 50, color: "blue" }
          ]
        };
      }));

      setChildrenData(assembledChildren);
      if (assembledChildren.length > 0) setActiveChildId(assembledChildren[0].id);

    } catch (error) {
      console.error("Error fetching parent data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const dismissAlert = (id: number) => {
    setActiveAlerts(activeAlerts.filter(alert => alert.id !== id));
  };

  const openMessageModal = (teacher: any) => {
    setSelectedTeacher(teacher);
    setMessageText("");
    setIsModalOpen(true);
  };

  const handleSendMessage = () => {
    setIsSending(true);
    setTimeout(() => {
      setIsSending(false);
      setIsModalOpen(false);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    }, 1500);
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <Loader2 className="animate-pulse-danger" size={64} style={{ color: 'var(--primary)', animation: 'spin 1s linear infinite' }} />
        <h2 style={{ marginTop: '24px', color: 'var(--text-main)' }}>Syncing with Supabase Cloud...</h2>
        <p style={{ color: 'var(--text-muted)' }}>Fetching live data for your children.</p>
      </div>
    );
  }

  if (childrenData.length === 0 || !activeChildId) {
    return (
      <div style={{ textAlign: 'center', marginTop: '40px' }}>
        <h2>No children found.</h2>
        <p>Ensure the database is seeded and parent_student_link is populated.</p>
      </div>
    );
  }

  const activeChild = childrenData.find(c => c.id === activeChildId)!;

  // Risk Logic
  const attendanceNum = parseInt(activeChild.attendanceRate.replace('%', ''));
  let riskLevel = "Low Risk";
  let riskColor = "var(--accent)";
  let riskIcon = <ShieldCheck size={28} color="var(--accent)" />;
  let precautions = ["Excellent consistency. No action required.", "Praise the student for their perfect attendance record!"];

  if (attendanceNum < 80) {
    riskLevel = "High Risk";
    riskColor = "var(--accent-danger)";
    riskIcon = <ShieldAlert size={28} color="var(--accent-danger)" />;
    precautions = [
      "Schedule an urgent meeting with the school counselor.",
      "Review morning transportation methods to prevent tardiness.",
      "Check the student's health and sleep schedule."
    ];
  } else if (attendanceNum <= 90) {
    riskLevel = "Medium Risk";
    riskColor = "var(--accent-warning)";
    riskIcon = <Activity size={28} color="var(--accent-warning)" />;
    precautions = [
      "Monitor attendance closely for the next two weeks.",
      "Discuss recent absences with the student to ensure there are no underlying issues.",
      "Set an earlier morning alarm."
    ];
  }

  return (
    <div style={{ paddingBottom: '40px', position: 'relative' }}>
      {/* Success Toast */}
      {showToast && (
        <div style={{
          position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)',
          background: 'var(--accent)', color: 'white', padding: '16px 24px', borderRadius: '12px',
          boxShadow: '0 8px 32px rgba(34, 197, 94, 0.4)', zIndex: 1000,
          display: 'flex', alignItems: 'center', gap: '12px', fontWeight: 600,
          animation: 'slideUp 0.3s ease'
        }}>
          <ShieldCheck size={24} /> Message sent successfully!
        </div>
      )}

      {/* Message Teacher Modal */}
      {isModalOpen && selectedTeacher && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)',
          zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px'
        }}>
          <div className="glass-card" style={{ width: '100%', maxWidth: '600px', backgroundColor: 'var(--bg-main)', animation: 'slideUp 0.3s ease' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MessageSquare color="var(--primary)" /> Message {selectedTeacher.name}
              </h2>
              <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={24} />
              </button>
            </div>
            
            <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>Regarding {activeChild.studentName.split(' ')[0]}'s performance in {selectedTeacher.subject}.</p>
            
            <div style={{ marginBottom: '24px' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: '8px' }}>AI Quick Actions:</span>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button 
                  className="btn-outline" 
                  onClick={() => setMessageText(`Hello ${selectedTeacher.name},\n\nI'm reaching out to see in which specific areas ${activeChild.studentName.split(' ')[0]} needs to improve in ${selectedTeacher.subject}. I want to make sure we support them at home.\n\nThank you!`)}
                  style={{ fontSize: '0.85rem', padding: '6px 12px' }}
                >
                  Ask for Improvement Areas
                </button>
                <button 
                  className="btn-outline" 
                  onClick={() => setMessageText(`Hello ${selectedTeacher.name},\n\nCan we schedule a quick call to discuss ${activeChild.studentName.split(' ')[0]}'s recent progress in ${selectedTeacher.subject}?\n\nBest regards.`)}
                  style={{ fontSize: '0.85rem', padding: '6px 12px' }}
                >
                  Request a Call
                </button>
                <button 
                  className="btn-outline" 
                  onClick={() => setMessageText(`Hello ${selectedTeacher.name},\n\nI noticed ${activeChild.studentName.split(' ')[0]} has missed some classes recently. We are addressing this at home, but please let me know what material they need to catch up on.\n\nThanks!`)}
                  style={{ fontSize: '0.85rem', padding: '6px 12px' }}
                >
                  Discuss Recent Absence
                </button>
              </div>
            </div>

            <textarea 
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Type your message here..."
              style={{
                width: '100%', height: '150px', padding: '16px', borderRadius: '12px',
                border: '1px solid rgba(0,0,0,0.1)', backgroundColor: 'rgba(255,255,255,0.5)',
                color: 'var(--text-main)', fontSize: '1rem', resize: 'none', marginBottom: '24px'
              }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button className="btn-outline" onClick={() => setIsModalOpen(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleSendMessage} disabled={isSending || !messageText.trim()}>
                {isSending ? <Loader2 className="animate-pulse-danger" size={20} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={20} />}
                {isSending ? 'Sending...' : 'Send Message'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '24px', marginBottom: '24px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h1 style={{ margin: 0 }}>Parent Dashboard</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 12px', background: 'rgba(34, 197, 94, 0.1)', borderRadius: '999px', border: '1px solid rgba(34, 197, 94, 0.2)' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent)', animation: 'pulse 2s infinite' }}></div>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Live Sync</span>
            </div>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem', margin: '4px 0 0 0' }}>Monitor progress and stay connected.</p>
        </div>
        
        {/* Child Selector */}
        <div style={{ display: 'flex', gap: '8px', background: 'rgba(0,0,0,0.05)', padding: '6px', borderRadius: '99px' }}>
          {childrenData.map(child => (
            <button
              key={child.id}
              onClick={() => setActiveChildId(child.id)}
              style={{
                padding: '10px 24px',
                borderRadius: '99px',
                border: 'none',
                fontWeight: 600,
                fontSize: '1rem',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                backgroundColor: activeChildId === child.id ? 'var(--primary)' : 'transparent',
                color: activeChildId === child.id ? 'white' : 'var(--text-main)',
                boxShadow: activeChildId === child.id ? '0 4px 12px rgba(30, 58, 138, 0.3)' : 'none'
              }}
            >
              {child.studentName.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Proactive Auto Alerts */}
      {activeAlerts.map(alert => (
        <div key={alert.id} className="glass-card animate-pulse-danger" style={{ 
          marginBottom: '32px', 
          backgroundColor: 'rgba(239, 68, 68, 0.1)', 
          border: '1px solid var(--accent-danger)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '16px',
          padding: '24px'
        }}>
          <AlertCircle color="var(--accent-danger)" size={36} style={{ flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: 'var(--accent-danger)', fontSize: '1.2rem' }}>{alert.title}</h3>
              <span style={{ fontSize: '0.85rem', color: 'var(--accent-danger)', fontWeight: 600 }}>{alert.date}</span>
            </div>
            <p style={{ margin: '8px 0 0 0', color: 'var(--text-main)', fontSize: '1.05rem', lineHeight: 1.5 }}>{alert.message}</p>
            <div style={{ marginTop: '16px', display: 'flex', gap: '12px' }}>
              <button className="btn-primary" style={{ backgroundColor: 'var(--accent-danger)', padding: '8px 16px' }} onClick={() => dismissAlert(alert.id)}>Acknowledge</button>
            </div>
          </div>
        </div>
      ))}

      {/* Attendance Risk Report */}
      <div className="glass-card" style={{ marginBottom: '32px', borderColor: riskColor, boxShadow: `0 8px 32px ${riskColor}15` }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
          {riskIcon} Attendance & Risk Analysis Report
        </h2>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '32px' }}>
          {/* Circular Progress/Risk Visualizer */}
          <div style={{ flex: 1, minWidth: '250px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'rgba(255,255,255,0.5)', borderRadius: '16px' }}>
            <div style={{ 
              width: '150px', height: '150px', borderRadius: '50%', 
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: `12px solid ${riskColor}`,
              boxShadow: `inset 0 0 20px ${riskColor}30, 0 0 20px ${riskColor}30`
            }}>
              <div style={{ textAlign: 'center' }}>
                <span style={{ display: 'block', fontSize: '2.5rem', fontWeight: 800, color: riskColor, lineHeight: 1 }}>{activeChild.attendanceRate}</span>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{riskLevel}</span>
              </div>
            </div>
            <div style={{ marginTop: '24px', textAlign: 'center', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-around', fontSize: '0.9rem', fontWeight: 600 }}>
                <div style={{ color: 'var(--text-main)' }}>Total: {activeChild.attendanceDetails.totalClasses}</div>
                <div style={{ color: 'var(--accent)' }}>Attended: {activeChild.attendanceDetails.classesAttended}</div>
                <div style={{ color: 'var(--accent-danger)' }}>Missed: {activeChild.attendanceDetails.classesMissed}</div>
              </div>
            </div>
          </div>

          {/* Precautions List */}
          <div style={{ flex: 2, minWidth: '300px' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '16px', color: 'var(--text-main)' }}>AI Recommendations & Precautions</h3>
            <ul style={{ listStyleType: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {precautions.map((precaution, idx) => (
                <li key={idx} style={{ 
                  display: 'flex', alignItems: 'flex-start', gap: '12px', 
                  padding: '16px', background: `${riskColor}10`, 
                  borderRadius: '12px', borderLeft: `4px solid ${riskColor}` 
                }}>
                  <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: riskColor, color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.8rem', flexShrink: 0 }}>
                    {idx + 1}
                  </div>
                  <span style={{ lineHeight: 1.5, color: 'var(--text-main)' }}>{precaution}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '24px', marginBottom: '32px' }}>
        
        {/* Detailed Subject Progress */}
        <div className="glass-card" style={{ gridColumn: '1 / -1' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}><TrendingUp size={24} /> Academic Performance Detailed</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
            {activeChild.subjects.map((subject:any, idx:number) => (
              <div key={idx} style={{ padding: '16px', background: 'rgba(255,255,255,0.5)', borderRadius: '12px', border: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{subject.name}</h3>
                  <span className={`badge badge-${subject.color}`} style={{ fontSize: '1rem', padding: '4px 12px' }}>{subject.grade} ({subject.score}%)</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                  <span>Syllabus Completion</span>
                  <span>{subject.progress}%</span>
                </div>
                <div className="progress-bar-container" style={{ height: '6px' }}>
                  <div className="progress-bar-fill" style={{ width: `${subject.progress}%`, backgroundColor: `var(--accent-${subject.color})` }}></div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '24px', padding: '16px', background: 'rgba(0,0,0,0.02)', borderRadius: '8px', borderLeft: '4px solid var(--primary-light)' }}>
            <span style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '4px', fontSize: '0.9rem', fontWeight: 600 }}>Counselor's Note</span>
            <p style={{ margin: 0, fontStyle: 'italic', color: 'var(--text-main)', lineHeight: 1.5 }}>"{activeChild.teacherNote}"</p>
          </div>
        </div>

        {/* Scores & AI Projections */}
        <div className="glass-card" style={{ gridColumn: '1 / -1' }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
            <Activity size={24} color="var(--primary)" /> Scores & AI Projections
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {activeChild.subjects.map((subject: any, idx: number) => (
              <div key={idx} style={{ 
                background: 'rgba(255,255,255,0.4)', borderRadius: '12px', padding: '20px',
                border: '1px solid rgba(0,0,0,0.05)', display: 'flex', flexWrap: 'wrap', gap: '24px'
              }}>
                {/* Subject Header & Projection */}
                <div style={{ flex: '1 1 250px', borderRight: '1px solid rgba(0,0,0,0.1)', paddingRight: '20px' }}>
                  <h3 style={{ margin: '0 0 12px 0', fontSize: '1.2rem', color: 'var(--text-main)' }}>{subject.name}</h3>
                  <div style={{ padding: '12px', background: 'rgba(59, 130, 246, 0.05)', borderRadius: '8px', border: '1px solid var(--primary-light)' }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '4px', textTransform: 'uppercase' }}>
                      AI Projected Final Grade
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)', lineHeight: 1 }}>{subject.projection.grade}</span>
                      <span style={{ 
                        fontSize: '0.85rem', fontWeight: 'bold', padding: '4px 8px', borderRadius: '4px',
                        background: subject.projection.trend === 'up' ? 'rgba(34, 197, 94, 0.1)' : subject.projection.trend === 'down' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(156, 163, 175, 0.1)',
                        color: subject.projection.trend === 'up' ? 'var(--accent)' : subject.projection.trend === 'down' ? 'var(--accent-danger)' : 'var(--text-muted)'
                      }}>
                        {subject.projection.trend === 'up' ? '📈 Trending Up' : subject.projection.trend === 'down' ? '📉 Trending Down' : '➖ Stable'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Individual Exams/Quizzes */}
                <div style={{ flex: '2 1 400px' }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '0.95rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Recent Assignments</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
                    {subject.exams.map((exam: any, eIdx: number) => {
                      let badgeColor = "blue";
                      if (exam.percentage >= 90) badgeColor = "green";
                      else if (exam.percentage < 70) badgeColor = "danger";
                      else if (exam.percentage < 80) badgeColor = "warning";
                      
                      return (
                        <div key={eIdx} style={{ 
                          background: 'white', padding: '12px', borderRadius: '8px', 
                          borderLeft: `4px solid var(--accent-${badgeColor})`,
                          boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                        }}>
                          <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {exam.title}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{exam.score} / {exam.maxScore}</span>
                            <span className={`badge badge-${badgeColor}`} style={{ fontSize: '0.8rem', padding: '2px 8px' }}>{exam.percentage}%</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Teachers Directory */}
        <div className="glass-card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}><Users size={24} /> Teachers & Contacts</h2>
          {activeChild.teachers && activeChild.teachers.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {activeChild.teachers.map((teacher: any, idx: number) => (
                <div key={idx} style={{ 
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '16px', background: 'rgba(255,255,255,0.5)', borderRadius: '8px',
                  border: '1px solid rgba(0,0,0,0.05)'
                }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{teacher.name}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{teacher.subject}</div>
                  </div>
                  <button className="btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 12px' }} onClick={() => openMessageModal(teacher)}>
                    <MessageSquare size={16} /> Contact
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>No teachers assigned.</p>
          )}
        </div>

        {/* Pending Assignments Tracker */}
        <div className="glass-card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><BookOpen size={24} /> Pending Assignments</h2>
          {activeChild.assignments.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {activeChild.assignments.map((task:any, idx:number) => (
                <div key={idx} style={{ 
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '16px', background: 'rgba(255,255,255,0.5)', borderRadius: '8px',
                  borderLeft: `4px solid ${task.urgency === 'high' ? 'var(--accent-danger)' : task.urgency === 'medium' ? 'var(--accent-warning)' : 'var(--primary-light)'}`
                }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{task.title}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{task.subject}</div>
                  </div>
                  <div className={`badge ${task.urgency === 'high' ? 'badge-danger' : task.urgency === 'medium' ? 'badge-warning' : 'badge-blue'}`}>
                    Due {task.dueDate}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>No pending assignments.</p>
          )}
        </div>

        {/* Holidays & Notices */}
        <div className="glass-card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CalendarOff size={24} /> Notices & Holidays</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', background: 'rgba(59, 130, 246, 0.05)', borderRadius: '8px', color: 'var(--primary)' }}>
              <AlertTriangle size={20} />
              <span style={{ fontSize: '0.95rem', fontWeight: 500 }}>Parent-Teacher Conferences scheduled for Nov 10th.</span>
            </div>
            {SHARED_HOLIDAYS.map((holiday, idx) => (
              <div key={idx} style={{ 
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '16px', background: 'rgba(255,255,255,0.5)', borderRadius: '8px',
                border: '1px solid rgba(0,0,0,0.05)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Calendar color="var(--primary-light)" size={20} />
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{holiday.title}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{holiday.date}</div>
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  In <strong style={{ color: 'var(--text-main)' }}>{holiday.daysLeft}</strong> days
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Fee Management */}
        <div className="glass-card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CreditCard size={24} /> Fee Management</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(0,0,0,0.1)', paddingBottom: '16px' }}>
              <div>
                <div style={{ fontWeight: 600 }}>{activeChild.fees.paidReason}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Fall Semester</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: 'var(--accent)', fontWeight: 'bold' }}>PAID</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>${activeChild.fees.paid}</div>
              </div>
            </div>
            
            {activeChild.fees.pending > 0 ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '16px' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{activeChild.fees.pendingReason}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--accent-danger)' }}>Due in 5 days</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: 'var(--accent-danger)', fontWeight: 'bold' }}>PENDING</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: 600 }}>${activeChild.fees.pending}</div>
                  </div>
                </div>
                <button className="btn-primary" style={{ width: '100%', marginTop: 'auto' }}>Pay Outstanding Balance</button>
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
                No pending fees!
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Voice Agent Component connected with active child Context */}
      <VoiceAgent contextData={activeChild} />
    </div>
  );
}
