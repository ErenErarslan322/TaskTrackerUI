import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { DashboardComponent } from '../../../../app/features/dashboard/dashboard.component';
import { AuthService } from '../../../../app/features/auth/auth.service';
import { PageSearchService } from '../../../../app/core/search/page-search.service';
import { TaskService } from '../../../../app/features/tasks/task.service';
import { TeamService } from '../../../../app/features/teams/team.service';
import { session, task, team } from '../../../support/fixtures';

it('includes completed subtasks in personal and team progress without changing task counts', () => {
  const selectedScope = signal('personal');
  const tasks = [
    task({ id: 'personal', subTasks: [
      { id: 1, title: 'First', isCompleted: false },
      { id: 2, title: 'Second', isCompleted: false }
    ] }),
    task({ id: 'team-task', teamId: 'test-team', assignedTo: 'test-member', subTasks: [
      { id: 3, title: 'Team step', isCompleted: false }
    ] })
  ];
  const visibleTasks = signal<typeof tasks>([]);
  TestBed.configureTestingModule({
    imports: [DashboardComponent],
    providers: [
      { provide: AuthService, useValue: session() },
      { provide: PageSearchService, useValue: { queryFor: () => '' } },
      { provide: TaskService, useValue: { selectedScope, visibleTasks, setScope: selectedScope.set.bind(selectedScope) } },
      { provide: TeamService, useValue: { myTeams: () => [team()] } }
    ]
  });
  const fixture = TestBed.createComponent(DashboardComponent);
  const root = fixture.nativeElement as HTMLElement;
  const progress = () => root.querySelector('.dashboard-member-progress')!;

  fixture.detectChanges();
  expect(root.querySelector('.dashboard-member-card')).not.toBeNull();
  expect(root.querySelector('.dashboard-member-total')?.textContent).toContain('0 görev');
  expect(progress().querySelector('strong')?.textContent?.trim()).toBe('0%');

  visibleTasks.set(tasks);
  fixture.detectChanges();
  expect(progress().querySelector('strong')?.textContent?.trim()).toBe('0%');
  expect(root.querySelector('.dashboard-member-total')?.textContent).toContain('1 görev');

  visibleTasks.update(tasks => tasks.map(item => item.id === 'personal'
    ? { ...item, subTasks: [{ ...item.subTasks[0], isCompleted: true }, item.subTasks[1]] }
    : item));
  fixture.detectChanges();
  expect(progress().querySelector('strong')?.textContent?.trim()).toBe('33%');
  expect(Number(progress().querySelector('[role=progressbar]')?.getAttribute('aria-valuenow'))).toBeCloseTo(100 / 3);

  selectedScope.set('test-team');
  visibleTasks.update(tasks => tasks.map(item => item.id === 'team-task'
    ? { ...item, subTasks: [{ ...item.subTasks[0], isCompleted: true }] }
    : item));
  fixture.detectChanges();
  const memberCard = [...root.querySelectorAll('.dashboard-member-card')]
    .find(card => card.textContent?.includes('test-member'))!;
  expect(memberCard.querySelector('.dashboard-member-progress strong')?.textContent?.trim()).toBe('50%');
  expect(memberCard.querySelector('.dashboard-member-total')?.textContent).toContain('1 görev');
});
