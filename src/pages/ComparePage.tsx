import React from 'react';
import { Trash2, Plus, ArrowRight } from 'lucide-react';
import { formatExactMoney } from '../lib/currencies.ts';
import type { AppPage, VehicleRecord } from '../types.ts';

interface ComparePageProps {
  compareList: VehicleRecord[];
  currency: string;
  onRemove: (id: number) => void;
  onClear: () => void;
  onNavigate: (page: AppPage) => void;
}

export const ComparePage: React.FC<ComparePageProps> = ({
  compareList,
  currency,
  onRemove,
  onClear,
  onNavigate,
}) => {
  if (compareList.length === 0) {
    return (
      <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0d1520]">Compare Vehicles</h1>
        <p className="text-sm text-[#526072] max-w-md mx-auto">
          Select up to 3 vehicles from the marketplace to inspect prices, powertrains, dimensions, safety, and stock side by side.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ name: 'explore' })}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0d1520] text-white text-sm font-semibold hover:bg-[#1e5eff] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Browse Vehicles to Compare
        </button>
      </div>
    );
  }

  const rows: Array<{ label: string; get: (v: VehicleRecord) => string }> = [
    { label: 'Condition', get: (v) => (v.condition === 'new' ? 'New' : `Pre-Owned (${v.kmDriven.toLocaleString('en-IN')} km)`) },
    { label: 'Ex-Showroom Price', get: (v) => formatExactMoney(v.exShowroomPriceInr, currency) },
    { label: 'On-Road Estimate', get: (v) => formatExactMoney(v.onRoadPriceInr, currency) },
    { label: 'Fuel Type', get: (v) => v.fuelType },
    { label: 'Transmission', get: (v) => v.transmission },
    { label: 'Body Type', get: (v) => v.bodyType },
    { label: 'Engine Displacement', get: (v) => (v.displacementCc > 0 ? `${v.displacementCc} cc` : 'Electric') },
    { label: 'Horsepower', get: (v) => `${v.horsepower} PS` },
    { label: 'Torque', get: (v) => `${v.torqueNm} Nm` },
    { label: 'Mileage / Range', get: (v) => v.mileageKmpl },
    { label: 'Seating Capacity', get: (v) => `${v.seatingCapacity} seats` },
    { label: 'Boot Capacity', get: (v) => `${v.bootCapacityL} L` },
    { label: 'Dimensions (mm)', get: (v) => `${v.lengthMm} × ${v.widthMm} × ${v.heightMm}` },
    { label: 'Wheelbase', get: (v) => `${v.wheelbaseMm} mm` },
    { label: 'Airbags', get: (v) => String(v.airbags) },
    { label: 'Warranty', get: (v) => v.warrantyInfo },
    { label: 'Dealership City', get: (v) => v.city },
    { label: 'Available Stock', get: (v) => `${v.stockQuantity} units (${v.stockStatus})` },
    { label: '3D Model Available', get: (v) => (v.has3dModel ? 'Yes' : 'Gallery only') },
  ];

  return (
    <div className="max-w-[1240px] mx-auto px-4 md:px-6 py-8 md:py-12 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#0d1520]">Compare Vehicles</h1>
          <p className="text-sm text-[#526072] mt-1">Side-by-side comparison across up to 3 listings.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'explore' })}
            className="px-3 py-2 rounded-lg border border-[#e2e6ec] bg-white text-xs font-medium"
          >
            Add Vehicle
          </button>
          <button
            type="button"
            onClick={onClear}
            className="px-3 py-2 rounded-lg border border-[#e2e6ec] bg-white text-xs font-medium text-red-600 hover:bg-red-50"
          >
            Clear All
          </button>
        </div>
      </div>

      <div className="surface-card rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[680px]">
          <thead>
            <tr className="border-b border-[#e2e6ec] align-top">
              <th className="w-48 p-4 text-left text-xs font-medium text-[#526072]">Specification</th>
              {compareList.map((v) => (
                <th key={v.id} className="p-4 text-left w-64">
                  <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#eef0f3] mb-3">
                    <img src={v.images[0]} alt={v.model} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                  <p className="text-xs text-[#526072] font-normal">{v.manufacturer} · {v.mfgYear}</p>
                  <p className="font-display font-bold text-base text-[#0d1520]">{v.model} {v.variant}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'car', id: v.id })}
                      className="inline-flex items-center gap-1 text-[#1e5eff] font-medium hover:underline"
                    >
                      Details <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(v.id)}
                      className="inline-flex items-center gap-1 text-[#526072] hover:text-red-600"
                    >
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef0f3]">
            {rows.map((r) => (
              <tr key={r.label} className="hover:bg-[#f7f8fa]/70">
                <td className="p-3.5 text-xs font-medium text-[#526072]">{r.label}</td>
                {compareList.map((v) => (
                  <td key={v.id} className="p-3.5 text-sm font-medium text-[#0d1520] tabular-nums">
                    {r.get(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
