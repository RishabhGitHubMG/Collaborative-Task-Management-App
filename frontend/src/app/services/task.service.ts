import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface User {
  name: string;
  avatar: string;
  color: string;
}

export interface Subtask {
  _id?: string;
  title: string;
  completed: boolean;
}

export interface Task {
  _id?: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'review' | 'done';
  priority: 'low' | 'medium' | 'high';
  assignee: User | null;
  tags: string[];
  subtasks: Subtask[];
  dueDate: string | null;
  lastModifiedBy?: User;
  createdAt?: string;
  updatedAt?: string;
  __v?: number;
}

export interface ActivityLog {
  _id: string;
  taskId: string;
  taskTitle: string;
  user: User;
  action: string;
  details: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class TaskService {
  private apiUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}

  getTasks(): Observable<Task[]> {
    return this.http.get<Task[]>(`${this.apiUrl}/tasks`);
  }

  getActivities(): Observable<ActivityLog[]> {
    return this.http.get<ActivityLog[]>(`${this.apiUrl}/activities`);
  }

  createTask(task: Partial<Task>): Observable<Task> {
    return this.http.post<Task>(`${this.apiUrl}/tasks`, task);
  }

  updateTask(id: string, task: Partial<Task> & { forceOverwrite?: boolean }): Observable<Task> {
    return this.http.put<Task>(`${this.apiUrl}/tasks/${id}`, task);
  }

  deleteTask(id: string, user: User): Observable<any> {
    return this.http.delete(`${this.apiUrl}/tasks/${id}`, {
      params: { user: JSON.stringify(user) }
    });
  }
}
