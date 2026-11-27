import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface UserAvatarProps {
  src?: string | null;
  alt?: string;
  className?: string;
  verified?: boolean;
  gender?: 'male' | 'female';
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  alt = 'Avatar',
  className = 'w-10 h-10',
  verified = false,
  gender = 'male',
}) => {
  return (
    <div className={cn('relative w-fit flex-shrink-0', className)}>
      <div className="w-full h-full rounded-full ring-offset-background ring-2 ring-teal-600 ring-offset-2 dark:ring-teal-400 overflow-hidden bg-white">
        <img
          src={src || `/avatar-${gender}.png`}
          alt={alt}
          className="w-full h-full object-cover"
        />
      </div>
      {verified && (
        <span className="absolute -right-1.5 -bottom-1.5 inline-flex h-[40%] w-[40%] min-h-[14px] min-w-[14px] items-center justify-center rounded-full bg-teal-600 dark:bg-teal-400 border-2 border-white dark:border-gray-800">
          <Check className="h-[75%] w-[75%] text-white" strokeWidth={4} />
        </span>
      )}
    </div>
  );
};

function getInitials(name: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getContactAvatar(name: string, customAvatar?: string | null): string {
  if (customAvatar) return customAvatar;
  const femalePatterns = [
    /\b(sarah?|sara|nour|noor|fatma|fatima|maryam|mariam|salma|aya|ayah|yasmin|yasmine|nada|huda|reem|rim|mona|dina|rana|rania|layla|laila|marwa|eman|iman|habiba|menna|mai|may|nehal|nihal|dalia|samar|asmaa|asma)\b/i,
    /(سارة|ساره|نور|فاطمة|فاطمه|مريم|سلمى|سلمي|آية|ايه|ياسمين|ندى|ندي|هدى|هدي|ريم|منى|مني|دينا|رنا|رانيا|ليلى|ليلي|مروة|مروه|إيمان|ايمان|حبيبة|حبيبه|منة|منه|مي|نهال|داليا|سمر|أسماء|اسماء)/,
  ];
  const isFemale = femalePatterns.some((pattern) => pattern.test(name));
  return isFemale ? '/avatar-female.png' : '/avatar-male.png';
}

export interface ContactAvatarProps {
  name: string;
  avatarUrl?: string | null;
  className?: string;
}

export function ContactAvatar({ name, avatarUrl, className }: ContactAvatarProps) {
  const [error, setError] = useState(false);
  const avatarSrc = getContactAvatar(name, avatarUrl);

  if (error) {
    return (
      <div
        className={cn(
          'flex items-center justify-center bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs shadow-xs',
          className,
        )}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'overflow-hidden bg-slate-100 dark:bg-gray-800 border border-gray-100 dark:border-gray-800/80 shadow-2xs shrink-0',
        className,
      )}
    >
      <img
        src={avatarSrc}
        alt={name}
        className="w-full h-full object-cover"
        onError={() => setError(true)}
      />
    </div>
  );
}
