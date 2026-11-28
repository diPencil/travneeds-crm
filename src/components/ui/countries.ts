export interface Country {
  code: string;
  dialCode: string;
  nameEn: string;
  nameAr: string;
}

export const COUNTRIES: Country[] = [
  // Primary Middle East & Arab Countries
  { code: 'EG', dialCode: '+20', nameEn: 'Egypt', nameAr: 'مصر' },
  { code: 'SA', dialCode: '+966', nameEn: 'Saudi Arabia', nameAr: 'المملكة العربية السعودية' },
  {
    code: 'AE',
    dialCode: '+971',
    nameEn: 'United Arab Emirates',
    nameAr: 'الإمارات العربية المتحدة',
  },
  { code: 'KW', dialCode: '+965', nameEn: 'Kuwait', nameAr: 'الكويت' },
  { code: 'QA', dialCode: '+974', nameEn: 'Qatar', nameAr: 'قطر' },
  { code: 'OM', dialCode: '+968', nameEn: 'Oman', nameAr: 'عُمان' },
  { code: 'BH', dialCode: '+973', nameEn: 'Bahrain', nameAr: 'البحرين' },
  { code: 'JO', dialCode: '+962', nameEn: 'Jordan', nameAr: 'الأردن' },
  { code: 'LB', dialCode: '+961', nameEn: 'Lebanon', nameAr: 'لبنان' },
  { code: 'IQ', dialCode: '+964', nameEn: 'Iraq', nameAr: 'العراق' },
  { code: 'SY', dialCode: '+963', nameEn: 'Syria', nameAr: 'سوريا' },
  { code: 'YE', dialCode: '+967', nameEn: 'Yemen', nameAr: 'اليمن' },
  { code: 'PS', dialCode: '+970', nameEn: 'Palestine', nameAr: 'فلسطين' },
  { code: 'MA', dialCode: '+212', nameEn: 'Morocco', nameAr: 'المغرب' },
  { code: 'TN', dialCode: '+216', nameEn: 'Tunisia', nameAr: 'تونس' },
  { code: 'DZ', dialCode: '+213', nameEn: 'Algeria', nameAr: 'الجزائر' },
  { code: 'LY', dialCode: '+218', nameEn: 'Libya', nameAr: 'ليبيا' },
  { code: 'SD', dialCode: '+249', nameEn: 'Sudan', nameAr: 'السودان' },

  // Key Travel Destinations & Global
  { code: 'TR', dialCode: '+90', nameEn: 'Turkey', nameAr: 'تركيا' },
  { code: 'US', dialCode: '+1', nameEn: 'United States', nameAr: 'الولايات المتحدة' },
  { code: 'GB', dialCode: '+44', nameEn: 'United Kingdom', nameAr: 'المملكة المتحدة' },
  { code: 'CA', dialCode: '+1', nameEn: 'Canada', nameAr: 'كندا' },
  { code: 'DE', dialCode: '+49', nameEn: 'Germany', nameAr: 'ألمانيا' },
  { code: 'FR', dialCode: '+33', nameEn: 'France', nameAr: 'فرنسا' },
  { code: 'IT', dialCode: '+39', nameEn: 'Italy', nameAr: 'إيطاليا' },
  { code: 'ES', dialCode: '+34', nameEn: 'Spain', nameAr: 'إسبانيا' },
  { code: 'NL', dialCode: '+31', nameEn: 'Netherlands', nameAr: 'هولندا' },
  { code: 'CH', dialCode: '+41', nameEn: 'Switzerland', nameAr: 'سويسرا' },
  { code: 'GR', dialCode: '+30', nameEn: 'Greece', nameAr: 'اليونان' },
  { code: 'RU', dialCode: '+7', nameEn: 'Russia', nameAr: 'روسيا' },
  { code: 'CN', dialCode: '+86', nameEn: 'China', nameAr: 'الصين' },
  { code: 'IN', dialCode: '+91', nameEn: 'India', nameAr: 'الهند' },
  { code: 'PK', dialCode: '+92', nameEn: 'Pakistan', nameAr: 'باكستان' },
  { code: 'ID', dialCode: '+62', nameEn: 'Indonesia', nameAr: 'إندونيسيا' },
  { code: 'MY', dialCode: '+60', nameEn: 'Malaysia', nameAr: 'ماليزيا' },
  { code: 'TH', dialCode: '+66', nameEn: 'Thailand', nameAr: 'تايلاند' },
  { code: 'JP', dialCode: '+81', nameEn: 'Japan', nameAr: 'اليابان' },
  { code: 'KR', dialCode: '+82', nameEn: 'South Korea', nameAr: 'كوريا الجنوبية' },
  { code: 'AU', dialCode: '+61', nameEn: 'Australia', nameAr: 'أستراليا' },
  { code: 'BR', dialCode: '+55', nameEn: 'Brazil', nameAr: 'البرازيل' },
  { code: 'ZA', dialCode: '+27', nameEn: 'South Africa', nameAr: 'جنوب أفريقيا' },

  // Alphabetical list of countries (including those from user screenshot)
  { code: 'AF', dialCode: '+93', nameEn: 'Afghanistan', nameAr: 'أفغانستان' },
  { code: 'AL', dialCode: '+355', nameEn: 'Albania', nameAr: 'ألبانيا' },
  { code: 'AD', dialCode: '+376', nameEn: 'Andorra', nameAr: 'أندورا' },
  { code: 'AO', dialCode: '+244', nameEn: 'Angola', nameAr: 'أنغولا' },
  { code: 'AR', dialCode: '+54', nameEn: 'Argentina', nameAr: 'الأرجنتين' },
  { code: 'AM', dialCode: '+374', nameEn: 'Armenia', nameAr: 'أرمينيا' },
  { code: 'AT', dialCode: '+43', nameEn: 'Austria', nameAr: 'النمسا' },
  { code: 'AZ', dialCode: '+994', nameEn: 'Azerbaijan', nameAr: 'أذربيجان' },
  { code: 'BD', dialCode: '+880', nameEn: 'Bangladesh', nameAr: 'بنغلاديش' },
  { code: 'BE', dialCode: '+32', nameEn: 'Belgium', nameAr: 'بلجيكا' },
  { code: 'BA', dialCode: '+387', nameEn: 'Bosnia and Herzegovina', nameAr: 'البوسنة والهرسك' },
  { code: 'BG', dialCode: '+359', nameEn: 'Bulgaria', nameAr: 'بلغاريا' },
  { code: 'CL', dialCode: '+56', nameEn: 'Chile', nameAr: 'تشيلي' },
  { code: 'CO', dialCode: '+57', nameEn: 'Colombia', nameAr: 'كولومبيا' },
  { code: 'HR', dialCode: '+385', nameEn: 'Croatia', nameAr: 'كرواتيا' },
  { code: 'CY', dialCode: '+357', nameEn: 'Cyprus', nameAr: 'قبرص' },
  { code: 'CZ', dialCode: '+420', nameEn: 'Czech Republic', nameAr: 'جمهورية التشيك' },
  { code: 'DK', dialCode: '+45', nameEn: 'Denmark', nameAr: 'الدنمارك' },
  { code: 'DM', dialCode: '+1767', nameEn: 'Dominica', nameAr: 'دومينيكا' },
  { code: 'DO', dialCode: '+1809', nameEn: 'Dominican Republic', nameAr: 'جمهورية الدومينيكان' },
  { code: 'EC', dialCode: '+593', nameEn: 'Ecuador', nameAr: 'الإكوادور' },
  { code: 'SV', dialCode: '+503', nameEn: 'El Salvador', nameAr: 'السلفادور' },
  { code: 'GQ', dialCode: '+240', nameEn: 'Equatorial Guinea', nameAr: 'غينيا الاستوائية' },
  { code: 'ER', dialCode: '+291', nameEn: 'Eritrea', nameAr: 'إريتريا' },
  { code: 'EE', dialCode: '+372', nameEn: 'Estonia', nameAr: 'إستونيا' },
  { code: 'ET', dialCode: '+251', nameEn: 'Ethiopia', nameAr: 'إثيوبيا' },
  { code: 'FI', dialCode: '+358', nameEn: 'Finland', nameAr: 'فنلندا' },
  { code: 'GE', dialCode: '+995', nameEn: 'Georgia', nameAr: 'جورجيا' },
  { code: 'GH', dialCode: '+233', nameEn: 'Ghana', nameAr: 'غانا' },
  { code: 'HK', dialCode: '+852', nameEn: 'Hong Kong', nameAr: 'هونغ كونغ' },
  { code: 'HU', dialCode: '+36', nameEn: 'Hungary', nameAr: 'المجر' },
  { code: 'IS', dialCode: '+354', nameEn: 'Iceland', nameAr: 'آيسلندا' },
  { code: 'IE', dialCode: '+353', nameEn: 'Ireland', nameAr: 'أيرلندا' },
  { code: 'KZ', dialCode: '+7', nameEn: 'Kazakhstan', nameAr: 'كازاخستان' },
  { code: 'KE', dialCode: '+254', nameEn: 'Kenya', nameAr: 'كينيا' },
  { code: 'LU', dialCode: '+352', nameEn: 'Luxembourg', nameAr: 'لوكسمبورغ' },
  { code: 'MV', dialCode: '+960', nameEn: 'Maldives', nameAr: 'المالديف' },
  { code: 'MT', dialCode: '+356', nameEn: 'Malta', nameAr: 'مالطا' },
  { code: 'MX', dialCode: '+52', nameEn: 'Mexico', nameAr: 'المكسيك' },
  { code: 'NG', dialCode: '+234', nameEn: 'Nigeria', nameAr: 'نيجيريا' },
  { code: 'NO', dialCode: '+47', nameEn: 'Norway', nameAr: 'النرويج' },
  { code: 'NZ', dialCode: '+64', nameEn: 'New Zealand', nameAr: 'نيوزيلندا' },
  { code: 'PH', dialCode: '+63', nameEn: 'Philippines', nameAr: 'الفلبين' },
  { code: 'PL', dialCode: '+48', nameEn: 'Poland', nameAr: 'بولندا' },
  { code: 'PT', dialCode: '+351', nameEn: 'Portugal', nameAr: 'البرتغال' },
  { code: 'RO', dialCode: '+40', nameEn: 'Romania', nameAr: 'رومانيا' },
  { code: 'RS', dialCode: '+381', nameEn: 'Serbia', nameAr: 'صربيا' },
  { code: 'SG', dialCode: '+65', nameEn: 'Singapore', nameAr: 'سنغافورة' },
  { code: 'SE', dialCode: '+46', nameEn: 'Sweden', nameAr: 'السويد' },
  { code: 'TZ', dialCode: '+255', nameEn: 'Tanzania', nameAr: 'تنزانيا' },
  { code: 'UA', dialCode: '+380', nameEn: 'Ukraine', nameAr: 'أوكرانيا' },
  { code: 'UZ', dialCode: '+998', nameEn: 'Uzbekistan', nameAr: 'أوزبكستان' },
  { code: 'VN', dialCode: '+84', nameEn: 'Vietnam', nameAr: 'فيتنام' },

  // Remaining Arab Countries
  { code: 'MR', dialCode: '+222', nameEn: 'Mauritania', nameAr: 'موريتانيا' },
  { code: 'SO', dialCode: '+252', nameEn: 'Somalia', nameAr: 'الصومال' },
  { code: 'DJ', dialCode: '+253', nameEn: 'Djibouti', nameAr: 'جيبوتي' },
  { code: 'KM', dialCode: '+269', nameEn: 'Comoros', nameAr: 'جزر القمر' },

  // Additional European Countries
  { code: 'SK', dialCode: '+421', nameEn: 'Slovakia', nameAr: 'سلوفاكيا' },
  { code: 'SI', dialCode: '+386', nameEn: 'Slovenia', nameAr: 'سلوفينيا' },
  { code: 'LT', dialCode: '+370', nameEn: 'Lithuania', nameAr: 'ليتوانيا' },
  { code: 'LV', dialCode: '+371', nameEn: 'Latvia', nameAr: 'لاتفيا' },
  { code: 'MD', dialCode: '+373', nameEn: 'Moldova', nameAr: 'مولدوفا' },
  { code: 'ME', dialCode: '+382', nameEn: 'Montenegro', nameAr: 'الجبل الأسود' },
  { code: 'MK', dialCode: '+389', nameEn: 'North Macedonia', nameAr: 'مقدونيا الشمالية' },
  { code: 'BY', dialCode: '+375', nameEn: 'Belarus', nameAr: 'بيلاروسيا' },
  { code: 'MC', dialCode: '+377', nameEn: 'Monaco', nameAr: 'موناكو' },
  { code: 'SM', dialCode: '+378', nameEn: 'San Marino', nameAr: 'سان مارينو' },
  { code: 'LI', dialCode: '+423', nameEn: 'Liechtenstein', nameAr: 'ليختنشتاين' },
  { code: 'VA', dialCode: '+379', nameEn: 'Vatican City', nameAr: 'الفاتيكان' },

  // Additional Americas Countries
  { code: 'PE', dialCode: '+51', nameEn: 'Peru', nameAr: 'بيرو' },
  { code: 'VE', dialCode: '+58', nameEn: 'Venezuela', nameAr: 'فنزويلا' },
  { code: 'CR', dialCode: '+506', nameEn: 'Costa Rica', nameAr: 'كوستاريكا' },
  { code: 'PA', dialCode: '+507', nameEn: 'Panama', nameAr: 'بنما' },
  { code: 'UY', dialCode: '+598', nameEn: 'Uruguay', nameAr: 'أوروغواي' },
  { code: 'PY', dialCode: '+595', nameEn: 'Paraguay', nameAr: 'باراغواي' },
  { code: 'BO', dialCode: '+591', nameEn: 'Bolivia', nameAr: 'بوليفيا' },
  { code: 'GT', dialCode: '+502', nameEn: 'Guatemala', nameAr: 'غواتيمالا' },
  { code: 'HN', dialCode: '+504', nameEn: 'Honduras', nameAr: 'هندوراس' },
  { code: 'NI', dialCode: '+505', nameEn: 'Nicaragua', nameAr: 'نيكاراغوا' },
  { code: 'CU', dialCode: '+53', nameEn: 'Cuba', nameAr: 'كوبا' },
  { code: 'JM', dialCode: '+1876', nameEn: 'Jamaica', nameAr: 'جامايكا' },
  { code: 'BS', dialCode: '+1242', nameEn: 'Bahamas', nameAr: 'جزر البهاما' },
  { code: 'TT', dialCode: '+1868', nameEn: 'Trinidad and Tobago', nameAr: 'ترينيداد وتوباغو' },
  { code: 'BB', dialCode: '+1246', nameEn: 'Barbados', nameAr: 'باربادوس' },

  // Additional Asian Countries
  { code: 'LK', dialCode: '+94', nameEn: 'Sri Lanka', nameAr: 'سريلانكا' },
  { code: 'NP', dialCode: '+977', nameEn: 'Nepal', nameAr: 'نيبال' },
  { code: 'KH', dialCode: '+855', nameEn: 'Cambodia', nameAr: 'كمبوديا' },
  { code: 'LA', dialCode: '+856', nameEn: 'Laos', nameAr: 'لاوس' },
  { code: 'MM', dialCode: '+95', nameEn: 'Myanmar', nameAr: 'ميانمار' },
  { code: 'MN', dialCode: '+976', nameEn: 'Mongolia', nameAr: 'منغوليا' },
  { code: 'TW', dialCode: '+886', nameEn: 'Taiwan', nameAr: 'تايوان' },
  { code: 'KG', dialCode: '+996', nameEn: 'Kyrgyzstan', nameAr: 'قيرغيزستان' },
  { code: 'TJ', dialCode: '+992', nameEn: 'Tajikistan', nameAr: 'طاجيكستان' },
  { code: 'TM', dialCode: '+993', nameEn: 'Turkmenistan', nameAr: 'تركمانستان' },
  { code: 'BN', dialCode: '+673', nameEn: 'Brunei', nameAr: 'بروناي' },

  // Additional African Countries
  { code: 'CI', dialCode: '+225', nameEn: 'Ivory Coast', nameAr: 'ساحل العاج' },
  { code: 'SN', dialCode: '+221', nameEn: 'Senegal', nameAr: 'السنغال' },
  { code: 'CM', dialCode: '+237', nameEn: 'Cameroon', nameAr: 'الكاميرون' },
  { code: 'UG', dialCode: '+256', nameEn: 'Uganda', nameAr: 'أوغندا' },
  { code: 'RW', dialCode: '+250', nameEn: 'Rwanda', nameAr: 'رواندا' },
  { code: 'ZM', dialCode: '+260', nameEn: 'Zambia', nameAr: 'زامبيا' },
  { code: 'ZW', dialCode: '+263', nameEn: 'Zimbabwe', nameAr: 'زيمبابوي' },
  { code: 'MU', dialCode: '+230', nameEn: 'Mauritius', nameAr: 'موريشيوس' },
  { code: 'SC', dialCode: '+248', nameEn: 'Seychelles', nameAr: 'سيشل' },
  { code: 'NA', dialCode: '+264', nameEn: 'Namibia', nameAr: 'ناميبيا' },
  { code: 'BW', dialCode: '+267', nameEn: 'Botswana', nameAr: 'بوتسوانا' },
  { code: 'MG', dialCode: '+261', nameEn: 'Madagascar', nameAr: 'مدغشقر' },

  // Additional Oceanic Countries
  { code: 'FJ', dialCode: '+679', nameEn: 'Fiji', nameAr: 'فيجي' },
  { code: 'PG', dialCode: '+675', nameEn: 'Papua New Guinea', nameAr: 'بابوا غينيا الجديدة' },
];

