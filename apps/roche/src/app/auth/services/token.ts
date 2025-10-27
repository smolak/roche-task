import { Injectable } from '@angular/core';
import { jwtDecode } from 'jwt-decode';
import { TokenPayload } from '../models/token-payload.model';

@Injectable({
  providedIn: 'root',
})
export class TokenService {
  private readonly TOKEN_KEY = 'google_auth_token';

  setToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  getDecodedToken(): TokenPayload | null {
    const token = this.getToken();

    if (!token) {
      return null;
    }

    try {
      return jwtDecode<TokenPayload>(token);
    } catch (error) {
      console.error('Error decoding token:', error);
      return null;
    }
  }

  isTokenExpired(): boolean {
    const decoded = this.getDecodedToken();

    if (!decoded || !decoded.exp) {
      return true;
    }

    const expirationDate = decoded.exp * 1000; // Convert to milliseconds
    const now = Date.now();

    return expirationDate < now;
  }

  removeToken(): void {
    localStorage.removeItem(this.TOKEN_KEY);
  }
}
