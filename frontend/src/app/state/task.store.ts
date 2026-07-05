import { Injectable } from '@angular/core';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Task, ActivityLog, User, TaskService } from '../services/task.service';
import { SocketService } from '../services/socket.service';

export interface TaskFilters {
  search: string;
  priorities: ('low' | 'medium' | 'high')[];
  tags: string[];
  sortBy: 'createdAt' | 'dueDate' | 'priority';
}

@Injectable({
  providedIn: 'root'
})
export class TaskStore {
  // State subjects
  private tasksSubject = new BehaviorSubject<Task[]>([]);
  private activitiesSubject = new BehaviorSubject<ActivityLog[]>([]);
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  private onlineUsersSubject = new BehaviorSubject<User[]>([]);
  private activeEditsSubject = new BehaviorSubject<{ [taskId: string]: User[] }>({});
  
  private filtersSubject = new BehaviorSubject<TaskFilters>({
    search: '',
    priorities: [],
    tags: [],
    sortBy: 'createdAt'
  });

  // Exposed streams
  tasks$ = this.tasksSubject.asObservable();
  activities$ = this.activitiesSubject.asObservable();
  currentUser$ = this.currentUserSubject.asObservable();
  onlineUsers$ = this.onlineUsersSubject.asObservable();
  activeEdits$ = this.activeEditsSubject.asObservable();
  filters$ = this.filtersSubject.asObservable();

  // Filtered & Sorted Tasks Stream
  filteredTasks$: Observable<Task[]> = combineLatest([
    this.tasks$,
    this.filters$
  ]).pipe(
    map(([tasks, filters]) => {
      return tasks
        .filter(task => {
          // Search match (title/description)
          const matchesSearch = !filters.search || 
            task.title.toLowerCase().includes(filters.search.toLowerCase()) ||
            task.description.toLowerCase().includes(filters.search.toLowerCase());
          
          // Priority match
          const matchesPriority = filters.priorities.length === 0 || 
            filters.priorities.includes(task.priority);
          
          // Tags match
          const matchesTags = filters.tags.length === 0 || 
            filters.tags.every(tag => task.tags.some(t => t.toLowerCase() === tag.toLowerCase()));
            
          return matchesSearch && matchesPriority && matchesTags;
        })
        .sort((a, b) => {
          if (filters.sortBy === 'dueDate') {
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
          }
          if (filters.sortBy === 'priority') {
            const priorityWeight = { high: 3, medium: 2, low: 1 };
            return priorityWeight[b.priority] - priorityWeight[a.priority];
          }
          // Default: updatedAt or createdAt descending
          const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
          const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
          return timeB - timeA;
        });
    })
  );

  // Helper to extract all unique tags from currently loaded tasks
  uniqueTags$: Observable<string[]> = this.tasks$.pipe(
    map(tasks => {
      const tagsSet = new Set<string>();
      tasks.forEach(t => t.tags && t.tags.forEach(tag => tagsSet.add(tag.trim())));
      return Array.from(tagsSet).filter(Boolean);
    })
  );

  constructor(
    private taskService: TaskService,
    private socketService: SocketService
  ) {
    this.setupSocketListeners();
  }

  // Load initial tasks and activities via REST
  loadInitialData() {
    this.taskService.getTasks().subscribe(tasks => this.tasksSubject.next(tasks));
    this.taskService.getActivities().subscribe(activities => this.activitiesSubject.next(activities));
  }

  setCurrentUser(user: User) {
    this.currentUserSubject.next(user);
    this.socketService.emit('user:join', user);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.getValue();
  }

  updateFilters(filters: Partial<TaskFilters>) {
    this.filtersSubject.next({
      ...this.filtersSubject.getValue(),
      ...filters
    });
  }

  // Socket status emitter updates
  startEditing(taskId: string) {
    this.socketService.emit('task:editing:start', taskId);
  }

  stopEditing(taskId: string) {
    this.socketService.emit('task:editing:stop', taskId);
  }

  // Handle updates pushed from the WebSocket server
  private setupSocketListeners() {
    // 1. Online Users list update
    this.socketService.onEvent<User[]>('user:list').subscribe(users => {
      this.onlineUsersSubject.next(users);
    });

    // 2. Active editing updates
    this.socketService.onEvent<{ taskId: string, editors: User[] }>('task:editing:update').subscribe(data => {
      const currentEdits = { ...this.activeEditsSubject.getValue() };
      if (!data.editors || data.editors.length === 0) {
        delete currentEdits[data.taskId];
      } else {
        currentEdits[data.taskId] = data.editors;
      }
      this.activeEditsSubject.next(currentEdits);
    });

    // 3. Real-time task created
    this.socketService.onEvent<Task>('task:created').subscribe(newTask => {
      const currentTasks = [newTask, ...this.tasksSubject.getValue()];
      this.tasksSubject.next(currentTasks);
    });

    // 4. Real-time task updated
    this.socketService.onEvent<Task>('task:updated').subscribe(updatedTask => {
      const currentTasks = this.tasksSubject.getValue().map(task => 
        task._id === updatedTask._id ? updatedTask : task
      );
      this.tasksSubject.next(currentTasks);
    });

    // 5. Real-time task deleted
    this.socketService.onEvent<{ id: string }>('task:deleted').subscribe(data => {
      const currentTasks = this.tasksSubject.getValue().filter(task => task._id !== data.id);
      this.tasksSubject.next(currentTasks);
    });

    // 6. Real-time activity log
    this.socketService.onEvent<ActivityLog>('activity:new').subscribe(newLog => {
      const currentLogs = [newLog, ...this.activitiesSubject.getValue()].slice(0, 50);
      this.activitiesSubject.next(currentLogs);
    });
  }

  // Trigger HTTP operations on API (which then emits socket broadcasts to everyone)
  createTask(taskData: Partial<Task>): Observable<Task> {
    const user = this.getCurrentUser();
    const payload = {
      ...taskData,
      lastModifiedBy: user || undefined
    };
    return this.taskService.createTask(payload);
  }

  updateTask(taskId: string, taskData: Partial<Task>, forceOverwrite = false): Observable<Task> {
    const user = this.getCurrentUser();
    const payload = {
      ...taskData,
      lastModifiedBy: user || undefined,
      forceOverwrite
    };
    return this.taskService.updateTask(taskId, payload);
  }

  deleteTask(taskId: string): Observable<any> {
    const user = this.getCurrentUser() || { name: 'Collaborator', avatar: '👤', color: '#8b5cf6' };
    return this.taskService.deleteTask(taskId, user);
  }
}
