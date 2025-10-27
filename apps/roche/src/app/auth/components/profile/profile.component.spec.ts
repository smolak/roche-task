import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { mock, MockProxy } from 'vitest-mock-extended';
import { BehaviorSubject } from 'rxjs';
import { ProfileComponent } from './profile.component';
import { AuthService } from '../../services/auth';
import { User } from '../../models/user.model';

describe('ProfileComponent', () => {
  let component: ProfileComponent;
  let fixture: ComponentFixture<ProfileComponent>;
  let mockAuthService: MockProxy<AuthService>;
  let mockRouter: MockProxy<Router>;
  let userSubject: BehaviorSubject<User | null>;

  const mockUser: User = {
    id: '123456',
    email: 'test@example.com',
    name: 'Test User',
    picture: 'https://example.com/picture.jpg',
    givenName: 'Test',
    familyName: 'User',
  };

  beforeEach(async () => {
    userSubject = new BehaviorSubject<User | null>(null);
    mockAuthService = mock<AuthService>();
    mockRouter = mock<Router>();

    Object.defineProperty(mockAuthService, 'user$', {
      get: () => userSubject.asObservable(),
    });

    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
  });

  describe('Component Initialization', () => {
    it('should initialize with null user', () => {
      expect(component.user).toBe(null);
    });
  });

  describe('ngOnInit', () => {
    it('should subscribe to user$ and set user when user is present', () => {
      userSubject.next(mockUser);

      fixture.detectChanges(); // Triggers ngOnInit

      expect(component.user).toEqual(mockUser);
    });

    it('should redirect to login when user is null', () => {
      userSubject.next(null);

      fixture.detectChanges();

      expect(component.user).toBe(null);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
    });

    it('should redirect to login when user becomes null after being set', () => {
      userSubject.next(mockUser);
      fixture.detectChanges();

      expect(component.user).toEqual(mockUser);

      userSubject.next(null);
      fixture.detectChanges();

      expect(component.user).toBe(null);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/login']);
    });
  });

  describe('logout', () => {
    it("should call auth service's logout", () => {
      component.logout();

      expect(mockAuthService.logout).toHaveBeenCalled();
    });
  });

  describe('Logout Button', () => {
    beforeEach(() => {
      userSubject.next(mockUser);
      fixture.detectChanges();
    });

    it('should call logout method when logout button is clicked', () => {
      const compiled = fixture.nativeElement as HTMLElement;
      const logoutButton = compiled.querySelector(
        '.logout-button'
      ) as HTMLButtonElement;

      logoutButton.click();

      expect(mockAuthService.logout).toHaveBeenCalled();
    });
  });
});
