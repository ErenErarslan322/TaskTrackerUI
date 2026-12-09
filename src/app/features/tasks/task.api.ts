import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from '../../core/api-endpoints';
import { TaskItem } from './task.model';

export interface NewTask {
  title: string;
  description: string;
  dueDate: string | null;
  priority: number;
  teamId: string | null;
  assignedTo: string | null;
}

@Injectable({ providedIn: 'root' })
export class TaskApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/tasks`;

  list() {
    return this.http.get<TaskItem[]>(this.url);
  }

  create(task: NewTask) {
    return this.http.post<TaskItem>(this.url, task);
  }

  update(id: string, task: NewTask) {
    return this.http.put(`${this.url}/${id}`, task);
  }

  setCompletion(id: string, isCompleted: boolean) {
    return this.http.patch(`${this.url}/${id}/completion`, { isCompleted });
  }

  delete(id: string) {
    return this.http.delete(`${this.url}/${id}`);
  }

  addSubTask(taskId: string, title: string) {
    return this.http.post(`${this.url}/${taskId}/subtasks`, { title });
  }

  setSubTaskCompletion(taskId: string, subTaskId: number, isCompleted: boolean) {
    return this.http.patch(
      `${this.url}/${taskId}/subtasks/${subTaskId}/completion`,
      { isCompleted }
    );
  }

  deleteSubTask(taskId: string, subTaskId: number) {
    return this.http.delete(`${this.url}/${taskId}/subtasks/${subTaskId}`);
  }
}
