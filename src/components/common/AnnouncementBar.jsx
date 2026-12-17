import React from 'react';
import { Sparkles, Truck, Gift } from 'lucide-react';

export const AnnouncementBar = () => {
  return (
    <div className="announcement-bar d-flex justify-content-center align-items-center flex-wrap gap-2 gap-md-3 px-2 px-md-3">
      <div className="d-flex align-items-center gap-1">
        <Sparkles size={14} className="text-warning flex-shrink-0" />
        <span>Use code <strong>TOYJOY10</strong> for 10% OFF!</span>
      </div>
      <span className="d-none d-sm-inline opacity-75">|</span>
      <div className="d-none d-sm-flex align-items-center gap-1">
        <Truck size={14} className="flex-shrink-0" />
        <span><strong>FREE Shipping</strong> on orders above ₹999</span>
      </div>
      <span className="d-none d-xl-inline opacity-75">|</span>
      <div className="d-none d-xl-flex align-items-center gap-1">
        <Gift size={14} className="text-warning flex-shrink-0" />
        <span>Safe &amp; Non-Toxic Certified Toys</span>
      </div>
    </div>
  );
};

export default AnnouncementBar;
