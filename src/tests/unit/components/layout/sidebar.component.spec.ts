import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { expect, it, vi } from 'vitest';
import { SidebarComponent } from '../../../../app/layout/sidebar.component';
import { SignalrService } from '../../../../app/core/realtime/signalr.service';
import { TaskService } from '../../../../app/features/tasks/task.service';
import { TeamService } from '../../../../app/features/teams/team.service';
import { team } from '../../../support/fixtures';

it('renders one logo, displays unread chats and emits logout', () => {
  const totalUnreadCount = signal(0);
  TestBed.configureTestingModule({
    imports: [SidebarComponent],
    providers: [provideRouter([]), { provide: SignalrService, useValue: { totalUnreadCount } },
      { provide: TeamService, useValue: { myTeams: () => [] } },
      { provide: TaskService, useValue: { selectedScope: () => 'personal', setScope: vi.fn() } }]
  });
  const fixture = TestBed.createComponent(SidebarComponent);
  const root = fixture.nativeElement as HTMLElement;
  const logout = vi.fn();
  fixture.componentInstance.logoutClick.subscribe(logout);
  fixture.detectChanges();
  expect(root.querySelectorAll('.logo-container .logo-icon')).toHaveLength(1);
  expect(root.querySelector('.logo-icon')?.getAttribute('aria-hidden')).toBe('true');
  expect(root.querySelector('a[href="/messages"]')).not.toBeNull();
  expect(root.querySelector('a[href="/tasks"]')).not.toBeNull();
  expect(root.querySelector('a[href="/dashboard"]')).not.toBeNull();
  expect(root.querySelector('.nav-submenu')).toBeNull();
  expect(root.querySelector('.unread-badge')).toBeNull();

  totalUnreadCount.set(2);
  fixture.detectChanges();
  expect(root.querySelector('.unread-badge')?.textContent?.trim()).toBe('2');
  root.querySelector<HTMLElement>('.sidebar-bottom .text-danger')!.click();
  expect(logout).toHaveBeenCalledOnce();
});

it('expands dashboard scopes and opens the selected team dashboard', async () => {
  const selectedScope = signal('personal');
  const myTeams = signal([team({ id: 'team-1', name: 'RustClan' })]);
  TestBed.configureTestingModule({
    imports: [SidebarComponent],
    providers: [provideRouter([{ path: 'dashboard', component: SidebarComponent }, { path: 'tasks', component: SidebarComponent }]),
      { provide: SignalrService, useValue: { totalUnreadCount: () => 0 } },
      { provide: TeamService, useValue: { myTeams } },
      { provide: TaskService, useValue: { selectedScope, setScope: (scope: string) => selectedScope.set(scope) } }]
  });
  const fixture = TestBed.createComponent(SidebarComponent);
  const root = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();

  const dashboardButton = root.querySelector<HTMLButtonElement>('[aria-controls="dashboard-scopes"]')!;
  expect(root.querySelector('#dashboard-scopes')).toBeNull();
  dashboardButton.click();
  fixture.detectChanges();
  expect(dashboardButton.getAttribute('aria-expanded')).toBe('true');
  const links = root.querySelectorAll<HTMLAnchorElement>('#dashboard-scopes a');
  expect([...links].map(link => link.textContent?.trim())).toEqual(['Kişisel', 'RustClan']);

  links[1].click();
  await fixture.whenStable();
  fixture.detectChanges();
  expect(TestBed.inject(Router).url).toBe('/dashboard');
  expect(selectedScope()).toBe('team-1');
  expect(links[1].classList.contains('active')).toBe(true);

  dashboardButton.click();
  fixture.detectChanges();
  expect(dashboardButton.getAttribute('aria-expanded')).toBe('false');
  expect(root.querySelector('#dashboard-scopes')).toBeNull();
});

it('expands task scopes for team members and selects the clicked scope', async () => {
  const selectedScope = signal('personal');
  const myTeams = signal([team({ id: 'team-1', name: 'RustClan' })]);
  TestBed.configureTestingModule({
    imports: [SidebarComponent],
    providers: [provideRouter([{ path: 'tasks', component: SidebarComponent }, { path: 'messages', component: SidebarComponent }]), { provide: SignalrService, useValue: { totalUnreadCount: () => 0 } },
      { provide: TeamService, useValue: { myTeams } },
      { provide: TaskService, useValue: { selectedScope, setScope: (scope: string) => selectedScope.set(scope) } }]
  });
  const fixture = TestBed.createComponent(SidebarComponent);
  const root = fixture.nativeElement as HTMLElement;
  fixture.detectChanges();
  expect(root.querySelector('.scope-switcher')).toBeNull();
  expect(root.querySelector('.nav-submenu')).toBeNull();
  const tasksButton = root.querySelector<HTMLButtonElement>('.nav-button')!;
  tasksButton.click();
  fixture.detectChanges();
  expect(tasksButton.getAttribute('aria-expanded')).toBe('true');
  const links = root.querySelectorAll<HTMLAnchorElement>('.nav-submenu a');
  expect([...links].map(link => link.textContent?.trim())).toEqual(['Kişisel', 'RustClan']);
  links[1].click();
  await fixture.whenStable();
  fixture.detectChanges();
  expect(selectedScope()).toBe('team-1');
  expect(links[1].classList.contains('active')).toBe(true);

  await TestBed.inject(Router).navigateByUrl('/messages');
  fixture.detectChanges();
  expect(tasksButton.classList.contains('active')).toBe(false);
  expect(links[1].classList.contains('active')).toBe(false);
  expect(root.querySelector('a[href="/messages"]')?.classList.contains('active')).toBe(true);
});
