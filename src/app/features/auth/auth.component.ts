import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from './auth.service';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="auth-wrapper">
      <div class="auth-card">
        <div class="logo">
          <span class="logo-icon" aria-hidden="true"></span>
          <h2>TaskTracker<span>+</span></h2>
        </div>
        <p class="auth-subtitle">{{ screen === 'auth' ? (isLoginMode ? 'Çalışma alanınıza giriş yapın' : 'Yeni bir hesap oluşturun') : screen === 'forgot' ? 'Şifrenizi sıfırlayın' : screen === 'reset' ? 'Yeni şifrenizi belirleyin' : screen === 'complete' ? 'Şifre sıfırlandı' : 'E-posta doğrulama' }}</p>
        
        <div *ngIf="screen === 'auth'" class="auth-form">
          <input type="text" [(ngModel)]="authUsername" placeholder="Kullanıcı Adı" class="input-field" />
          <input *ngIf="!isLoginMode" type="email" [(ngModel)]="authEmail" placeholder="E-posta" class="input-field" />
          <input type="password" [(ngModel)]="authPassword" (keyup.enter)="isLoginMode ? login() : register()" placeholder="Şifre" class="input-field" />
          
          <button (click)="isLoginMode ? login() : register()" class="btn-primary auth-btn" [disabled]="busy">
            {{ isLoginMode ? 'Giriş Yap' : 'Kayıt Ol' }}
          </button>
        </div>

        <p *ngIf="screen === 'auth'" class="auth-switch">
          {{ isLoginMode ? 'Hesabınız yok mu?' : 'Zaten hesabınız var mı?' }}
          <a href="javascript:void(0)" (click)="toggleAuthMode()">
            {{ isLoginMode ? 'Hesap Oluştur' : 'Giriş Yap' }}
          </a>
        </p>
        <p *ngIf="screen === 'auth' && isLoginMode" class="auth-switch auth-extra-links">
          <button type="button" (click)="screen = 'forgot'">Şifremi unuttum</button>
        </p>

        <div *ngIf="screen === 'forgot'" class="auth-form">
          <input type="email" [(ngModel)]="authEmail" (keyup.enter)="forgotPassword()" placeholder="E-posta" class="input-field" aria-label="E-posta" />
          <button type="button" class="btn-primary auth-btn" [disabled]="busy" (click)="forgotPassword()">Sıfırlama bağlantısı gönder</button>
        </div>

        <div *ngIf="screen === 'verify' && verifyToken" class="auth-form">
          <button type="button" class="btn-primary auth-btn" [disabled]="busy" (click)="confirmRegistration()">Kaydı onayla</button>
        </div>

        <div *ngIf="screen === 'reset'" class="auth-form">
          <input type="password" [(ngModel)]="authPassword" placeholder="Yeni şifre" class="input-field" aria-label="Yeni şifre" />
          <input type="password" [(ngModel)]="passwordConfirm" placeholder="Yeni şifre tekrar" class="input-field" aria-label="Yeni şifre tekrar" />
          <button type="button" class="btn-primary auth-btn" [disabled]="busy" (click)="resetPassword()">Şifreyi değiştir</button>
        </div>

        <p *ngIf="screen !== 'auth' && message" class="auth-feedback" [attr.role]="isError ? 'alert' : 'status'">{{ message }}</p>
        <p *ngIf="screen !== 'auth'" class="auth-switch"><button type="button" class="auth-link" (click)="goToLogin()">Girişe dön</button></p>
      </div>
    </div>
  `
})
export class AuthComponent {
  private readonly changeDetector = inject(ChangeDetectorRef);
  screen: 'auth' | 'forgot' | 'verify-pending' | 'verify' | 'reset' | 'complete' = 'auth';
  isLoginMode = true;
  authUsername = '';
  authPassword = '';
  authEmail = '';
  passwordConfirm = '';
  message = '';
  isError = false;
  busy = false;
  verifyToken = '';
  private resetToken = '';
  private readonly fromEmailLink: boolean;

  constructor(public authService: AuthService) {
    const params = new URLSearchParams(window.location.search);
    this.verifyToken = params.get('verify') ?? '';
    this.resetToken = params.get('reset') ?? '';
    this.fromEmailLink = !!this.verifyToken || !!this.resetToken;
    if (this.fromEmailLink) window.history.replaceState({}, '', '/tasks');
    if (this.verifyToken) {
      this.screen = 'verify';
    } else if (this.resetToken) {
      this.screen = 'reset';
    }
  }

  toggleAuthMode() {
    this.isLoginMode = !this.isLoginMode;
    this.authUsername = '';
    this.authPassword = '';
    this.authEmail = '';
  }

  login() {
    const enteredUsername = this.authUsername.trim();
    this.authService.login({ username: enteredUsername, password: this.authPassword }).subscribe({
      next: () => {
        if (!localStorage.getItem('username')) {
          localStorage.setItem('username', enteredUsername);
        }
        this.authUsername = '';
        this.authPassword = '';
      },
      error: (error: HttpErrorResponse) => alert(error.status === 429
        ? 'Çok fazla giriş denemesi yaptınız. Bir dakika bekleyip tekrar deneyin.'
        : error.status === 403 && error.error?.code === 'email_unverified'
          ? 'Giriş yapmak için kayıt e-postanızdaki bağlantıyı kullanın.'
          : 'Giriş başarısız: Bilgilerinizi kontrol edin.')
    });
  }

  register() {
    if (this.busy) return;
    if (!this.authUsername.trim() || !this.authEmail.trim() || !this.authPassword.trim()) {
      alert('Lütfen tüm alanları doldurun.');
      return;
    }
    if (!this.hasValidEmail()) {
      alert('Geçerli bir e-posta adresi girin.');
      return;
    }

    if (this.authPassword.length < 8 || this.authPassword.length > 32) {
      alert('Şifre 8–32 karakter olmalı.');
      return;
    }

    this.busy = true;
    this.authService.register({
      username: this.authUsername.trim(),
      email: this.authEmail.trim(),
      password: this.authPassword
    }).subscribe({
      next: () => {
        this.busy = false;
        this.screen = 'verify-pending';
        this.authPassword = '';
        this.isError = false;
        this.message = `Kayıt işlemini tamamlamak için ${this.authEmail.trim()} adresinin gelen kutusunu kontrol edin.`;
        this.changeDetector.markForCheck();
      },
      error: (err: any) => {
        this.busy = false;
        this.changeDetector.markForCheck();
        const errorMsg = err.error?.message || err.error?.Message || 'Bir hata oluştu.';
        alert('Kayıt başarısız: ' + errorMsg);
      }
    });
  }

  confirmRegistration() {
    if (!this.verifyToken || this.busy) return;
    this.busy = true;
    this.authService.verifyEmail(this.verifyToken).subscribe({
      next: () => {
        this.busy = false;
        this.isError = false;
        this.verifyToken = '';
        this.message = 'Hesabınız oluşturuldu. Giriş yapabilirsiniz.';
        this.changeDetector.markForCheck();
      },
      error: (error: HttpErrorResponse) => this.showRequestError(error)
    });
  }

  forgotPassword() {
    if (this.busy) return;
    if (!this.hasValidEmail()) {
      this.isError = true;
      this.message = 'Geçerli bir e-posta adresi girin.';
      return;
    }
    this.busy = true;
    this.authService.forgotPassword(this.authEmail.trim()).subscribe({
      next: () => {
        this.busy = false;
        this.isError = false;
        this.message = 'Bu adres doğrulanmış bir hesaba aitse gelen kutunuza bir sıfırlama bağlantısı ulaşır.';
        this.changeDetector.markForCheck();
      },
      error: (error: HttpErrorResponse) => this.showRequestError(error)
    });
  }

  resetPassword() {
    if (this.authPassword.length < 8 || this.authPassword.length > 32 || this.authPassword !== this.passwordConfirm) {
      this.isError = true;
      this.message = 'Şifreler aynı olmalı ve 8–32 karakter içermeli.';
      return;
    }
    if (this.busy) return;
    this.busy = true;
    this.authService.resetPassword(this.resetToken, this.authPassword).subscribe({
      next: () => {
        this.busy = false;
        this.isError = false;
        this.authService.logout();
        this.authPassword = '';
        this.passwordConfirm = '';
        this.screen = 'complete';
        this.message = 'Şifreniz değiştirildi. Yeni şifrenizle giriş yapın.';
        this.changeDetector.markForCheck();
      },
      error: (error: HttpErrorResponse) => this.showRequestError(error)
    });
  }

  goToLogin() {
    if (this.fromEmailLink) {
      window.location.assign('/tasks');
      return;
    }
    this.screen = 'auth';
    this.isLoginMode = true;
    this.message = '';
  }

  private showRequestError(error: HttpErrorResponse) {
    this.busy = false;
    this.isError = true;
    this.message = error.status === 429 ? 'Çok fazla istek gönderdiniz. Birkaç dakika bekleyin.'
      : error.error?.message ?? 'İstek tamamlanamadı. Daha sonra tekrar deneyin.';
    this.changeDetector.markForCheck();
  }

  private hasValidEmail() {
    const field = document.createElement('input');
    field.type = 'email';
    field.required = true;
    field.value = this.authEmail.trim();
    const [mailbox, domain = ''] = field.value.split('@');
    return field.value.length <= 254 && field.checkValidity() &&
      mailbox.length <= 64 && !mailbox.startsWith('.') && !mailbox.endsWith('.') && !mailbox.includes('..') &&
      /\.(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/i.test(domain);
  }
}
