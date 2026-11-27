import { useState, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, Camera, Upload, Trash2 } from 'lucide-react';
import type {
  ManagedUser,
  UserDetails,
  UserDetail,
  PersonalInformation,
} from '../../../shared/users/users.contracts';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useApiResource } from '../../lib/http/useApiResource';
import { useAuth } from '../auth/useAuth';
import { useLocale } from '../../localization/useLocale';
import { useToastContext } from '../../hooks/useToastContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { CountrySelect } from '../../components/ui/CountrySelect';
import { Button } from '../../components/ui/Button';
import { DataState } from '../../components/ui/DataState';
import type { Country } from '../../components/ui/countries';

export function UserFormPage({ readOnly = false }: { readOnly?: boolean }) {
  const { id } = useParams();
  const { user } = useAuth();
  const { isRTL } = useLocale();
  const resource = useApiResource<UserDetail>(id ? `/users/${encodeURIComponent(id)}` : null);
  if (!user?.roles.includes('admin'))
    return <PageHeader title={isRTL ? 'غير مصرح' : 'Access denied'} />;
  if (id && (!resource.data || resource.error))
    return <DataState {...resource} retry={resource.reload} />;
  const existing = resource.data?.user;
  if (id && !existing)
    return <PageHeader title={isRTL ? 'الحساب غير موجود' : 'Account not found'} />;
  return (
    <UserForm
      key={id || 'new'}
      existing={existing}
      personal={resource.data?.personal}
      readOnly={readOnly}
    />
  );
}

