require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function seed() {
  console.log("Starting database seeding...");

  // 1. Create Users (2 Parents, 4 Students)
  const { data: parents, error: parentErr } = await supabase.from('users').insert([
    { email: 'parent1@test.com', full_name: 'John Doe Sr.', role: 'parent' },
    { email: 'parent2@test.com', full_name: 'Jane Smith', role: 'parent' }
  ]).select();
  if (parentErr) throw parentErr;

  const { data: students, error: studentErr } = await supabase.from('users').insert([
    { email: 'student1@test.com', full_name: 'Johnny Doe', role: 'student' },
    { email: 'student2@test.com', full_name: 'Jimmy Doe', role: 'student' },
    { email: 'student3@test.com', full_name: 'Sarah Smith', role: 'student' },
    { email: 'student4@test.com', full_name: 'Sam Smith', role: 'student' }
  ]).select();
  if (studentErr) throw studentErr;

  console.log("Users created.");

  // 2. Link Parents to Students
  const { error: linkErr } = await supabase.from('parent_student_link').insert([
    { parent_id: parents[0].id, student_id: students[0].id },
    { parent_id: parents[0].id, student_id: students[1].id },
    { parent_id: parents[1].id, student_id: students[2].id },
    { parent_id: parents[1].id, student_id: students[3].id }
  ]);
  if (linkErr) throw linkErr;

  console.log("Parents linked to students.");

  // 3. Create Classrooms
  const { data: classrooms, error: classErr } = await supabase.from('classrooms').insert([
    { name: 'Math 101', teacher_name: 'Mr. Anderson' },
    { name: 'History 201', teacher_name: 'Mrs. Davis' },
    { name: 'Science 301', teacher_name: 'Dr. Brown' }
  ]).select();
  if (classErr) throw classErr;

  console.log("Classrooms created.");

  // 4. Classroom Memberships
  let memberships = [];
  students.forEach(student => {
    classrooms.forEach(classroom => {
      memberships.push({ student_id: student.id, classroom_id: classroom.id });
    });
  });
  const { error: memErr } = await supabase.from('classroom_memberships').insert(memberships);
  if (memErr) throw memErr;

  console.log("Classroom memberships created.");

  // 5. Class Sessions & Attendance
  const today = new Date().toISOString().split('T')[0];
  let sessions = [];
  let attendance = [];

  classrooms.forEach((classroom, index) => {
    sessions.push({
      classroom_id: classroom.id,
      session_date: today,
      start_time: `0${8 + index}:00:00`,
      period_number: index + 1 // period 1, 2, 3
    });
  });

  const { data: insertedSessions, error: sessErr } = await supabase.from('class_sessions').insert(sessions).select();
  if (sessErr) throw sessErr;

  students.forEach(student => {
    insertedSessions.forEach(session => {
      attendance.push({
        student_id: student.id,
        session_id: session.id,
        status: Math.random() > 0.2 ? 'present' : 'absent' // 80% attendance rate
      });
    });
  });

  const { error: attErr } = await supabase.from('attendance').insert(attendance);
  if (attErr) throw attErr;

  console.log("Sessions and Attendance created.");

  // 6. Assignment Submissions
  let submissions = [];
  students.forEach(student => {
    classrooms.forEach(classroom => {
      submissions.push({
        student_id: student.id,
        classroom_id: classroom.id,
        assignment_name: 'Midterm Exam',
        score: Math.floor(Math.random() * 41) + 60, // 60-100
        max_score: 100
      });
      submissions.push({
        student_id: student.id,
        classroom_id: classroom.id,
        assignment_name: 'Homework 1',
        score: Math.floor(Math.random() * 11) + 40, // 40-50
        max_score: 50
      });
    });
  });
  const { error: subErr } = await supabase.from('assignment_submissions').insert(submissions);
  if (subErr) throw subErr;

  console.log("Assignment submissions created.");

  // 7. Fees
  let fees = [];
  students.forEach(student => {
    fees.push({
      student_id: student.id,
      amount: 1500.00,
      description: 'Fall Semester Tuition',
      status: Math.random() > 0.5 ? 'PAID' : 'PENDING',
      due_date: '2026-09-01'
    });
  });
  const { error: feeErr } = await supabase.from('fees').insert(fees);
  if (feeErr) throw feeErr;

  console.log("Fees created.");
  console.log("Database seeded successfully!");
}

seed().catch(console.error);
