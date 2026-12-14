import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../app/features/auth/auth.service';
import { PageSearchService } from '../../../app/core/search/page-search.service';
import { TaskService } from '../../../app/features/tasks/task.service';
import { TeamService } from '../../../app/features/teams/team.service';
import { session, task, team } from '../../support/fixtures';

const apiUrl = 'http://localhost:5032/api/tasks';

describe('TaskService', () => {
  let tasks: TaskService;
  let http: HttpTestingController;
  let auth: ReturnType<typeof session>;
  let teamIds: ReturnType<typeof signal<string[]>>;
  let query: ReturnType<typeof signal<string>>;
  const roster = team();
  const canManage = vi.fn(() => false);

  beforeEach(() => {
    auth = session();
    query = signal('');
    teamIds = signal([roster.id]);
    canManage.mockReset().mockReturnValue(false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: PageSearchService, useValue: { queryFor: query } },
        { provide: TeamService, useValue: { teamIds, myTeams: () => [roster], canManage } }
      ]
    });
    tasks = TestBed.inject(TaskService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    http.verify();
  });

  it('combines team, assignee, priority and normalized title filters', () => {
    const matching = task({ id: 'match', title: 'İş Önceliği', assignedTo: 'Test-User', teamId: roster.id, priority: 3 });
    tasks.tasks.set([
      matching,
      { ...matching, id: 'other-person', assignedTo: 'someone-else' },
      { ...matching, id: 'other-priority', priority: 1 },
      { ...matching, id: 'other-title', title: 'Rapor' },
      { ...matching, id: 'personal', teamId: null }
    ]);
    tasks.setScope(roster.id);
    tasks.selectedMemberFilter.set('TEST-USER');
    tasks.setFilter(3);
    query.set('is onceligi');
    expect(tasks.filteredTasks()).toEqual([matching]);

    teamIds.set([]);
    expect(tasks.selectedScope()).toBe('personal');
    expect(tasks.filteredTasks().map(item => item.id)).toEqual(['personal']);
  });

  it('treats the due date as valid through the end of its local day', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(new Date(2030, 4, 15, 23, 59, 59, 999).getTime());
    expect(tasks.isOverdue('2030-05-15T00:00:00')).toBe(false);
    expect(tasks.isOverdue(null)).toBe(false);
    now.mockReturnValue(new Date(2030, 4, 16, 0, 0, 0).getTime());
    expect(tasks.isOverdue('2030-05-15')).toBe(true);
    expect(tasks.isOverdue('2030-05-16')).toBe(false);
    const pending = task({ id: 'pending' });
    const overdue = task({ id: 'overdue', dueDate: '2030-05-15' });
    const completed = task({ id: 'completed', dueDate: '2030-05-15', isCompleted: true });
    tasks.tasks.set([pending, overdue, completed]);
    expect(tasks.todoTasks()).toEqual([pending]);
    expect(tasks.failedTasks()).toEqual([overdue]);
    expect(tasks.doneTasks()).toEqual([completed]);
  });

  it('ignores out-of-order responses and drops a pending response after clearing the session', () => {
    tasks.loadTasks();
    const older = http.expectOne(apiUrl);
    tasks.loadTasks();
    const newer = http.expectOne(apiUrl);
    newer.flush([task({ id: 'latest' })]);
    older.flush([task({ id: 'old' })]);
    expect(tasks.tasks().map(item => item.id)).toEqual(['latest']);

    tasks.loadTasks();
    const pending = http.expectOne(apiUrl);
    tasks.clearState();
    auth.currentUser.set('');
    pending.flush([task()]);
    expect(tasks.tasks()).toEqual([]);
    tasks.loadTasks();
    http.expectNone(apiUrl);
  });

  it('creates a team task using the selected scope and refreshes the list after saving', () => {
    tasks.addTask('   ', 2);
    http.expectNone(apiUrl);
    tasks.setScope(roster.id);
    tasks.addTask('  Rapor  ', 3, '2030-05-10', 'test-member', '  Kısa açıklama.  ');
    const request = http.expectOne({ method: 'POST', url: apiUrl });
    expect(request.request.body).toEqual({
      title: 'Rapor', description: 'Kısa açıklama.', priority: 3, dueDate: '2030-05-10', teamId: roster.id, assignedTo: 'test-member'
    });
    const saved = task({ title: 'Rapor', teamId: roster.id });
    request.flush(saved);
    http.expectOne({ method: 'GET', url: apiUrl }).flush([saved]);
    expect(tasks.tasks()).toEqual([saved]);
  });

  it('updates only manageable tasks and refreshes after a successful save', () => {
    const item = task({ teamId: roster.id, isCompleted: true, dueDate: '2030-05-20T00:00:00' });
    const saved = vi.fn();
    tasks.updateTask(item, ' Yeni ', 2, 'test-member', ' Açıklama ', saved);
    http.expectNone({ method: 'PUT', url: `${apiUrl}/${item.id}` });
    canManage.mockReturnValue(true);
    tasks.updateTask(item, ' Yeni ', 2, 'test-member', ' Açıklama ', saved);
    const request = http.expectOne({ method: 'PUT', url: `${apiUrl}/${item.id}` });
    expect(request.request.body).toEqual({
      title: 'Yeni', description: 'Açıklama', dueDate: item.dueDate, priority: 2,
      teamId: roster.id, assignedTo: 'test-member'
    });
    request.flush(null);
    expect(saved).toHaveBeenCalledOnce();
    http.expectOne({ method: 'GET', url: apiUrl }).flush([{ ...item, title: 'Yeni' }]);
  });

  it('saves subtasks only for authorized tasks and keeps the draft on failure', () => {
    const personal = task();
    const teamTask = task({ teamId: roster.id });
    const saved = vi.fn();
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    tasks.addSubTask(teamTask, 'Adım', saved);
    http.expectNone(`${apiUrl}/${teamTask.id}/subtasks`);

    tasks.addSubTask(personal, '  Adım  ', saved);
    const request = http.expectOne({ method: 'POST', url: `${apiUrl}/${personal.id}/subtasks` });
    expect(request.request.body).toEqual({ title: 'Adım' });
    request.flush({ message: 'Kaydedilemedi' }, { status: 400, statusText: 'Bad Request' });
    expect(saved).not.toHaveBeenCalled();

    tasks.addSubTask(personal, 'Adım', saved);
    http.expectOne({ method: 'POST', url: `${apiUrl}/${personal.id}/subtasks` }).flush({});
    expect(saved).toHaveBeenCalledOnce();
    http.expectOne({ method: 'GET', url: apiUrl }).flush([personal]);
  });

  it('lets manageable subtasks be restored for ten seconds before deleting', () => {
    vi.useFakeTimers();
    const personal = task({ subTasks: [{ id: 1, title: 'Adım', isCompleted: false }] });
    const teamTask = task({ teamId: roster.id });
    tasks.tasks.set([personal]);
    tasks.deleteSubTask(teamTask, 1);
    http.expectNone(`${apiUrl}/${teamTask.id}/subtasks/1`);

    tasks.deleteSubTask(personal, 1);
    expect(tasks.visibleTasks()[0].subTasks).toEqual([]);
    expect(tasks.undoableDeletions()[0].subTask?.title).toBe('Adım');
    vi.advanceTimersByTime(9_000);
    tasks.undoDeleteTask(personal.id, 1);
    expect(tasks.visibleTasks()[0].subTasks).toEqual(personal.subTasks);
    vi.advanceTimersByTime(1_000);
    http.expectNone({ method: 'DELETE', url: `${apiUrl}/${personal.id}/subtasks/1` });

    tasks.deleteSubTask(personal, 1);
    vi.advanceTimersByTime(10_000);
    http.expectOne({ method: 'DELETE', url: `${apiUrl}/${personal.id}/subtasks/1` }).flush(null);
    http.expectOne({ method: 'GET', url: apiUrl }).flush([{ ...personal, subTasks: [] }]);
    expect(tasks.visibleTasks()[0].subTasks).toEqual([]);
  });

  it('blocks team members from editing or deleting tasks and lets managers do both', () => {
    vi.useFakeTimers();
    const item = task({ teamId: roster.id, subTasks: [{ id: 1, title: 'Step', isCompleted: false }] });
    tasks.tasks.set([item]);
    tasks.addSubTask(item, 'Another step', vi.fn());
    tasks.deleteSubTask(item, 1);
    tasks.deleteTask(item.id);
    expect(tasks.undoableDeletions()).toEqual([]);
    http.expectNone(request => request.method !== 'GET');

    canManage.mockReturnValue(true);
    tasks.addSubTask(item, 'Another step', vi.fn());
    http.expectOne({ method: 'POST', url: `${apiUrl}/${item.id}/subtasks` }).flush({});
    http.expectOne(apiUrl).flush([item]);
    tasks.deleteSubTask(item, 1);
    vi.advanceTimersByTime(10_000);
    http.expectOne({ method: 'DELETE', url: `${apiUrl}/${item.id}/subtasks/1` }).flush(null);
    http.expectOne(apiUrl).flush([{ ...item, subTasks: [] }]);

    tasks.deleteTask(item.id);
    vi.advanceTimersByTime(10_000);
    http.expectOne({ method: 'DELETE', url: `${apiUrl}/${item.id}` }).flush(null);
    http.expectOne(apiUrl).flush([]);
    expect(tasks.visibleTasks()).toEqual([]);
  });

  it('updates completion for the assignee or a manager and refreshes after a rejected change', () => {
    const assigned = task({ teamId: roster.id, assignedTo: 'TEST-USER' });
    const url = `${apiUrl}/${assigned.id}/completion`;
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    tasks.toggleComplete({ ...assigned, assignedTo: 'someone-else' });
    http.expectNone(url);

    const overdue = { ...assigned, dueDate: '2000-01-01' };
    expect(tasks.canComplete(overdue)).toBe(false);
    tasks.toggleComplete(overdue);
    http.expectNone(url);

    tasks.toggleComplete(assigned);
    const completion = http.expectOne({ method: 'PATCH', url });
    expect(completion.request.body).toEqual({ isCompleted: true });
    completion.flush({ message: 'Bu işlem için yetkiniz yok.' }, { status: 403, statusText: 'Forbidden' });
    expect(alert).toHaveBeenCalledWith('Bu işlem için yetkiniz yok.');
    http.expectOne(apiUrl).flush([assigned]);
    expect(tasks.tasks()).toEqual([assigned]);
    canManage.mockReturnValue(true);
    expect(tasks.canComplete({ ...assigned, assignedTo: 'someone-else' })).toBe(true);
  });

  it('requires every subtask before completing its parent and still allows undo', () => {
    const item = task({ subTasks: [{ id: 1, title: 'Step', isCompleted: false }] });
    const completionUrl = `${apiUrl}/${item.id}/completion`;
    expect(tasks.canComplete(item)).toBe(true);
    expect(tasks.canToggleComplete(item)).toBe(false);
    tasks.toggleComplete(item);
    http.expectNone(completionUrl);

    tasks.setSubTaskCompletion(item, 1, true);
    http.expectOne({ method: 'PATCH', url: `${apiUrl}/${item.id}/subtasks/1/completion` }).flush(null);
    const ready = { ...item, subTasks: [{ ...item.subTasks[0], isCompleted: true }] };
    http.expectOne(apiUrl).flush([ready]);
    expect(tasks.canToggleComplete(ready)).toBe(true);
    tasks.toggleComplete(ready);
    const completion = http.expectOne({ method: 'PATCH', url: completionUrl });
    expect(completion.request.body).toEqual({ isCompleted: true });
    completion.flush(null);
    http.expectOne(apiUrl).flush([{ ...ready, isCompleted: true }]);

    const completed = { ...item, isCompleted: true };
    expect(tasks.canToggleComplete(completed)).toBe(true);
    tasks.toggleComplete(completed);
    const undo = http.expectOne({ method: 'PATCH', url: completionUrl });
    expect(undo.request.body).toEqual({ isCompleted: false });
    undo.flush(null);
    http.expectOne(apiUrl).flush([item]);
    expect(tasks.canToggleComplete(task())).toBe(true);
  });

  it('keeps a completed task locked after its due date', () => {
    const completed = task({ isCompleted: true, dueDate: '2000-01-01' });
    tasks.tasks.set([completed]);

    expect(tasks.canToggleComplete(completed)).toBe(false);
    tasks.toggleComplete(completed);

    http.expectNone(`${apiUrl}/${completed.id}/completion`);
    expect(tasks.doneTasks()).toEqual([completed]);
    expect(tasks.failedTasks()).toEqual([]);
  });

  it('deletes and refreshes only after the undo window closes', () => {
    vi.useFakeTimers();
    const item = task();
    tasks.tasks.set([item]);
    tasks.deleteTask(item.id);
    expect(tasks.visibleTasks()).toEqual([]);
    vi.advanceTimersByTime(9_999);
    expect(tasks.undoableDeletions()).toHaveLength(1);
    http.expectNone({ method: 'DELETE', url: `${apiUrl}/${item.id}` });
    vi.advanceTimersByTime(1);
    expect(tasks.undoableDeletions()).toEqual([]);
    http.expectOne({ method: 'DELETE', url: `${apiUrl}/${item.id}` }).flush(null);
    http.expectOne({ method: 'GET', url: apiUrl }).flush([]);
    expect(tasks.tasks()).toEqual([]);
  });

  it('restores the original task on undo and leaves other deletions pending', () => {
    vi.useFakeTimers();
    const completed = task({ id: 'completed', isCompleted: true });
    const other = task({ id: 'other' });
    tasks.tasks.set([completed, other]);
    tasks.deleteTask(completed.id);
    vi.advanceTimersByTime(1_000);
    tasks.deleteTask(other.id);
    tasks.loadTasks();
    http.expectOne(apiUrl).flush([completed, other]);
    expect(tasks.visibleTasks()).toEqual([]);

    tasks.undoDeleteTask(completed.id);
    expect(tasks.visibleTasks()).toEqual([completed]);
    expect(tasks.undoableDeletions().map(deletion => deletion.task.id)).toEqual([other.id]);
    vi.advanceTimersByTime(9_000);
    http.expectNone({ method: 'DELETE', url: `${apiUrl}/${completed.id}` });
    http.expectNone({ method: 'DELETE', url: `${apiUrl}/${other.id}` });
    vi.advanceTimersByTime(1_000);
    http.expectOne({ method: 'DELETE', url: `${apiUrl}/${other.id}` }).flush(null);
    http.expectOne(apiUrl).flush([completed]);
    expect(tasks.visibleTasks()).toEqual([completed]);
  });

  it('cancels a pending subtask deletion when its parent is deleted', () => {
    vi.useFakeTimers();
    const parent = task({ subTasks: [{ id: 1, title: 'Adım', isCompleted: false }] });
    tasks.tasks.set([parent]);
    tasks.deleteSubTask(parent, 1);
    tasks.deleteTask(parent.id);
    expect(tasks.undoableDeletions()).toHaveLength(1);
    tasks.undoDeleteTask(parent.id);
    expect(tasks.visibleTasks()).toEqual([parent]);
    vi.advanceTimersByTime(10_000);
    http.expectNone({ method: 'DELETE', url: `${apiUrl}/${parent.id}/subtasks/1` });
    http.expectNone({ method: 'DELETE', url: `${apiUrl}/${parent.id}` });
  });
});
