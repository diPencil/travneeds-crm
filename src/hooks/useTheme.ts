import { useEffect, useState } from 'react';

export const useTheme = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const initialized = localStorage.getItem('theme_default_light_v1');
      if (!initialized) {
        localStorage.setItem('theme_default_light_v1', 'true');
        localStorage.setItem('theme', 'light');
        return 'light';
      }
      const saved = localStorage.getItem('theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return 'light';
    }
    return 'light';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const handleDefaultTheme = (event: Event) => {
      const custom = event as CustomEvent<'light' | 'dark'>;
      if (custom.detail === 'light' || custom.detail === 'dark') {
        setTheme(custom.detail);
      }
    };
    window.addEventListener('travneeds:default-theme', handleDefaultTheme);
    return () => window.removeEventListener('travneeds:default-theme', handleDefaultTheme);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return { theme, toggleTheme };
};
