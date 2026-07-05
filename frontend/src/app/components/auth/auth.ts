import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TaskStore } from '../../state/task.store';
import { User } from '../../services/task.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './auth.html',
  styleUrls: ['./auth.css']
})
export class AuthComponent {
  name: string = '';
  avatar: string = '🦊';
  color: string = '#6366f1';

  avatars = ['🦊', '🐱', '🦁', '🐸', '🐙', '👾', '🚀', '🔮', '🧙', '🍕', '🎸', '🎨'];
  colors = ['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];

  constructor(private store: TaskStore) {}

  selectAvatar(av: string) {
    this.avatar = av;
  }

  selectColor(col: string) {
    this.color = col;
  }

  onSubmit() {
    if (this.name.trim()) {
      const user: User = {
        name: this.name.trim(),
        avatar: this.avatar,
        color: this.color
      };
      this.store.setCurrentUser(user);
    }
  }
}
