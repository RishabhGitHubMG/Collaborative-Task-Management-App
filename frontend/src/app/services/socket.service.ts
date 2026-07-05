import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';

@Injectable({
  providedIn: 'root'
})
export class SocketService {
  private socket: Socket;
  private connected$ = new Subject<boolean>();

  constructor() {
    // Establish connection to backend WebSocket server
    this.socket = io('http://localhost:3000');

    this.socket.on('connect', () => {
      console.log('Connected to socket server');
      this.connected$.next(true);
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from socket server');
      this.connected$.next(false);
    });
  }

  onConnect(): Observable<boolean> {
    return this.connected$.asObservable();
  }

  onEvent<T>(eventName: string): Observable<T> {
    return new Observable<T>((subscriber) => {
      const handler = (data: T) => {
        subscriber.next(data);
      };
      
      this.socket.on(eventName, handler);
      
      // Return cleanup handler
      return () => {
        this.socket.off(eventName, handler);
      };
    });
  }

  emit(eventName: string, data: any): void {
    this.socket.emit(eventName, data);
  }
}
