import React, { useState } from 'react';
import { Layers, ShoppingBag } from 'lucide-react';
import { formatRupiah } from '../lib/format';
import type { Listing } from '../types/lapus';

interface ListingCardProps {
  listing: Listing;
  onSelect: (listing: Listing) => void;
}

export const ListingCard: React.FC<ListingCardProps> = ({ listing, onSelect }) => {
  const [imgError, setImgError] = useState(false);
  const cover = listing.photos[0] || '';
  const photoCount = listing.photos.length;

  return (
    <button
      type="button"
      onClick={() => onSelect(listing)}
      className="group text-left w-full flex flex-col bg-white border border-[#E2E7E4] rounded-2xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#C7D1CC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5A41]"
    >
      <div className="relative aspect-[4/3] w-full bg-[#EFF2F0] overflow-hidden">
        {!imgError && cover ? (
          <img
            src={cover}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#EFF2F0] to-[#E2EAE6] text-[#56635E]">
            <ShoppingBag className="w-8 h-8 mb-2 opacity-60" />
            <span className="text-xs font-medium text-center line-clamp-2">{listing.title}</span>
          </div>
        )}

        {listing.status === 'sold' && (
          <div className="absolute inset-0 bg-[#111816]/55 flex items-center justify-center">
            <span className="px-3 py-1 rounded-lg bg-white text-[#111816] text-xs font-semibold">
              Terjual
            </span>
          </div>
        )}

        {photoCount > 1 && listing.status !== 'sold' && (
          <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/65 text-white text-[11px] font-medium tabular-nums">
            <Layers className="w-3 h-3" />
            {photoCount} foto
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-xs text-[#56635E] truncate">
          <span className="truncate">{listing.category}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{listing.condition}</span>
        </div>

        <h3 className="mt-1.5 font-display text-[15px] font-semibold text-[#111816] leading-snug line-clamp-2 min-h-[2.6em]">
          {listing.title}
        </h3>

        <p className="mt-2 font-mono text-[15px] font-semibold text-[#0F5A41] tabular-nums">
          {formatRupiah(listing.price)}
        </p>

        <div className="mt-auto pt-3 border-t border-[#EFF2F0] flex items-center justify-between gap-2 text-xs text-[#56635E]">
          <span className="truncate">
            {listing.sellerName} · Angk. {listing.sellerAngkatan}
          </span>
          <span className="shrink-0 font-medium text-[#111816]">COD</span>
        </div>
      </div>
    </button>
  );
};
