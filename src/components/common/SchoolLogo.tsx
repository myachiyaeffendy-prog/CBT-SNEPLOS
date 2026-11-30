import React from 'react';
import { GraduationCap } from 'lucide-react';

interface SchoolLogoProps {
  logoUrl?: string;
  schoolName: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: 'w-9 h-9 rounded-lg',
  md: 'w-12 h-12 rounded-xl',
  lg: 'w-16 h-16 rounded-xl',
};

const ICON_SIZE_MAP = {
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
};

export const SchoolLogo: React.FC<SchoolLogoProps> = ({
  logoUrl,
  schoolName,
  size = 'md',
}) => {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  if (logoUrl && !failed) {
    return (
      <div
        className={`${SIZE_MAP[size]} border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0 p-1`}
      >
        <img
          src={logoUrl}
          alt={`Logo ${schoolName}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_MAP[size]} border border-blue-200 bg-blue-50 text-blue-700 flex items-center justify-center shrink-0`}
      aria-label={`Lambang ${schoolName}`}
    >
      <GraduationCap className={ICON_SIZE_MAP[size]} />
    </div>
  );
};
