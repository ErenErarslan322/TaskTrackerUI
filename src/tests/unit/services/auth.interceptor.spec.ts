import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authInterceptor } from '../../../app/features/auth/auth.interceptor';
import { API_BASE_URL } from '../../../app/core/api-endpoints';

describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem('token');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()]
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    localStorage.removeItem('token');
    http.verify();
  });

  it('adds the current Bearer token while preserving the request body and custom headers', () => {
    localStorage.setItem('token', 'current-session');
    const payload = { name: 'Test takımı' };
    const url = `${API_BASE_URL}/teams`;
    client.post(url, payload, { headers: { 'X-Test': 'preserve' } }).subscribe();
    const request = http.expectOne({ method: 'POST', url });
    expect(request.request.headers.get('Authorization')).toBe('Bearer current-session');
    expect(request.request.headers.get('X-Test')).toBe('preserve');
    expect(request.request.body).toEqual(payload);
    request.flush({});
  });

  it('sends requests without an authorization header after logout', () => {
    const url = `${API_BASE_URL}/tasks`;
    client.get(url).subscribe();
    const request = http.expectOne(url);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush([]);
  });

  it.each(['https://example.test/api/tasks', `${API_BASE_URL}-other/tasks`,
    `${API_BASE_URL}/../other`, '/api/tasks'])('does not send the session to %s', url => {
    localStorage.setItem('token', 'current-session');
    client.get(url).subscribe();
    const request = http.expectOne(url);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });
});
