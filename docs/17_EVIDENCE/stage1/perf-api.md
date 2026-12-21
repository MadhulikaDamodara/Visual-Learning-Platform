| Endpoint | Requests | Median (ms) | p95 (ms) | Max (ms) |
|---|---:|---:|---:|---:|
| GET /api/health | 200 | 1.84 | 3.00 | 8.32 |
| GET /api/auth/me | 200 | 1.89 | 2.43 | 5.00 |
| GET /api/me/state (300 attempts stored) | 200 | 3.39 | 4.25 | 7.43 |
| PUT /api/me/progress/<key> | 200 | 3.17 | 4.41 | 15.60 |
| POST /api/me/attempts | 200 | 3.36 | 4.14 | 6.48 |
| POST /api/auth/login (password hash check, single request) | 1 | 76.60 | – | – |
