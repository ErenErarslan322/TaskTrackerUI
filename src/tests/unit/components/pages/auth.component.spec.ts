import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthComponent } from '../../../../app/features/auth/auth.component';
import { AuthService } from '../../../../app/features/auth/auth.service';

const authUrl = 'http://localhost:5032/api/auth';

describe('AuthComponent', () => {
  let fixture: ComponentFixture<AuthComponent>;
  let http: HttpTestingController;
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [AuthComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    fixture = TestBed.createComponent(AuthComponent);
    root = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    http.verify();
  });

  it('switches the form to registration and requires the email, username and password', () => {
    expect(root.querySelectorAll('.logo .logo-icon[aria-hidden="true"]')).toHaveLength(1);
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    root.querySelector<HTMLElement>('.auth-switch a')!.click();
    fixture.detectChanges();
    expect(root.querySelector('input[type=email]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.auth-btn')!.click();
    expect(alert).toHaveBeenCalledWith('Lütfen tüm alanları doldurun.');
    http.expectNone(`${authUrl}/register`);

    Object.assign(fixture.componentInstance, {
      authUsername: '  test-user  ', authEmail: 'test@invalid', authPassword: 'test-password'
    });
    root.querySelector<HTMLButtonElement>('.auth-btn')!.click();
    expect(alert).toHaveBeenLastCalledWith('Geçerli bir e-posta adresi girin.');
    http.expectNone(`${authUrl}/register`);

    fixture.componentInstance.authEmail = ' test@example.test ';
    root.querySelector<HTMLButtonElement>('.auth-btn')!.click();
    const request = http.expectOne({ method: 'POST', url: `${authUrl}/register` });
    expect(request.request.body).toEqual({
      username: 'test-user', email: 'test@example.test', password: 'test-password'
    });
    request.flush({ message: 'OK' });
    fixture.detectChanges();
    expect(root.textContent).toContain('test@example.test adresinin gelen kutusunu kontrol edin');
    expect(TestBed.inject(AuthService).isLoggedIn()).toBe(false);
  });

  it('accepts registration passwords from 8 through 32 characters', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    Object.assign(fixture.componentInstance, {
      authUsername: 'test-user', authEmail: 'test@example.test'
    });

    for (const length of [7, 33]) {
      fixture.componentInstance.authPassword = 'a'.repeat(length);
      fixture.componentInstance.register();
      expect(alert).toHaveBeenCalledWith('Şifre 8–32 karakter olmalı.');
      http.expectNone(`${authUrl}/register`);
    }

    for (const length of [8, 32]) {
      fixture.componentInstance.authPassword = 'a'.repeat(length);
      fixture.componentInstance.register();
      const request = http.expectOne({ method: 'POST', url: `${authUrl}/register` });
      expect(request.request.body.password).toHaveLength(length);
      request.flush({ message: 'OK' });
    }
  });

  it('reports rejected login and starts a session only after a successful retry', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const button = root.querySelector<HTMLButtonElement>('.auth-btn')!;
    fixture.componentInstance.authUsername = '  test-user  ';
    fixture.componentInstance.authPassword = 'test-password';
    button.click();
    http.expectOne(`${authUrl}/login`).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(alert).toHaveBeenCalledWith('Giriş başarısız: Bilgilerinizi kontrol edin.');
    expect(TestBed.inject(AuthService).isLoggedIn()).toBe(false);
    expect(fixture.componentInstance.authPassword).toBe('test-password');

    button.click();
    const request = http.expectOne({ method: 'POST', url: `${authUrl}/login` });
    expect(request.request.body).toEqual({ username: 'test-user', password: 'test-password' });
    request.flush({ username: 'test-user', token: 'test-token', userId: 2 });
    expect(TestBed.inject(AuthService).isLoggedIn()).toBe(true);
    expect(fixture.componentInstance.authPassword).toBe('');
  });

  it('explains the temporary limit after five login attempts', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    fixture.componentInstance.authUsername = 'test-user';
    fixture.componentInstance.authPassword = 'correct-password';

    for (let attempt = 0; attempt < 5; attempt++) {
      fixture.componentInstance.login();
      http.expectOne(`${authUrl}/login`).flush({}, { status: 401, statusText: 'Unauthorized' });
    }

    fixture.componentInstance.login();
    http.expectOne(`${authUrl}/login`).flush({}, { status: 429, statusText: 'Too Many Requests' });
    expect(alert).toHaveBeenLastCalledWith('Çok fazla giriş denemesi yaptınız. Bir dakika bekleyip tekrar deneyin.');
    expect(TestBed.inject(AuthService).isLoggedIn()).toBe(false);
  });

  it('explains that an unverified account cannot log in yet', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    fixture.componentInstance.authUsername = 'test-user';
    fixture.componentInstance.authPassword = 'test-password';
    fixture.componentInstance.login();
    http.expectOne(`${authUrl}/login`).flush({ code: 'email_unverified' }, { status: 403, statusText: 'Forbidden' });
    expect(alert).toHaveBeenCalledWith('Giriş yapmak için kayıt e-postanızdaki bağlantıyı kullanın.');
  });

  it('requests a reset email', () => {
    root.querySelectorAll<HTMLButtonElement>('.auth-extra-links button')[0].click();
    fixture.detectChanges();
    fixture.componentInstance.authEmail = 'test@invalid';
    fixture.componentInstance.forgotPassword();
    http.expectNone(`${authUrl}/forgot-password`);
    fixture.componentInstance.authEmail = 'test@example.test';
    root.querySelector<HTMLButtonElement>('.auth-btn')!.click();
    const forgot = http.expectOne(`${authUrl}/forgot-password`);
    expect(forgot.request.body).toEqual({ email: 'test@example.test' });
    forgot.flush({});
    fixture.detectChanges();
    expect(root.textContent).toContain('Bu adres doğrulanmış bir hesaba aitse');
  });

  it('waits for approval before confirming the registration and removes its token from the URL', () => {
    fixture.destroy();
    window.history.pushState({}, '', '/tasks?verify=verify-token');
    const linkedFixture = TestBed.createComponent(AuthComponent);
    linkedFixture.detectChanges();
    http.expectNone(`${authUrl}/verify-email`);
    (linkedFixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.auth-btn')!.click();
    const verification = http.expectOne(`${authUrl}/verify-email`);
    expect(verification.request.body).toEqual({ token: 'verify-token' });
    expect(window.location.search).toBe('');
    verification.flush({});
    linkedFixture.detectChanges();
    expect((linkedFixture.nativeElement as HTMLElement).textContent).toContain('Hesabınız oluşturuldu');
    linkedFixture.destroy();
  });

  it('uses the reset link once to set a matching new password', async () => {
    fixture.destroy();
    window.history.pushState({}, '', '/tasks?reset=reset-token');
    const linkedFixture = TestBed.createComponent(AuthComponent);
    linkedFixture.detectChanges();
    linkedFixture.componentInstance.authPassword = 'new-password';
    linkedFixture.componentInstance.passwordConfirm = 'new-password';
    (linkedFixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.auth-btn')!.click();
    const reset = http.expectOne(`${authUrl}/reset-password`);
    expect(reset.request.body).toEqual({ token: 'reset-token', password: 'new-password' });
    reset.flush({});
    await linkedFixture.whenStable();
    linkedFixture.detectChanges();
    expect((linkedFixture.nativeElement as HTMLElement).textContent).toContain('Şifreniz değiştirildi');
    linkedFixture.destroy();
  });
});