export function findCountryByNameOrCode(value: string | null | undefined): Country | undefined {
  if (!value) return undefined;
  const clean = value.trim();
  if (!clean) return undefined;
  return COUNTRIES.find(
    (c) =>
      c.nameEn.toLowerCase() === clean.toLowerCase() ||
      c.nameAr === clean ||
      c.code.toLowerCase() === clean.toLowerCase(),
  );
}

export function formatCountryName(value: string | null | undefined, isRTL: boolean): string {
  const clean = value?.trim();
  if (!clean) return '—';
  const found = findCountryByNameOrCode(clean);
  if (found) {
    return isRTL ? found.nameAr : found.nameEn;
  }
  return clean;
}

export function findCountryByDialCode(dialCode: string): Country | undefined {
  const clean = dialCode.startsWith('+') ? dialCode : `+${dialCode}`;
  return COUNTRIES.find((c) => c.dialCode === clean);
}

export function findCountryByCode(code: string): Country | undefined {
  const upper = code.toUpperCase();
  return COUNTRIES.find((c) => c.code === upper);
}

export function parsePhoneNumber(
  raw: string,
  defaultCode = 'EG',
): { country: Country; number: string } {
  const trimmed = raw.trim();
  const defaultCountry = findCountryByCode(defaultCode) ?? COUNTRIES[0];

  if (!trimmed) {
    return { country: defaultCountry, number: '' };
  }

  // Check if string starts with '+'
  if (trimmed.startsWith('+')) {
    // Sort dial codes by length descending so +971 is matched before +97 etc.
    const sorted = [...COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length);
    for (const c of sorted) {
      if (trimmed.startsWith(c.dialCode)) {
        const remaining = trimmed.slice(c.dialCode.length).trim();
        return { country: c, number: remaining };
      }
    }
  }

  // Check if string starts with 00
  if (trimmed.startsWith('00')) {
    const withPlus = `+${trimmed.slice(2)}`;
    return parsePhoneNumber(withPlus, defaultCode);
  }

  return { country: defaultCountry, number: trimmed };
}
