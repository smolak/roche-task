import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mock, MockProxy } from 'vitest-mock-extended';
import { AuthService } from './auth';
import { TokenService } from './token';
import { TokenPayload } from '../models/token-payload.model';
import { User } from '../models/user.model';
import { AuthResponse } from '../models/auth-response.model';

const silentNoop = () => {
  // intentionally empty; silencing logs in test runs
};

describe('AuthService', () => {
  let service: AuthService;
  let mockRouter: MockProxy<Router>;
  let mockTokenService: MockProxy<TokenService>;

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
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
  };

  const mockUser: User = {
    id: 'user123',
    email: 'test@example.com',
    name: 'Test User',
    picture: 'https://example.com/photo.jpg',
    givenName: 'Test',
    familyName: 'User',
  };

  beforeEach(() => {
    mockRouter = mock<Router>();
    mockTokenService = mock<TokenService>();

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: Router, useValue: mockRouter },
        { provide: TokenService, useValue: mockTokenService },
      ],
    });
  });

  describe('initialization', () => {
    it('should initialize user when valid token exists', () => {
      mockTokenService.getToken.mockReturnValue('valid-token');
      mockTokenService.isTokenExpired.mockReturnValue(false);
      mockTokenService.getDecodedToken.mockReturnValue(mockTokenPayload);

      service = TestBed.inject(AuthService);

      const currentUser = service.getCurrentUser();
      expect(currentUser).toEqual(mockUser);
    });

    it('should not initialize user when token is null', () => {
      mockTokenService.getToken.mockReturnValue(null);

      service = TestBed.inject(AuthService);

      const currentUser = service.getCurrentUser();
      expect(currentUser).toBeNull();
    });

    it('should remove token when token is expired', () => {
      mockTokenService.getToken.mockReturnValue('expired-token');
      mockTokenService.isTokenExpired.mockReturnValue(true);

      service = TestBed.inject(AuthService);

      expect(mockTokenService.removeToken).toHaveBeenCalled();
      expect(service.getCurrentUser()).toBeNull();
    });

    it('should not initialize user when decoded token is null', () => {
      mockTokenService.getToken.mockReturnValue('invalid-token');
      mockTokenService.isTokenExpired.mockReturnValue(false);
      mockTokenService.getDecodedToken.mockReturnValue(null);

      service = TestBed.inject(AuthService);

      const currentUser = service.getCurrentUser();
      expect(currentUser).toBeNull();
    });
  });

  describe('initGoogleAuth', () => {
    beforeEach(() => {
      mockTokenService.getToken.mockReturnValue(null);
      service = TestBed.inject(AuthService);
    });

    it('should initialize Google Auth when google is available', () => {
      const mockInitialize = vi.fn();
      global.google = {
        accounts: {
          id: {
            initialize: mockInitialize,
            renderButton: vi.fn(),
            disableAutoSelect: vi.fn(),
          },
        },
      } as unknown as typeof google;

      service.initGoogleAuth();

      expect(mockInitialize).toHaveBeenCalledWith({
        client_id: expect.any(String),
        callback: expect.any(Function),
        auto_select: false,
        cancel_on_tap_outside: true,
      });
    });

    it('should log error when google is undefined', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(silentNoop);
      global.google = undefined as unknown as typeof google;

      service.initGoogleAuth();

      expect(consoleErrorSpy).toHaveBeenCalledWith('Google Identity Services not loaded');
      consoleErrorSpy.mockRestore();
    });
  });

  describe('renderGoogleButton', () => {
    beforeEach(() => {
      mockTokenService.getToken.mockReturnValue(null);
      service = TestBed.inject(AuthService);
    });

    it('should render Google button when google is available', () => {
      const mockRenderButton = vi.fn();
      global.google = {
        accounts: {
          id: {
            initialize: vi.fn(),
            renderButton: mockRenderButton,
            disableAutoSelect: vi.fn(),
          },
        },
      } as unknown as typeof google;

      const mockElement = document.createElement('div');
      service.renderGoogleButton(mockElement);

      expect(mockRenderButton).toHaveBeenCalledWith(mockElement, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
      });
    });

    it('should log error when google is undefined', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(silentNoop);
      global.google = undefined as unknown as typeof google;

      const mockElement = document.createElement('div');
      service.renderGoogleButton(mockElement);

      expect(consoleErrorSpy).toHaveBeenCalledWith('Google Identity Services not loaded');
      consoleErrorSpy.mockRestore();
    });
  });

  describe('handleCredentialResponse', () => {
    beforeEach(() => {
      mockTokenService.getToken.mockReturnValue(null);
      service = TestBed.inject(AuthService);
    });

    it('should store token and navigate to profile when credential is valid', () => {
      const mockResponse: AuthResponse = {
        credential: 'valid-credential-token',
      };
      mockTokenService.getDecodedToken.mockReturnValue(mockTokenPayload);

      service.handleCredentialResponse(mockResponse);

      expect(mockTokenService.setToken).toHaveBeenCalledWith('valid-credential-token');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/profile']);
    });

    it('should update user$ observable when credential is valid', async () => {
      const mockResponse: AuthResponse = {
        credential: 'valid-credential-token',
      };
      mockTokenService.getDecodedToken.mockReturnValue(mockTokenPayload);

      const userPromise = new Promise<User | null>((resolve) => {
        service.user$.subscribe((user) => {
          if (user) {
            resolve(user);
          }
        });
      });

      service.handleCredentialResponse(mockResponse);

      const user = await userPromise;
      expect(user).toEqual(mockUser);
    });

    it('should log error when credential is missing', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(silentNoop);
      const mockResponse: AuthResponse = {
        credential: '',
      };

      service.handleCredentialResponse(mockResponse);

      expect(consoleErrorSpy).toHaveBeenCalledWith('No credential in response');
      expect(mockTokenService.setToken).not.toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should not navigate when decoded token is null', () => {
      const mockResponse: AuthResponse = {
        credential: 'invalid-credential-token',
      };
      mockTokenService.getDecodedToken.mockReturnValue(null);

      service.handleCredentialResponse(mockResponse);

      expect(mockTokenService.setToken).toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    beforeEach(() => {
      mockTokenService.getToken.mockReturnValue('valid-token');
      mockTokenService.isTokenExpired.mockReturnValue(false);
      mockTokenService.getDecodedToken.mockReturnValue(mockTokenPayload);
      service = TestBed.inject(AuthService);
    });

    it('should remove token and clear user', () => {
      service.logout();

      expect(mockTokenService.removeToken).toHaveBeenCalled();
      expect(service.getCurrentUser()).toBeNull();
    });

    it('should navigate to login page', () => {
      service.logout();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('should disable auto select when google is available', () => {
      const mockDisableAutoSelect = vi.fn();
      global.google = {
        accounts: {
          id: {
            initialize: vi.fn(),
            renderButton: vi.fn(),
            disableAutoSelect: mockDisableAutoSelect,
          },
        },
      } as unknown as typeof google;

      service.logout();

      expect(mockDisableAutoSelect).toHaveBeenCalled();
    });
  });

  describe('getCurrentUser', () => {
    it('should return null when no user is logged in', () => {
      mockTokenService.getToken.mockReturnValue(null);
      
      service = TestBed.inject(AuthService);

      expect(service.getCurrentUser()).toBeNull();
    });

    it('should return current user when user is logged in', () => {
      mockTokenService.getToken.mockReturnValue('valid-token');
      mockTokenService.isTokenExpired.mockReturnValue(false);
      mockTokenService.getDecodedToken.mockReturnValue(mockTokenPayload);
      
      service = TestBed.inject(AuthService);

      expect(service.getCurrentUser()).toEqual(mockUser);
    });
  });

  describe('isAuthenticated', () => {
    beforeEach(() => {
      mockTokenService.getToken.mockReturnValue(null);
      service = TestBed.inject(AuthService);
    });

    it('should return false when token is null', () => {
      mockTokenService.getToken.mockReturnValue(null);

      expect(service.isAuthenticated()).toBe(false);
    });

    it('should return false when token is expired', () => {
      mockTokenService.getToken.mockReturnValue('expired-token');
      mockTokenService.isTokenExpired.mockReturnValue(true);

      expect(service.isAuthenticated()).toBe(false);
    });

    it('should return true when token is valid and not expired', () => {
      mockTokenService.getToken.mockReturnValue('valid-token');
      mockTokenService.isTokenExpired.mockReturnValue(false);

      expect(service.isAuthenticated()).toBe(true);
    });
  });
});
