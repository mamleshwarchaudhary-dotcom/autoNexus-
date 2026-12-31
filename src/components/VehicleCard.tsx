import React, { useState } from 'react';
import { Heart, Scale, ShieldCheck, CarFront } from 'lucide-react';
import type { VehicleRecord } from '../types.ts';
import { formatMoneyFromInr } from '../lib/currencies.ts';

interface VehicleCardProps {
  vehicle: VehicleRecord;
  currency: string;
  isSaved: boolean;
  isCompared: boolean;
  onOpen: (id: number) => void;
  onToggleSave: (id: number) => void;
  onToggleCompare: (vehicle: VehicleRecord) => void;
  labels: {
    sponsored: string;
    verifiedDealer: string;
    inStock: string;
    units: string;
    exShowroom: string;
    compare: string;
    save: string;
    saved: string;
  };
}

export const VehicleCard: React.FC<VehicleCardProps> = ({
  vehicle,
  currency,
  isSaved,
  isCompared,
  onOpen,
  onToggleSave,
  onToggleCompare,
  labels,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const cover = vehicle.images?.[0];

  return (
    <article className="surface-card surface-card-hover rounded-xl overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={() => onOpen(vehicle.id)}
        className="relative aspect-[4/3] w-full bg-[#eef0f3] overflow-hidden text-left block focus-visible:outline-2"
      >
        {cover && !imgFailed ? (
          <img
            src={cover}
            alt={`${vehicle.manufacturer} ${vehicle.model} ${vehicle.variant}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#e9edf2] text-[#526072]">
            <CarFront className="w-10 h-10 mb-2 opacity-60" />
            <span className="text-xs font-medium">{vehicle.manufacturer} {vehicle.model}</span>
          </div>
        )}
      </button>

      <div className="p-4 flex flex-col flex-1 gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-[#526072] truncate">
              {vehicle.manufacturer} · {vehicle.mfgYear} · {vehicle.condition === 'new' ? 'New' : 'Pre-Owned'}
              {vehicle.isSponsored ? ` · ${labels.sponsored}` : ''}
            </p>
            <button
              type="button"
              onClick={() => onOpen(vehicle.id)}
              className="mt-0.5 text-left font-display font-semibold text-base text-[#0d1520] hover:text-[#1e5eff] transition-colors line-clamp-1"
            >
              {vehicle.model} {vehicle.variant}
            </button>
          </div>
        </div>

        <p className="text-xs text-[#526072] truncate">
          {vehicle.fuelType} · {vehicle.transmission} · {vehicle.seatingCapacity} Seats · {vehicle.mileageKmpl}
        </p>

        <div className="mt-auto pt-3 border-t border-[#eef0f3] flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] text-[#526072]">{labels.exShowroom}</p>
            <p className="font-mono tabular-nums font-semibold text-lg text-[#0d1520]">
              {formatMoneyFromInr(vehicle.exShowroomPriceInr, currency)}
            </p>
          </div>
          <div className="text-right text-[11px] text-[#526072] max-w-[140px]">
            <p className="truncate font-medium text-[#0d1520] inline-flex items-center gap-1 justify-end w-full">
              {vehicle.dealer?.verificationStatus === 'approved' && (
                <ShieldCheck className="w-3.5 h-3.5 text-[#1e5eff] shrink-0" />
              )}
              <span className="truncate">{vehicle.city}</span>
            </p>
            <p className="tabular-nums">
              {vehicle.stockStatus === 'available'
                ? `${vehicle.stockQuantity} ${labels.units} ${labels.inStock}`
                : vehicle.stockStatus}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onToggleSave(vehicle.id)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              isSaved
                ? 'bg-[#0d1520] text-white border-[#0d1520]'
                : 'bg-white text-[#0d1520] border-[#e2e6ec] hover:bg-[#f7f8fa]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
            {isSaved ? labels.saved : labels.save}
          </button>
          <button
            type="button"
            onClick={() => onToggleCompare(vehicle)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
              isCompared
                ? 'bg-[#1e5eff] text-white border-[#1e5eff]'
                : 'bg-white text-[#0d1520] border-[#e2e6ec] hover:bg-[#f7f8fa]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            {labels.compare}
          </button>
        </div>
      </div>
    </article>
  );
};
