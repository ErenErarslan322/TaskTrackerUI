import { Component, ElementRef, ViewChild, signal, computed, linkedSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TaskService } from './task.service';
import { TeamService } from '../teams/team.service';
import { AuthService } from '../auth/auth.service';
import { TaskItem } from './task.model';
import { formatDateKey } from './task-deadline';
import { getPriorityClass, getPriorityLabel } from './task-priority';
import { getAssignableMembers } from '../teams/team-permissions';

interface CalendarDay {
  date: Date;
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  tasks: TaskItem[];
}

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tasks.component.html'
})
export class TasksComponent {
  @ViewChild('taskDialog') private taskDialog?: ElementRef<HTMLDialogElement>;

  viewMode = signal<'board' | 'calendar'>('board');
  currentMonth = signal<Date>(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  weekDays = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  monthNames = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];

  newTaskTitle = '';
  newTaskDescription = '';
  newTaskPriority = 2;
  newTaskDueDate = '';
  editingTask = signal<TaskItem | null>(null);
  openSubTasksId = signal<string | null>(null);
  newSubTaskTitle = '';

  activeTeam = computed(() => {
    const scope = this.taskService.selectedScope();
    if (scope === 'personal') return null;
    return this.teamService.myTeams().find(t => t.id === scope) || null;
  });

  canAssignTasks = computed(() => {
    const team = this.activeTeam();
    return !team || this.teamService.canManage(team);
  });

  readonly assignableMembers = computed(() => {
    const team = this.activeTeam();
    if (!team || !this.canAssignTasks()) return [];
    return getAssignableMembers(team, this.authService.currentUser());
  });

  readonly newTaskAssignee = linkedSignal({
    source: () => ({
      teamId: this.activeTeam()?.id,
      candidates: this.assignableMembers(),
      username: this.authService.currentUser()
    }),
    computation: ({ teamId, candidates, username }, previous): string => {
      if (!teamId) return username;
      if (previous && previous.source.teamId === teamId &&
          candidates.some(member => member.name === previous.value)) {
        return previous.value;
      }
      return candidates[0]?.name ?? '';
    }
  });

  currentMonthLabel = computed(() => {
    const d = this.currentMonth();
    return `${this.monthNames[d.getMonth()]} ${d.getFullYear()}`;
  });

  undatedTasks = computed(() =>
    this.taskService.filteredTasks().filter(t => !t.dueDate)
  );

  calendarDays = computed<CalendarDay[]>(() => {
    const base = this.currentMonth();
    const year = base.getFullYear();
    const month = base.getMonth();
    const tasks = this.taskService.filteredTasks();

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Pazartesi = 0
    const todayKey = this.todayDate;

    const days: CalendarDay[] = [];
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(year, month, 1 - startOffset + i);
      const key = formatDateKey(cellDate);
      const dayTasks = tasks.filter(t => t.dueDate && t.dueDate.split('T')[0] === key);

      days.push({
        date: cellDate,
        dateKey: key,
        dayNumber: cellDate.getDate(),
        isCurrentMonth: cellDate.getMonth() === month,
        isToday: key === todayKey,
        tasks: dayTasks
      });
    }
    return days;
  });

  constructor(
    public taskService: TaskService,
    public teamService: TeamService,
    public authService: AuthService
  ) {}

  get todayDate(): string {
    return formatDateKey(new Date());
  }

  openTaskDialog() {
    this.editingTask.set(null);
    this.newTaskTitle = '';
    this.newTaskDescription = '';
    this.newTaskPriority = 2;
    this.newTaskDueDate = '';
    this.newTaskAssignee.set(this.assignableMembers()[0]?.name ?? this.authService.currentUser());
    this.taskDialog?.nativeElement.showModal();
  }

  canAssignTo(name: string | undefined): boolean {
    return this.assignableMembers().some(member => member.name === name);
  }

  editTask(task: TaskItem) {
    if (!this.taskService.canManageTask(task)) return;
    this.editingTask.set(task);
    this.newTaskTitle = task.title;
    this.newTaskDescription = task.description;
    this.newTaskPriority = task.priority;
    this.newTaskDueDate = task.dueDate?.split('T')[0] ?? '';
    this.newTaskAssignee.set(task.assignedTo ?? this.authService.currentUser());
    this.taskDialog?.nativeElement.showModal();
  }

  closeTaskDialog() {
    this.taskDialog?.nativeElement.close?.();
    this.editingTask.set(null);
  }

  onTaskDialogClick(event: MouseEvent) {
    if (event.target === this.taskDialog?.nativeElement) this.closeTaskDialog();
  }

  addTask() {
    if (!this.newTaskTitle.trim()) return;
    const editing = this.editingTask();
    const assignee = this.newTaskAssignee();
    if (!this.canAssignTasks() ||
        (this.activeTeam() && !this.canAssignTo(assignee) && assignee !== editing?.assignedTo)) {
      return;
    }

    if (!editing && this.newTaskDueDate && this.newTaskDueDate < this.todayDate) {
      alert('Geçmiş bir tarih seçemezsiniz!');
      return;
    }

    if (editing) {
      this.taskService.updateTask(editing, this.newTaskTitle, this.newTaskPriority,
        assignee, this.newTaskDescription, () => this.closeTaskDialog());
      return;
    }
    this.taskService.addTask(this.newTaskTitle, this.newTaskPriority, this.newTaskDueDate, assignee, this.newTaskDescription);
    this.newTaskTitle = '';
    this.newTaskDescription = '';
    this.newTaskPriority = 2;
    this.newTaskDueDate = '';
    this.closeTaskDialog();
  }

  canDeleteTask(task: TaskItem): boolean {
    return this.taskService.canManageTask(task);
  }

  toggleSubTasks(taskId: string) {
    this.openSubTasksId.update(current => current === taskId ? null : taskId);
    this.newSubTaskTitle = '';
  }

  completedSubTaskCount(task: TaskItem): number {
    return task.subTasks?.filter(subTask => subTask.isCompleted).length ?? 0;
  }

  addSubTask(task: TaskItem) {
    this.taskService.addSubTask(task, this.newSubTaskTitle, () => this.newSubTaskTitle = '');
  }

  changeMonth(delta: number) {
    const d = this.currentMonth();
    this.currentMonth.set(new Date(d.getFullYear(), d.getMonth() + delta, 1));
  }

  goToToday() {
    const now = new Date();
    this.currentMonth.set(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  getCalendarTaskClass(task: TaskItem): string {
    if (task.isCompleted) return 'cal-done';
    if (this.taskService.isOverdue(task.dueDate) || task.priority === 3) return 'cal-high';
    if (task.priority === 2) return 'cal-mid';
    return 'cal-low';
  }

  readonly getPriorityLabel = getPriorityLabel;
  readonly getPriorityClass = getPriorityClass;
}
