import React from 'react';

export default function InventoryPortal() {
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-[#153B70]">Inventory & Stores Management</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Stock Register</h3>
          <p className="text-sm text-slate-500 mt-1">View and manage stock items</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Stock Issues</h3>
          <p className="text-sm text-slate-500 mt-1">Issue stock to departments</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Stock Transfers</h3>
          <p className="text-sm text-slate-500 mt-1">Transfer stock between locations</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Stock Adjustments</h3>
          <p className="text-sm text-slate-500 mt-1">Adjust stock levels</p>
        </div>
      </div>
    </div>
  );
}