import React from 'react';
import { DistressPatternStatus } from '../../types';
import { ShieldCheck, AlertCircle, AlertTriangle } from 'lucide-react';

interface StatusBadgeProps {
  status: DistressPatternStatus;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md', showIcon = true }) => {
  let config = {
    label: 'Stable Pattern',
    bg: 'bg-emerald-50 border-emerald-300 text-emerald-800',
    icon: ShieldCheck,
  };

  if (status === 'changing') {
    config = {
      label: 'Changing Pattern',
      bg: 'bg-amber-50 border-amber-300 text-amber-900',
      icon: AlertTriangle,
    };
  } else if (status === 'concerning_trend') {
    config = {
      label: 'Possible Concerning Trend',
      bg: 'bg-rose-50 border-rose-300 text-rose-900',
      icon: AlertCircle,
    };
  }

  const IconComponent = config.icon;

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs font-semibold px-2.5 py-1',
    lg: 'text-sm font-semibold px-3 py-1.5',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border ${config.bg} ${sizeClasses[size]}`}>
      {showIcon && <IconComponent className={size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'} />}
      <span>{config.label}</span>
    </span>
  );
};
