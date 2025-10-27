import { TestBed } from '@angular/core/testing';
import { Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { mock, MockProxy } from 'vitest-mock-extended';
import { authGuard } from './auth-guard';
import { AuthService } from '../services/auth';

describe('authGuard', () => {
  let mockAuthService: MockProxy<AuthService>;
  let mockRouter: MockProxy<Router>;
  let mockRoute: MockProxy<ActivatedRouteSnapshot>;
  let mockState: MockProxy<RouterStateSnapshot>;

  beforeEach(() => {
    mockAuthService = mock<AuthService>();
    mockRouter = mock<Router>();
    mockRoute = mock<ActivatedRouteSnapshot>();
    mockState = mock<RouterStateSnapshot>();

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter },
      ],
    });
  });

  describe('when user is authenticated', () => {
    it('should return true and allow navigation', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);

      const result = TestBed.runInInjectionContext(() =>
        authGuard(mockRoute, mockState)
      );

      expect(result).toBe(true);
    });

    it('should not redirect (to login page)', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);

      TestBed.runInInjectionContext(() => authGuard(mockRoute, mockState));

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  describe('when user is not authenticated', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.mockReturnValue(false);
    });

    it('should return false and block navigation', () => {
      const result = TestBed.runInInjectionContext(() =>
        authGuard(mockRoute, mockState)
      );

      expect(result).toBe(false);
    });

    it('should redirect to login page', () => {
      mockState.url = '/protected-route';

      TestBed.runInInjectionContext(() => authGuard(mockRoute, mockState));

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/login'], {
        queryParams: { returnUrl: '/protected-route' },
      });
    });
  });
});
