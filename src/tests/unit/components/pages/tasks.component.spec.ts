import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskItem } from '../../../../app/features/tasks/task.model';
import { TasksComponent } from '../../../../app/features/tasks/tasks.component';
import { AuthService } from '../../../../app/features/auth/auth.service';
import { TaskService } from '../../../../app/features/tasks/task.service';
import { TeamService } from '../../../../app/features/teams/team.service';
import { member, session, task, team } from '../../../support/fixtures';

describe('TasksComponent', () => {
  let fixture: ComponentFixture<TasksComponent>;
  const defaultTeam = team();
  const roster = team({ members: [
    ...defaultTeam.members,
    member({ id: 3, name: 'other-admin', role: 'Yönetici' }),
    member({ id: 4, name: 'other-member' })
  ] });
  const teams = signal([roster]);
  const auth = session('test-member');
  const selectedScope = signal('personal');
  const visibleTasks = signal<TaskItem[]>([]);
  const allowTeamManagement = signal(false);
  const addTask = vi.fn();
  const updateTask = vi.fn();
  const toggleComplete = vi.fn();
  const addSubTask = vi.fn();
  const setSubTaskCompletion = vi.fn();
  const deleteSubTask = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2030, 4, 15, 12));
    selectedScope.set('personal');
    teams.set([roster]);
    auth.currentUser.set('test-member');
    visibleTasks.set([]);
    allowTeamManagement.set(false);
    addTask.mockClear();
    updateTask.mockClear();
    toggleComplete.mockClear();
    addSubTask.mockReset();
    setSubTaskCompletion.mockClear();
    deleteSubTask.mockClear();
    TestBed.configureTestingModule({
      imports: [TasksComponent],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: TeamService, useValue: { myTeams: teams, canManage: allowTeamManagement } },
        { provide: TaskService, useValue: {
          selectedScope, setScope: (scope: string) => selectedScope.set(scope), filteredTasks: visibleTasks,
          todoTasks: computed(() => visibleTasks().filter(item => !item.isCompleted)),
          doneTasks: computed(() => visibleTasks().filter(item => item.isCompleted)),
          failedTasks: () => [], selectedMemberFilter: signal('ALL'), activeFilter: signal(null),
          searchText: () => '', isOverdue: () => false, addTask, updateTask, toggleComplete, addSubTask,
          setSubTaskCompletion, deleteSubTask, undoableDeletions: () => [],
          canManageTask: (item: TaskItem) => !item.teamId || allowTeamManagement(),
          canComplete: (item: TaskItem) => !item.teamId || item.assignedTo === 'test-member',
          canToggleComplete: (item: TaskItem) =>
            (!item.teamId || item.assignedTo === 'test-member') &&
            (item.isCompleted || item.subTasks.every(subTask => subTask.isCompleted))
        } }
      ]
    });
    fixture = TestBed.createComponent(TasksComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('places dated tasks in the correct calendar cell and keeps undated tasks separate', () => {
    const page = fixture.componentInstance;
    expect((fixture.nativeElement as HTMLElement).querySelector('.scope-switcher')).toBeNull();
    visibleTasks.set([task({ id: 'due', dueDate: '2030-05-20T00:00:00' }), task({ id: 'undated' })]);
    expect(page.currentMonthLabel()).toBe('Mayıs 2030');
    expect(page.calendarDays()).toHaveLength(42);
    expect(page.calendarDays()[0].date.getDay()).toBe(1);
    expect(page.calendarDays().find(cell => cell.dateKey === '2030-05-20')?.tasks[0].id).toBe('due');
    expect(page.calendarDays().find(cell => cell.isToday)?.dateKey).toBe('2030-05-15');
    expect(page.undatedTasks().map(item => item.id)).toEqual(['undated']);

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')).toBeNull();
    const viewButtons = root.querySelectorAll<HTMLButtonElement>('.view-tabs button');
    expect([...viewButtons].map(button => button.getAttribute('aria-label'))).toEqual(['Pano görünümü', 'Takvim görünümü']);
    expect([...viewButtons].every(button => button.querySelector('svg') && !button.textContent?.trim())).toBe(true);
    viewButtons[1].click();
    fixture.detectChanges();
    expect(root.querySelectorAll('.calendar-cell')).toHaveLength(42);
    page.changeMonth(1);
    expect(page.currentMonthLabel()).toBe('Haziran 2030');
    page.goToToday();
    expect(page.currentMonthLabel()).toBe('Mayıs 2030');
  });

  it('rejects past dates and submits a valid task with the default assignee', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const page = fixture.componentInstance;
    expect(page.newTaskAssignee()).toBe('test-member');
    page.newTaskTitle = 'Yeni görev';
    page.newTaskDescription = 'Kısa açıklama.';
    page.newTaskDueDate = '2030-05-14';
    page.addTask();
    expect(alert).toHaveBeenCalledWith('Geçmiş bir tarih seçemezsiniz!');
    expect(addTask).not.toHaveBeenCalled();

    page.newTaskDueDate = '2030-05-15';
    page.addTask();
    expect(addTask).toHaveBeenCalledWith('Yeni görev', 2, '2030-05-15', 'test-member', 'Kısa açıklama.');
    expect(page.newTaskTitle).toBe('');
    expect(page.newTaskDescription).toBe('');
    expect(page.newTaskDueDate).toBe('');
  });

  it('opens the task form from the compact action button', () => {
    const root = fixture.nativeElement as HTMLElement;
    const dialog = root.querySelector<HTMLDialogElement>('.task-dialog')!;
    const showModal = vi.fn();
    dialog.showModal = showModal;

    expect(root.querySelector('.add-task-container input')).toBeNull();
    root.querySelector<HTMLButtonElement>('.add-task-container button')!.click();
    expect(showModal).toHaveBeenCalledOnce();
    expect(dialog.querySelector<HTMLInputElement>('input[name="title"]')).not.toBeNull();
  });

  it('edits a card using its current values and keeps the form open until save succeeds', async () => {
    const item = task({ title: 'Eski başlık', description: 'Açıklama', dueDate: '2030-05-20T00:00:00', priority: 3 });
    visibleTasks.set([item]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const dialog = root.querySelector<HTMLDialogElement>('.task-dialog')!;
    dialog.showModal = vi.fn();
    dialog.close = vi.fn();
    root.querySelector<HTMLButtonElement>('.kanban-column .edit-btn')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.newTaskTitle).toBe('Eski başlık');
    expect(fixture.componentInstance.newTaskDueDate).toBe('2030-05-20');
    expect(dialog.querySelector<HTMLInputElement>('input[name="dueDate"]')?.disabled).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('.kanban-column .edit-btn')?.querySelector('svg')).not.toBeNull();
    fixture.componentInstance.newTaskTitle = 'Yeni başlık';
    fixture.componentInstance.newTaskDueDate = '2030-05-21';
    fixture.componentInstance.addTask();
    expect(updateTask).toHaveBeenCalledWith(item, 'Yeni başlık', 3, 'test-member', 'Açıklama', expect.any(Function));
    expect(dialog.close).not.toHaveBeenCalled();
    updateTask.mock.calls[0][5]();
    expect(dialog.close).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.editingTask()).toBeNull();
  });

  it('opens subtasks in each board column and submits a new title', () => {
    const pending = task({ id: 'pending', subTasks: [{ id: 1, title: 'Adım', isCompleted: false }] });
    visibleTasks.set([pending, task({ id: 'done', isCompleted: true })]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const toggle = root.querySelector<HTMLButtonElement>('.subtask-toggle')!;
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('.subtask-item')?.textContent).toContain('Adım');
    expect(root.querySelector('.subtask-item.k-card')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.subtask-item .task-completion-btn')!.click();
    expect(setSubTaskCompletion).toHaveBeenCalledWith(pending, 1, true);
    root.querySelector<HTMLButtonElement>('.subtask-item .delete-btn')!.click();
    expect(deleteSubTask).toHaveBeenCalledWith(pending, 1);

    fixture.componentInstance.newSubTaskTitle = 'Yeni adım';
    fixture.detectChanges();
    root.querySelector<HTMLFormElement>('.subtask-form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(addSubTask).toHaveBeenCalledWith(pending, 'Yeni adım', expect.any(Function));
    addSubTask.mock.calls[0][2]();
    expect(fixture.componentInstance.newSubTaskTitle).toBe('');

    root.querySelector<HTMLButtonElement>('.card-done .subtask-toggle')!.click();
    fixture.detectChanges();
    expect(root.querySelector('.subtask-item')).toBeNull();
    expect(root.querySelector('.card-done .subtask-form')).not.toBeNull();
  });

  it('shows the completed and total subtask counts', () => {
    const subTasks = Array.from({ length: 5 }, (_, index) => ({
      id: index + 1, title: `Adım ${index + 1}`, isCompleted: index < 3
    }));
    const pending = task({ id: 'pending', subTasks });
    visibleTasks.set([pending, task({ id: 'done', isCompleted: true })]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.subtask-toggle')?.textContent).toContain('3/5');
    expect(root.querySelector('.card-done .subtask-toggle')?.textContent).toContain('0/0');

    visibleTasks.set([{ ...pending, subTasks: subTasks.map(item => ({ ...item, isCompleted: true })) }]);
    fixture.detectChanges();
    expect(root.querySelector('.subtask-toggle')?.textContent).toContain('5/5');
  });

  it('disables parent completion until its subtasks are done', () => {
    const item = task({ subTasks: [{ id: 1, title: 'Step', isCompleted: false }] });
    visibleTasks.set([item]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const parentButton = () => root.querySelector<HTMLButtonElement>('.kanban-column .k-card > .k-card-header .task-completion-btn')!;
    expect(parentButton().disabled).toBe(true);
    root.querySelector<HTMLButtonElement>('.subtask-toggle')!.click();
    fixture.detectChanges();
    expect(root.querySelector<HTMLButtonElement>('.subtask-item .task-completion-btn')?.disabled).toBe(false);

    visibleTasks.set([{ ...item, subTasks: [{ ...item.subTasks[0], isCompleted: true }] }]);
    fixture.detectChanges();
    expect(parentButton().disabled).toBe(false);
    parentButton().click();
    expect(toggleComplete).toHaveBeenCalledWith(visibleTasks()[0]);
  });

  it('restricts team task controls to authorized members', () => {
    const page = fixture.componentInstance;
    page.taskService.setScope(roster.id);
    visibleTasks.set([
      task({ id: 'other', teamId: roster.id, assignedTo: 'test-owner' }),
      task({ id: 'own', teamId: roster.id, assignedTo: 'test-member' })
    ]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.add-task-container')).toBeNull();
    expect(root.querySelectorAll('.delete-btn')).toHaveLength(0);
    expect(root.querySelectorAll('.edit-btn')).toHaveLength(0);
    root.querySelector<HTMLButtonElement>('.subtask-toggle')!.click();
    fixture.detectChanges();
    expect(root.querySelector('.subtask-form')).toBeNull();
    const completionButtons = root.querySelectorAll<HTMLButtonElement>('.k-card button.task-completion-btn');
    expect([...completionButtons].map(button => button.disabled)).toEqual([true, false]);
    completionButtons[1].click();
    expect(toggleComplete).toHaveBeenCalledWith(visibleTasks()[1]);

    allowTeamManagement.set(true);
    fixture.detectChanges();
    expect(root.querySelector('.add-task-container')).not.toBeNull();
    expect(root.querySelectorAll('.delete-btn')).toHaveLength(2);
    expect(root.querySelectorAll('.edit-btn')).toHaveLength(2);
    expect(root.querySelector('.subtask-form')).not.toBeNull();
  });

  it('lets an administrator assign themselves or another member, but not the founder', () => {
    const page = fixture.componentInstance;
    allowTeamManagement.set(true);
    page.taskService.setScope(roster.id);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const options = root.querySelectorAll<HTMLOptionElement>('select[title="Görev Atanacak Üye"] option');
    expect([...options].map(option => option.value)).toEqual(['test-member', 'other-admin', 'other-member']);
    expect(page.newTaskAssignee()).toBe('test-member');

    page.newTaskTitle = 'Yeni görev';
    page.newTaskAssignee.set('test-owner');
    page.addTask();
    expect(addTask).not.toHaveBeenCalled();

    page.newTaskAssignee.set('test-member');
    page.addTask();
    expect(addTask).toHaveBeenCalledWith('Yeni görev', 2, '', 'test-member', '');
    addTask.mockClear();

    page.newTaskTitle = 'Yeni görev';
    page.newTaskAssignee.set('other-admin');
    teams.set([{ ...roster, members: roster.members.filter(item => item.name !== 'other-admin') }]);
    expect(page.newTaskAssignee()).toBe('test-member');
    page.addTask();
    expect(addTask).toHaveBeenCalledWith('Yeni görev', 2, '', 'test-member', '');
  });

  it('lists all members for the founder and lets a sole administrator assign themselves', () => {
    const page = fixture.componentInstance;
    allowTeamManagement.set(true);
    auth.currentUser.set('test-owner');
    page.taskService.setScope(roster.id);
    expect(page.assignableMembers().map(item => item.name)).toEqual([
      'test-owner', 'test-member', 'other-admin', 'other-member'
    ]);
    expect(page.newTaskAssignee()).toBe('test-owner');

    auth.currentUser.set('test-member');
    teams.set([defaultTeam]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.add-task-container')).not.toBeNull();
    expect(page.assignableMembers().map(item => item.name)).toEqual(['test-member']);
  });
});
