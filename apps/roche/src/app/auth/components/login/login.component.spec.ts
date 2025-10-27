import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ElementRef } from '@angular/core';
import { describe, it, expect, beforeEach } from 'vitest';
import { mock, MockProxy } from 'vitest-mock-extended';
import { LoginComponent } from './login.component';
import { AuthService } from '../../services/auth';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let mockAuthService: MockProxy<AuthService>;
  let mockRouter: MockProxy<Router>;

  beforeEach(async () => {
    mockAuthService = mock<AuthService>();
    mockRouter = mock<Router>();

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
  });

  describe('Component Initialization', () => {
    it('should initialize with default values', () => {
      expect(component.isLoading).toBe(false);
      expect(component.errorMessage).toBe('');

      expect(component).toHaveProperty('googleButton');
    });
  });

  describe('ngOnInit', () => {
    it('should redirect to profile if user is already authenticated', () => {
      mockAuthService.isAuthenticated.mockReturnValue(true);

      fixture.detectChanges(); // Triggers ngOnInit

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/profile']);
    });

    it('should not redirect if user is not authenticated', () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      fixture.detectChanges();

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should initialize Google Auth on component init', () => {
      mockAuthService.isAuthenticated.mockReturnValue(false);

      fixture.detectChanges();

      expect(mockAuthService.initGoogleAuth).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should render Google button when googleButton element exists', () => {
      const buttonElement = document.createElement('div');
      const mockElementRef = { nativeElement: buttonElement } as ElementRef;
      component.googleButton = mockElementRef;

      component.ngAfterViewInit();

      expect(mockAuthService.renderGoogleButton).toHaveBeenCalledWith(
        buttonElement
      );
    });

    it('should not call renderGoogleButton when googleButton is not defined', () => {
      delete (component as { googleButton?: ElementRef }).googleButton;

      component.ngAfterViewInit();

      expect(mockAuthService.renderGoogleButton).not.toHaveBeenCalled();
    });
  });

  describe('Error Message Display', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.mockReturnValue(false);
    });

    it('should display error message when errorMessage is set', () => {
      component.errorMessage = 'Login failed';

      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;

      const errorElement = compiled.querySelector('.error-message');
      expect(errorElement).toBeTruthy();
      expect(errorElement?.textContent?.trim()).toBe('Login failed');
    });
  });

  describe('Loading Spinner Display', () => {
    beforeEach(() => {
      mockAuthService.isAuthenticated.mockReturnValue(false);
    });

    it('should display loading spinner when isLoading is true', () => {
      component.isLoading = true;

      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;

      const loadingSpinner = compiled.querySelector('.loading-spinner');
      expect(loadingSpinner).toBeTruthy();
    });
  });
});
