import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { TaskStore } from './state/task.store';
import { User } from './services/task.service';
import { AuthComponent } from './components/auth/auth';
import { BoardComponent } from './components/board/board';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, AuthComponent, BoardComponent],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnInit, OnDestroy {
  currentUser: User | null = null;
  private sub = new Subscription();

  constructor(private store: TaskStore) {}

  ngOnInit() {
    // Monitor user authentication status
    this.sub.add(
      this.store.currentUser$.subscribe(user => this.currentUser = user)
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }
}
