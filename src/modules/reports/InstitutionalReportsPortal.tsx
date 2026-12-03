import React from 'react';

export default function InstitutionalReportsPortal() {
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-[#153B70]">Institutional Reports & Analytics</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Executive Dashboard</h3>
          <p className="text-sm text-slate-500 mt-1">Institutional KPIs and overview</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Admissions Reports</h3>
          <p className="text-sm text-slate-500 mt-1">Application and enrolment analytics</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Student Progression</h3>
          <p className="text-sm text-slate-500 mt-1">Academic progression and retention</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Examination Reports</h3>
          <p className="text-sm text-slate-500 mt-1">Exam performance and analytics</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Finance Reports</h3>
          <p className="text-sm text-slate-500 mt-1">Financial statements and summaries</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">HR Reports</h3>
          <p className="text-sm text-slate-500 mt-1">Staff and payroll analytics</p>
        </div>
      </div>
    </div>
  );
}