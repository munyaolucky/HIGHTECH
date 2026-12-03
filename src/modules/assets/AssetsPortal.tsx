import React from 'react';

export default function AssetsPortal() {
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-[#153B70]">Fixed Asset Register</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Asset Register</h3>
          <p className="text-sm text-slate-500 mt-1">Register and track fixed assets</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Asset Assignment</h3>
          <p className="text-sm text-slate-500 mt-1">Assign assets to staff/departments</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Maintenance Schedule</h3>
          <p className="text-sm text-slate-500 mt-1">Schedule and track maintenance</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Asset Disposal</h3>
          <p className="text-sm text-slate-500 mt-1">Manage asset disposal process</p>
        </div>
      </div>
    </div>
  );
}