function UserForm({
  existing,
  personal,
  readOnly,
}: {
  existing?: ManagedUser;
  personal?: PersonalInformation;
  readOnly: boolean;
}) {
  const { isRTL } = useLocale();
  const { csrfToken, user, refresh } = useAuth();
  const navigate = useNavigate();
  const toast = useToastContext();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [details, setDetails] = useState<UserDetails>({
    fullName: existing?.fullName ?? '',
    email: existing?.email ?? '',
    phone: existing?.phone ?? '',
    department: existing?.department ?? '',
    jobTitle: existing?.jobTitle ?? '',
    avatarGender: existing?.avatarGender ?? (personal?.gender === 'female' ? 'female' : 'male'),
    avatarUrl: existing?.avatarUrl ?? null,
    role: existing?.roles.includes('admin') ? 'admin' : 'employee',
    status: existing?.status ?? 'active',
    dateOfBirth: personal?.dateOfBirth ?? '',
    nationality: personal?.nationality ?? '',
    gender:
      (personal?.gender && personal.gender !== 'unspecified'
        ? personal.gender
        : existing?.avatarGender) ?? 'male',
    address: personal?.address ?? '',
  });
  const self = user?.id === existing?.id;
  const field = (
    key: keyof UserDetails,
    label: string,
    type = 'text',
    required = false,
    maxLength = 120,
    onCountryChange?: (country: Country) => void,
  ) => (
    <Input
      id={`user-${key}`}
      key={key}
      label={label}
      type={type}
      value={details[key] ?? ''}
      required={required}
      maxLength={maxLength}
      max={type === 'date' ? new Date().toISOString().slice(0, 10) : undefined}
      disabled={readOnly || saving}
      onChange={(event) => setDetails((value) => ({ ...value, [key]: event.target.value }))}
      onCountryChange={onCountryChange}
    />
  );
  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error(isRTL ? 'يرجى اختيار ملف صورة صالح' : 'Please select a valid image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error(
        isRTL ? 'حجم الصورة كبير جداً (الحد الأقصى 5 ميجابايت)' : 'Image is too large (max 5MB)',
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 360;
        let { width, height } = img;
        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setDetails((prev) => ({ ...prev, avatarUrl: dataUrl }));
        } else {
          setDetails((prev) => ({ ...prev, avatarUrl: reader.result as string }));
        }
      };
      img.onerror = () => {
        setDetails((prev) => ({ ...prev, avatarUrl: reader.result as string }));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!csrfToken) return;
    setSaving(true);
    setError('');
    try {
      await apiRequest(existing ? `/users/${existing.id}` : '/users', {
        method: existing ? 'PATCH' : 'POST',
        body: existing ? { ...details, version: existing.version } : { ...details, password },
        csrfToken,
      });
      if (self) await refresh();
      toast.saved();
      navigate('/users');
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.code === 'EMAIL_IN_USE'
          ? isRTL
            ? 'البريد مستخدم بالفعل'
            : 'Email is already in use'
          : failure instanceof ApiError && failure.code === 'VERSION_CONFLICT'
            ? isRTL
              ? 'الحساب اتغير. ارجع وافتحه من جديد.'
              : 'Account changed. Reopen it before saving.'
            : isRTL
              ? 'تعذر الحفظ. راجع البيانات وحاول مجدداً.'
              : 'Could not save. Check the details and try again.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="w-full space-y-6 pb-8">
      <PageHeader
        back="/users"
        title={
          readOnly
            ? isRTL
              ? 'ملف المستخدم'
              : 'User Profile'
            : existing
              ? isRTL
                ? 'تعديل المستخدم'
                : 'Edit User'
              : isRTL
                ? 'إضافة مستخدم'
                : 'Add User'
        }
      />
      <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-8 shadow-sm">
        <form onSubmit={(event) => void save(event)}>
          <div className="flex flex-col items-center mb-8">
            <div className="relative group">
              <img
                src={details.avatarUrl || `/avatar-${details.avatarGender}.png`}
                alt={isRTL ? 'معاينة الصورة' : 'Avatar Preview'}
                className="w-28 h-28 rounded-full border-4 border-blue-50 dark:border-gray-800 shadow-md object-cover bg-slate-50 dark:bg-gray-800"
              />
              {!readOnly && (
                <label
                  htmlFor="user-avatar-upload"
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer backdrop-blur-[1px]"
                  title={isRTL ? 'تغيير الصورة' : 'Change photo'}
                >
                  <Camera className="w-6 h-6 mb-1 drop-shadow" />
                  <span className="text-[11px] font-bold drop-shadow">
                    {isRTL ? 'تغيير' : 'Change'}
                  </span>
                </label>
              )}
            </div>

            <input
              id="user-avatar-upload"
              type="file"
              accept="image/*"
              disabled={readOnly || saving}
              className="hidden"
              onChange={handleImageChange}
            />

            {!readOnly && (
              <div className="flex items-center gap-2 mt-3.5">
                <label
                  htmlFor="user-avatar-upload"
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-gray-800 text-xs font-bold text-slate-700 dark:text-gray-200 transition-colors shadow-2xs"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>{isRTL ? 'رفع صورة' : 'Upload photo'}</span>
                </label>

                {details.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setDetails((prev) => ({ ...prev, avatarUrl: null }))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold text-red-600 dark:text-red-400 transition-colors shadow-2xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isRTL ? 'إزالة الصورة' : 'Remove photo'}</span>
                  </button>
                )}
              </div>
            )}

            <p className="mt-2 text-xs font-medium text-gray-500 dark:text-gray-400">
              {details.avatarUrl
                ? isRTL
                  ? 'تم تحديد صورة شخصية مخصصة'
                  : 'Custom profile photo applied'
                : isRTL
                  ? 'الافتار الافتراضي حسب اختيار النوع'
                  : 'Default avatar based on selected gender'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {field('fullName', isRTL ? 'الاسم الكامل' : 'Full Name', 'text', true, 160)}
            {field('email', isRTL ? 'البريد الإلكتروني' : 'Email', 'email', true, 254)}
            {field('phone', isRTL ? 'الهاتف' : 'Phone', 'tel', false, 30, (country) =>
              setDetails((prev) => ({ ...prev, nationality: country.nameEn })),
            )}
            {field('jobTitle', isRTL ? 'المسمى الوظيفي' : 'Job Title')}
            {field('department', isRTL ? 'القسم' : 'Department')}
            <Select
              id="user-gender"
              label={isRTL ? 'النوع' : 'Gender'}
              value={details.avatarGender}
              disabled={readOnly || saving}
              onChange={(event) => {
                const val = event.target.value as 'male' | 'female';
                setDetails((prev) => ({ ...prev, gender: val, avatarGender: val }));
              }}
            >
              <option value="male">{isRTL ? 'ذكر' : 'Male'}</option>
              <option value="female">{isRTL ? 'أنثى' : 'Female'}</option>
            </Select>
            <Select
              id="user-role"
              label={isRTL ? 'الدور' : 'Role'}
              value={details.role}
              disabled={readOnly || saving || self}
              onChange={(event) =>
                setDetails({ ...details, role: event.target.value as 'admin' | 'employee' })
              }
            >
              <option value="employee">{isRTL ? 'موظف' : 'Employee'}</option>
              <option value="admin">{isRTL ? 'مدير النظام' : 'Administrator'}</option>
            </Select>
            <Select
              id="user-status"
              label={isRTL ? 'الحالة' : 'Status'}
              value={details.status}
              disabled={readOnly || saving || self}
              onChange={(event) =>
                setDetails({ ...details, status: event.target.value as 'active' | 'disabled' })
              }
            >
              <option value="active">{isRTL ? 'نشط' : 'Active'}</option>
              <option value="disabled">{isRTL ? 'معطل' : 'Disabled'}</option>
            </Select>
            {field('dateOfBirth', isRTL ? 'تاريخ الميلاد' : 'Date of Birth', 'date', false, 10)}
            <CountrySelect
              id="user-nationality"
              label={isRTL ? 'الجنسية' : 'Nationality'}
              value={details.nationality}
              disabled={readOnly || saving}
              onChange={(val) => setDetails({ ...details, nationality: val })}
            />
            <div className="col-span-1 md:col-span-2">
              {field('address', isRTL ? 'العنوان' : 'Address', 'text', false, 500)}
            </div>
            {!existing && (
              <div className="col-span-1 md:col-span-2">
                <Input
                  id="new-user-password"
                  label={
                    isRTL ? 'كلمة المرور (12 حرفًا على الأقل)' : 'Password (at least 12 characters)'
                  }
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-4 text-red-600">
              {error}
            </p>
          )}
          {!readOnly && (
            <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => navigate('/users')}>
                {isRTL ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button type="submit" loading={saving}>
                <Save className="h-4 w-4" />
                {isRTL ? 'حفظ المستخدم' : 'Save User'}
              </Button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
