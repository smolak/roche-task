import { TestBed } from '@angular/core/testing';
import { HttpRequest, HttpHandlerFn, HttpResponse } from '@angular/common/http';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mock, MockProxy } from 'vitest-mock-extended';
import { authInterceptor } from './auth-interceptor';
import { TokenService } from '../services/token';
import { of } from 'rxjs';

describe('authInterceptor', () => {
  let mockTokenService: MockProxy<TokenService>;
  let mockHttpHandler: HttpHandlerFn;

  beforeEach(() => {
    mockTokenService = mock<TokenService>();
    mockHttpHandler = vi.fn(() => of(new HttpResponse({ status: 200 })));

    TestBed.configureTestingModule({
      providers: [{ provide: TokenService, useValue: mockTokenService }],
    });
  });

  describe('when token exists and is valid', () => {
    const validToken = 'valid-jwt-token';

    beforeEach(() => {
      mockTokenService.getToken.mockReturnValue(validToken);
      mockTokenService.isTokenExpired.mockReturnValue(false);
    });

    it('should add Authorization header with Bearer token to the request', () => {
      const request = new HttpRequest('GET', '/api/data');

      TestBed.runInInjectionContext(() => {
        authInterceptor(request, mockHttpHandler);
      });

      expect(mockHttpHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          headers: expect.objectContaining({
            lazyUpdate: expect.arrayContaining([
              expect.objectContaining({
                name: 'Authorization',
                value: `Bearer ${validToken}`,
              }),
            ]),
          }),
        })
      );
    });

    it('should call next handler with modified request', () => {
      const request = new HttpRequest('GET', '/api/data');

      TestBed.runInInjectionContext(() => {
        authInterceptor(request, mockHttpHandler);
      });

      expect(mockHttpHandler).toHaveBeenCalledTimes(1);
    });
  });

  describe('when token exists but is expired', () => {
    const expiredToken = 'expired-jwt-token';

    beforeEach(() => {
      mockTokenService.getToken.mockReturnValue(expiredToken);
      mockTokenService.isTokenExpired.mockReturnValue(true);
    });

    it('should not add Authorization header to the request', () => {
      const request = new HttpRequest('GET', '/api/data');

      TestBed.runInInjectionContext(() => {
        authInterceptor(request, mockHttpHandler);
      });

      const modifiedRequest = vi.mocked(mockHttpHandler).mock.calls[0][0];
      expect(modifiedRequest.headers.has('Authorization')).toBe(false);
    });

    it('should pass the original request to next handler', () => {
      const request = new HttpRequest('GET', '/api/data');

      TestBed.runInInjectionContext(() => {
        authInterceptor(request, mockHttpHandler);
      });

      expect(mockHttpHandler).toHaveBeenCalledWith(request);
    });
  });

  describe('when token does not exist', () => {
    beforeEach(() => {
      mockTokenService.getToken.mockReturnValue(null);
    });

    it('should not add Authorization header to the request', () => {
      const request = new HttpRequest('GET', '/api/data');

      TestBed.runInInjectionContext(() => {
        authInterceptor(request, mockHttpHandler);
      });

      const modifiedRequest = vi.mocked(mockHttpHandler).mock.calls[0][0];
      expect(modifiedRequest.headers.has('Authorization')).toBe(false);
    });

    it('should pass the original request to next handler', () => {
      const request = new HttpRequest('GET', '/api/data');

      TestBed.runInInjectionContext(() => {
        authInterceptor(request, mockHttpHandler);
      });

      expect(mockHttpHandler).toHaveBeenCalledWith(request);
    });
  });
});
