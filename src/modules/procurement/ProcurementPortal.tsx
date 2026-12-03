import React from 'react';

export default function ProcurementPortal() {
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-[#153B70]">Procurement & Supply Chain</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Purchase Requisitions</h3>
          <p className="text-sm text-slate-500 mt-1">Create and track purchase requisitions</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Purchase Orders</h3>
          <p className="text-sm text-slate-500 mt-1">Generate and manage LPOs</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Goods Received</h3>
          <p className="text-sm text-slate-500 mt-1">Record goods received notes</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4 border border-slate-200">
          <h3 className="font-semibold text-[#153B70]">Suppliers</h3>
          <p className="text-sm text-slate-500 mt-1">Manage supplier registry</p>
        </div>
      </div>
    </div>
  );
}