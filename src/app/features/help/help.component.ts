import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-help',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-content help-page">
      <header class="help-header">
        <span class="help-eyebrow">TASKTRACKER+ REHBERİ</span>
        <h1>Yardım & Bilgi</h1>
        <p>Çalışma alanında ihtiyacınız olan bölümlere buradan ulaşabilirsiniz.</p>
      </header>

      <section class="help-section" aria-labelledby="help-section-title">
        <div class="help-section-heading">
          <h2 id="help-section-title">Nereden başlamalı?</h2>
          <p>İşlerinizi yönetmek için temel bölümler</p>
        </div>

        <div class="help-grid">
          <article class="help-card">
            <span class="help-card-icon" aria-hidden="true">☑</span>
            <h3>Görevler</h3>
            <p>Görevlerinizi görüntüleyin, düzenleyin ve ilerlemelerini takip edin.</p>
            <a routerLink="/tasks">Görevlere git <span aria-hidden="true">→</span></a>
          </article>

          <article class="help-card">
            <span class="help-card-icon" aria-hidden="true">♟</span>
            <h3>Takımlar</h3>
            <p>Takım üyelerini görüntüleyin ve birlikte çalıştığınız kişileri tanıyın.Kurucu ve yöneticiler diğer üyelere görev tanımlayabilir.</p>
            <a routerLink="/members">Üyelere git <span aria-hidden="true">→</span></a>
          </article>

          <article class="help-card">
            <span class="help-card-icon" aria-hidden="true">✉</span>
            <h3>Mesajlar</h3>
            <p>Takım üyeleriyle iletişim kurun ve konuşmalarınızı takip edin.</p>
            <a routerLink="/messages">Mesajlara git <span aria-hidden="true">→</span></a>
          </article>

          <article class="help-card">
            <span class="help-card-icon" aria-hidden="true">📊</span>
            <h3>İstatistikler</h3>
            <p>Kendinizin ve takımınızın ilerleyişini takip edin.</p>
            <a routerLink="/dashboard">Takip Paneline git <span aria-hidden="true">→</span></a>
          </article>

        </div>
      </section>
    </div>
  `,
  styles: [`
    .help-page { color: var(--text-main); }
    .help-header { max-width: 920px; padding: 28px 32px; margin-bottom: 32px; background: linear-gradient(120deg, var(--surface), var(--help-header-end)); border: 1px solid var(--border-color); border-radius: 16px; }
    .help-eyebrow { display: inline-block; margin-bottom: 12px; color: var(--primary); font-size: 11px; font-weight: 700; letter-spacing: 0.12em; }
    .help-header h1 { margin: 0 0 10px; font-size: clamp(26px, 3vw, 34px); line-height: 1.2; }
    .help-header p { color: var(--text-muted); font-size: 15px; line-height: 1.6; }
    .help-section { max-width: 920px; }
    .help-section-heading { margin-bottom: 18px; }
    .help-section-heading h2 { margin: 0 0 4px; font-size: 20px; }
    .help-section-heading p { color: var(--text-muted); font-size: 14px; }
    .help-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
    .help-card { display: flex; flex-direction: column; min-height: 230px; padding: 24px; background: var(--surface); border: 1px solid var(--border-color); border-radius: 14px; box-shadow: 0 4px 14px rgb(23 43 77 / 5%); }
    .help-card-icon { display: grid; place-items: center; width: 42px; height: 42px; margin-bottom: 22px; border-radius: 11px; background: var(--selected-bg); color: var(--primary); font-size: 22px; }
    .help-card h3 { margin: 0 0 8px; font-size: 18px; }
    .help-card p { margin: 0 0 24px; color: var(--text-muted); font-size: 14px; line-height: 1.6; }
    .help-card a { display: inline-flex; align-items: center; gap: 6px; width: fit-content; margin-top: auto; color: var(--primary); font-size: 14px; font-weight: 600; text-decoration: none; }
    .help-card a:hover { text-decoration: underline; }
    .help-card a:focus-visible { outline: 2px solid var(--primary); outline-offset: 4px; border-radius: 2px; }
    @media (max-width: 850px) { .help-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 600px) { .help-page { padding: 20px; } .help-header { padding: 24px; } .help-grid { grid-template-columns: 1fr; } .help-card { min-height: 0; } }
  `]
})
export class HelpComponent {}
