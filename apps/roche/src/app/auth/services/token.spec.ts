import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { jwtDecode } from 'jwt-decode';
import { TokenService } from './token';
import { TokenPayload } from '../models/token-payload.model';

vi.mock('jwt-decode');

const silentNoop = () => {
  // intentionally empty; silencing logs in test runs
}

describe('TokenService', () => {
  let service: TokenService;

  // Any time for test purposes
  const FIXED_TIME = new Date('2025-01-01T00:00:00.000Z').getTime();
  const FIXED_TIME_SECONDS = Math.floor(FIXED_TIME / 1000);

  const mockTokenPayload: TokenPayload = {
    iss: 'https://accounts.google.com',
    azp: 'test-client-id',
    aud: 'test-audience',
    sub: 'user123',
    email: 'test@example.com',
    email_verified: true,
    name: 'Test User',
    picture: 'https://example.com/photo.jpg',
    given_name: 'Test',
    family_name: 'User',
    iat: FIXED_TIME_SECONDS,
    exp: FIXED_TIME_SECONDS + 3600, // Expires in 1 hour
  };

  // Fake value, just to have something looking like a real one
  const mockToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.test';

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(FIXED_TIME);

    localStorage.clear();

    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [TokenService],
    });

    service = TestBed.inject(TokenService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('setToken', () => {
    it('should store token in localStorage', () => {
      service.setToken(mockToken);

      expect(localStorage.getItem('google_auth_token')).toBe(mockToken);
    });

    it('should overwrite existing token', () => {
      service.setToken(mockToken);

      const newToken = 'new-token-value';
      service.setToken(newToken);

      expect(localStorage.getItem('google_auth_token')).toBe(newToken);
    });
  });

  describe('getToken', () => {
    it('should return null when no token exists', () => {
      const result = service.getToken();

      expect(result).toBeNull();
    });

    it('should return token when it exists', () => {
      localStorage.setItem('google_auth_token', mockToken);

      const result = service.getToken();

      expect(result).toBe(mockToken);
    });
  });

  describe('getDecodedToken', () => {
    it('should return null when no token exists', () => {
      const result = service.getDecodedToken();

      expect(result).toBeNull();
    });

    it('should return decoded token payload when token is valid', () => {
      localStorage.setItem('google_auth_token', mockToken);
      vi.mocked(jwtDecode).mockReturnValue(mockTokenPayload);

      const result = service.getDecodedToken();

      expect(jwtDecode).toHaveBeenCalledWith(mockToken);
      expect(result).toEqual(mockTokenPayload);
    });

    it('should return null when token decoding fails', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(silentNoop);
      localStorage.setItem('google_auth_token', 'invalid-token');
      const error = new Error('Invalid token');
      vi.mocked(jwtDecode).mockImplementation(() => {
        throw error;
      });

      const result = service.getDecodedToken();

      expect(console.error).toHaveBeenCalledWith('Error decoding token:', error);
      expect(result).toBeNull();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('isTokenExpired', () => {
    it('should return true when no token exists', () => {
      const result = service.isTokenExpired();

      expect(result).toBe(true);
    });

    it('should return true when decoded token is null', () => {
      localStorage.setItem('google_auth_token', 'invalid-token');
      vi.mocked(jwtDecode).mockImplementation(() => {
        throw new Error('Invalid token');
      });
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(silentNoop);

      const result = service.isTokenExpired();

      expect(result).toBe(true);
      consoleErrorSpy.mockRestore();
    });

    it('should return true when token has no exp claim', () => {
      localStorage.setItem('google_auth_token', mockToken);
      const tokenWithoutExp = { ...mockTokenPayload };
      delete (tokenWithoutExp as Partial<TokenPayload>).exp;
      vi.mocked(jwtDecode).mockReturnValue(tokenWithoutExp as TokenPayload);

      const result = service.isTokenExpired();

      expect(result).toBe(true);
    });

    it('should return false when token is before expiration', () => {
      localStorage.setItem('google_auth_token', mockToken);
      vi.mocked(jwtDecode).mockReturnValue(mockTokenPayload);

      // Set time to 1ms before expiration
      vi.setSystemTime(mockTokenPayload.exp * 1000 - 1);

      const result = service.isTokenExpired();

      expect(result).toBe(false);
    });

    it('should return false when token expires exactly now', () => {
      localStorage.setItem('google_auth_token', mockToken);
      vi.mocked(jwtDecode).mockReturnValue(mockTokenPayload);

      // Set time to exactly the expiration time
      vi.setSystemTime(mockTokenPayload.exp * 1000);

      const result = service.isTokenExpired();

      expect(result).toBe(false);
    });

    it('should return true when token is after expiration', () => {
      localStorage.setItem('google_auth_token', mockToken);
      vi.mocked(jwtDecode).mockReturnValue(mockTokenPayload);

      // Set time to 1ms after expiration
      vi.setSystemTime(mockTokenPayload.exp * 1000 + 1);

      const result = service.isTokenExpired();

      expect(result).toBe(true);
    });
  });

  describe('removeToken', () => {
    it('should remove token from localStorage', () => {
      localStorage.setItem('google_auth_token', mockToken);

      service.removeToken();

      expect(localStorage.getItem('google_auth_token')).toBeNull();
    });

    it('should not throw error when removing non-existent token', () => {
      expect(() => service.removeToken()).not.toThrow();
    });

    it('should clear token so getToken returns null after removal', () => {
      localStorage.setItem('google_auth_token', mockToken);
      service.removeToken();

      const result = service.getToken();

      expect(result).toBeNull();
    });
  });

  describe('integration scenarios', () => {
    it('should handle full token lifecycle: set, get, decode, check expiry, remove', () => {
      vi.mocked(jwtDecode).mockReturnValue(mockTokenPayload);

      // Set token
      service.setToken(mockToken);
      expect(localStorage.getItem('google_auth_token')).toBe(mockToken);

      // Get token
      let token = service.getToken();
      expect(token).toBe(mockToken);

      // Decode token
      const decoded = service.getDecodedToken();
      expect(decoded).toEqual(mockTokenPayload);

      // Check expiry - token is not expired (expires in 1 hour)
      const isExpired = service.isTokenExpired();
      expect(isExpired).toBe(false);

      // Remove token
      service.removeToken();
      token = service.getToken();
      expect(token).toBeNull();
    });

    it('should handle expired token workflow', () => {
      // Set up an expired token (expired 1 hour ago)
      const expiredTokenPayload = { ...mockTokenPayload, exp: FIXED_TIME_SECONDS - 3600 };
      vi.mocked(jwtDecode).mockReturnValue(expiredTokenPayload);

      service.setToken(mockToken);
      expect(service.isTokenExpired()).toBe(true);

      // Application should remove expired token
      service.removeToken();
      expect(service.getToken()).toBeNull();
    });

    it('should handle corrupted token scenario', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(silentNoop);

      service.setToken('corrupted.token.data');
      vi.mocked(jwtDecode).mockImplementation(() => {
        throw new Error('Token corrupted');
      });

      expect(service.getDecodedToken()).toBeNull();
      expect(service.isTokenExpired()).toBe(true);

      consoleErrorSpy.mockRestore();
    });
  });
});
