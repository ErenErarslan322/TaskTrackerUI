import { HttpInterceptorFn } from '@angular/common/http';
import { API_BASE_URL } from '../../core/api-endpoints';

const apiUrl = new URL(API_BASE_URL);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const requestUrl = new URL(req.url, document.baseURI);
  if (requestUrl.origin !== apiUrl.origin ||
      (requestUrl.pathname !== apiUrl.pathname && !requestUrl.pathname.startsWith(`${apiUrl.pathname}/`))) {
    return next(req);
  }

  const token = localStorage.getItem('token');
  
  if (token) {
    const cloned = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
    return next(cloned);
  }
  
  return next(req);
};
