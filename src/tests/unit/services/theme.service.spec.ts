import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { ThemeService } from '../../../app/core/theme.service';

it('restores a saved dark theme on startup', () => {
  localStorage.setItem('theme', 'dark');
  try {
    const themeService = TestBed.inject(ThemeService);
    expect(themeService.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  } finally {
    localStorage.removeItem('theme');
    delete document.documentElement.dataset['theme'];
  }
});
