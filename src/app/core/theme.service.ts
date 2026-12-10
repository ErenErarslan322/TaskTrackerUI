import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(localStorage.getItem('theme') === 'dark' ? 'dark' : 'light');

  constructor() {
    document.documentElement.dataset['theme'] = this.theme();
  }

  setTheme(theme: Theme) {
    this.theme.set(theme);
    document.documentElement.dataset['theme'] = theme;
    localStorage.setItem('theme', theme);
  }
}
