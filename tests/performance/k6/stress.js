import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/**
 * STRESS TEST - ALL ROUTES
 * Gradually increases load to find breaking point
 */

const errorRate = new Rate('server_errors');
const latency = new Trend('latency');

export const options = {
    stages: [
        { duration: '2m', target: 10 },
        { duration: '5m', target: 50 },
        { duration: '2m', target: 100 },
        { duration: '5m', target: 100 },
        { duration: '2m', target: 150 },
        { duration: '5m', target: 150 },
        { duration: '2m', target: 200 },
        { duration: '5m', target: 200 },
        { duration: '5m', target: 0 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<5000'],
        server_errors: ['rate<0.10'],
    },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// ALL ROUTES
const PUBLIC_PAGES = ['/', '/login', '/register', '/forgot-password'];
const AUTH_APIS = [
    '/api/me', '/api/clients', '/api/client-tasks', '/api/exercise-templates',
    '/api/feedback', '/api/feedback/threads', '/api/todos', '/api/client/me',
    '/api/clients/1/assessments', '/api/checkout_sessions',
];

export default function stressScenario() {
    const routes = [...PUBLIC_PAGES, ...AUTH_APIS];
    const route = routes[Math.floor(Math.random() * routes.length)];

    const res = http.get(`${BASE_URL}${route}`, {
        headers: { 'Content-Type': 'application/json' },
    });

    check(res, {
        'responds': (r) => r.status !== 0,
        'no 5xx': (r) => r.status < 500,
    });

    latency.add(res.timings.duration);
    errorRate.add(res.status >= 500);

    sleep(0.1);
}

export function handleSummary(data) {
    const m = data.metrics;
    const reqs = m.http_reqs && m.http_reqs.values ? m.http_reqs.values : {};
    const lat = m.latency && m.latency.values ? m.latency.values : {};
    const err = m.server_errors && m.server_errors.values ? m.server_errors.values : {};

    return {
        'tests/performance/results/stress-summary.json': JSON.stringify(data, null, 2),
        stdout: `
╔══════════════════════════════════════════════════════════════╗
║              STRESS TEST - ALL ROUTES                         ║
╠══════════════════════════════════════════════════════════════╣
║  Max VUs: 200 | Duration: 33 minutes
║  Requests: ${reqs.count || 0} | Errors: ${((err.rate || 0) * 100).toFixed(2)}%
║  Latency:  avg ${(lat.avg || 0).toFixed(0)}ms | P95 ${(lat['p(95)'] || 0).toFixed(0)}ms | max ${(lat.max || 0).toFixed(0)}ms
║  Throughput: ${(reqs.rate || 0).toFixed(2)} req/s
╚══════════════════════════════════════════════════════════════╝
`,
    };
}
