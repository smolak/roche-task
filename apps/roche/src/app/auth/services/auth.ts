import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { User } from '../models/user.model';
import { AuthResponse } from '../models/auth-response.model';
import { TokenPayload } from '../models/token-payload.model';
import { TokenService } from './token';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private router = inject(Router);
  private tokenService = inject(TokenService);

  private userSubject = new BehaviorSubject<User | null>(null);
  public user$: Observable<User | null> = this.userSubject.asObservable();

  constructor() {
    this.initializeUser();
  }

  private initializeUser(): void {
    const token = this.tokenService.getToken();

    if (token && !this.tokenService.isTokenExpired()) {
      const decoded = this.tokenService.getDecodedToken();

      if (decoded) {
        this.setUserFromToken(decoded);
      }
    } else {
      this.tokenService.removeToken();
    }
  }

  initGoogleAuth(): void {
    if (typeof google === 'undefined') {
      console.error('Google Identity Services not loaded');
      return;
    }

    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: this.handleCredentialResponse.bind(this),
      auto_select: false,
      cancel_on_tap_outside: true,
    });
  }

  renderGoogleButton(element: HTMLElement): void {
    if (typeof google === 'undefined') {
      console.error('Google Identity Services not loaded');
      return;
    }

    google.accounts.id.renderButton(element, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      shape: 'rectangular',
    });
  }

  handleCredentialResponse(response: AuthResponse): void {
    if (!response.credential) {
      console.error('No credential in response');
      return;
    }

    // Store the token
    this.tokenService.setToken(response.credential);

    // Decode and set user
    const decoded = this.tokenService.getDecodedToken();

    if (decoded) {
      this.setUserFromToken(decoded);
      this.router.navigate(['/profile']);
    }
  }

  private setUserFromToken(decoded: TokenPayload): void {
    const user: User = {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
      givenName: decoded.given_name,
      familyName: decoded.family_name,
    };
    this.userSubject.next(user);
  }

  logout(): void {
    this.tokenService.removeToken();
    this.userSubject.next(null);

    if (typeof google !== 'undefined') {
      google.accounts.id.disableAutoSelect();
    }

    this.router.navigate(['/login']);
  }

  getCurrentUser(): User | null {
    return this.userSubject.value;
  }

  isAuthenticated(): boolean {
    const token = this.tokenService.getToken();

    return token !== null && !this.tokenService.isTokenExpired();
  }
}
