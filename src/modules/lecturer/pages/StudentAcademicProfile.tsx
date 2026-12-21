import React, { useState } from "react";
import { ArrowLeft, Award, CheckCircle2, AlertTriangle, BookOpen, Send, User } from "lucide-react";
import { lecturerApi, useLecturerWorkspaceSync } from "../services/lecturerApi";

interface StudentAcademicProfileProps {
  studentId: string;
  onBack: () => void;
}

export default function StudentAcademicProfile({ studentId, onBack }: StudentAcademicProfileProps) {
  useLecturerWorkspaceSync();
  const student = studentId ? lecturerApi.getStudentProfile(studentId) : undefined;
  const profile = lecturerApi.getProfile();
  const unitAssessments = lecturerApi.getAssessments();

  const [notes, setNotes] = useState<Array<{ id: string; date: string; author: string; text: string }>>([]);
  const [newNote, setNewNote] = useState("");

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    setNotes([
      {
        id: "note-" + Date.now(),
        date: new Date().toISOString().split("T")[0],
        author: profile.fullName || "Signed-in Lecturer",
        text: newNote.trim(),
      },
      ...notes,
    ]);
    setNewNote("");
  };

  if (!student) {
    return (
      <div className="space-y-6">
        <div className="page-heading">
          <div className="flex items-center gap-3">
            <button type="button" onClick={onBack} className="secondary-button py-1.5 px-3">
              <ArrowLeft size={15} /> Back to Register
            </button>
            <div>
              <span className="eyebrow">ACADEMIC PROFILE &amp; RECORD</span>
              <h1>Student Profile Unavailable</h1>
              <p>Select an enrolled student from an active class register to inspect academic progress.</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center space-y-2">
          <User size={28} className="mx-auto text-slate-400" />
          <p className="text-sm font-semibold text-slate-700">No student selected or student record is not enrolled yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} className="secondary-button py-1.5 px-3">
            <ArrowLeft size={15} /> Back to Register
          </button>
          <div>
            <span className="eyebrow">ACADEMIC PROFILE &amp; RECORD</span>
            <h1>{student.fullName}</h1>
            <p>
              Registration No: <strong className="font-mono text-blue-900">{student.registrationNumber}</strong> ·{" "}
              {student.courseName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {student.attendancePercentage >= 75 ? (
            <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg flex items-center gap-1.5">
              <CheckCircle2 size={14} /> Exam Eligible (≥ 75%)
            </span>
          ) : (
            <span className="px-3 py-1 bg-red-100 text-red-800 text-xs font-bold rounded-lg flex items-center gap-1.5">
              <AlertTriangle size={14} /> Attendance Deficit (&lt; 75%)
            </span>
          )}
        </div>
      </div>

      {/* TOP STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-semibold">Attendance Rate</span>
          <h2 className="text-2xl font-black text-slate-900 mt-1">{student.attendancePercentage}%</h2>
          <p className="text-[11px] text-slate-500 font-medium mt-1">Recorded session register average</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-semibold">Continuous Assessment</span>
          <h2 className="text-2xl font-black text-blue-900 mt-1">{student.catAverage}%</h2>
          <p className="text-[11px] text-slate-500 font-medium mt-1">Recorded CAT average</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-semibold">Enrolment Standing</span>
          <h2 className="text-xl font-bold text-slate-900 mt-1.5">{student.status}</h2>
          <p className="text-[11px] text-slate-500 font-medium mt-1">Registry Status</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-semibold">Study Cohort</span>
          <h2 className="text-xl font-bold text-slate-900 mt-1.5">{student.studyYear || "—"}</h2>
          <p className="text-[11px] text-slate-500 font-medium mt-1">{student.courseName}</p>
        </div>
      </div>

      {/* BREAKDOWN SECTIONS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* RECENT ASSESSMENTS */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 border-b pb-3 flex items-center gap-2">
            <Award size={16} className="text-blue-700" /> Unit Continuous Assessments
          </h3>

          {unitAssessments.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No continuous assessment records logged for this cohort yet.
            </p>
          ) : (
            <div className="space-y-3">
              {unitAssessments.map((a) => (
                <div key={a.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <strong className="text-slate-900 block">{a.title}</strong>
                    <span className="text-slate-500">{a.unitCode} · {a.availableUntil || a.createdAt.slice(0, 10)}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-blue-900 text-sm">{a.totalMarks} marks</span>
                    <span className="ml-2 font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[11px]">{a.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* LECTURER ADVISORY NOTES */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 border-b pb-3 flex items-center gap-2">
            <BookOpen size={16} className="text-purple-700" /> Lecturer Advisory Remarks
          </h3>

          <form onSubmit={handleAddNote} className="space-y-2">
            <textarea
              rows={2}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Record academic advisory observation or mentorship note..."
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            <button type="submit" className="primary-button text-xs py-1.5">
              <Send size={13} /> Save Advisory Note
            </button>
          </form>

          <div className="space-y-3 pt-2">
            {notes.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No advisory remarks added yet.</p>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 text-xs space-y-1">
                  <div className="flex justify-between items-center text-slate-500 text-[11px]">
                    <span className="font-semibold text-blue-900">{n.author}</span>
                    <span>{n.date}</span>
                  </div>
                  <p className="text-slate-800">{n.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
