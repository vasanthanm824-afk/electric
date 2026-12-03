'use client';

import { Moon, Sun } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';

export function ThemeToggle() {
  const { theme, toggleTheme } = useUiStore();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-volt-border bg-white dark:bg-volt-card text-slate-700 dark:text-slate-200 hover:border-volt-orange transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-orange"
    >
      {theme === 'dark' ? <Sun className="h-4 w-4 text-volt-amber" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
