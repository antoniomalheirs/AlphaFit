import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/**
 * SPIKE TEST - ALL ROUTES
 * Simulates sudden traffic bursts
 */

const errorRate = new Rate('server_errors');
const latency = new Trend('latency');

export const options = {
    stages: [
        { duration: '1m', target: 10 },
        { duration: '10s', target: 200 },
        { duration: '3m', target: 200 },
        { duration: '10s', target: 10 },
        { duration: '1m', target: 10 },
        { duration: '10s', target: 300 },
        { duration: '2m', target: 300 },
        { duration: '30s', target: 0 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<5000'],
        server_errors: ['rate<0.15'],
    },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// ALL ROUTES
const PUBLIC = ['/', '/login', '/register', '/forgot-password', '/hits-heatmap'];

const AUTH_GET = [
    '/api/me', '/api/clients', '/api/clients/1', '/api/client-tasks', '/api/client-tasks/1',
    '/api/exercise-templates', '/api/exercise-templates/1',
    '/api/feedback', '/api/feedback/threads', '/api/todos', '/api/todos/1',
    '/api/client/me', '/api/client/todos', '/api/clients/1/assessments',
];

const AUTH_POST = [
    { url: '/api/clients', body: { name: 'T', email: 't@t.com' } },
    { url: '/api/client-tasks', body: { clientId: 1 } },
    { url: '/api/exercise-templates', body: { name: 'T' } },
    { url: '/api/todos', body: { title: 'T' } },
    { url: '/api/feedback', body: { clientId: 1, message: 'T' } },
];

export default function spikeScenario() {
    const rand = Math.random();
    let res;

    if (rand < 0.3) {
        const page = PUBLIC[Math.floor(Math.random() * PUBLIC.length)];
        res = http.get(`${BASE_URL}${page}`);
    } else if (rand < 0.7) {
        const url = AUTH_GET[Math.floor(Math.random() * AUTH_GET.length)];
        res = http.get(`${BASE_URL}${url}`, { headers: { 'Content-Type': 'application/json' } });
    } else {
        const api = AUTH_POST[Math.floor(Math.random() * AUTH_POST.length)];
        res = http.post(`${BASE_URL}${api.url}`, JSON.stringify(api.body), { headers: { 'Content-Type': 'application/json' } });
    }

    check(res, {
        'responds': (r) => r.status !== 0,
        'no 5xx': (r) => r.status < 500,
    });

    latency.add(res.timings.duration);
    errorRate.add(res.status >= 500);
}

export function handleSummary(data) {
    const m = data.metrics;
    const reqs = m.http_reqs && m.http_reqs.values ? m.http_reqs.values : {};
    const lat = m.latency && m.latency.values ? m.latency.values : {};
    const err = m.server_errors && m.server_errors.values ? m.server_errors.values : {};

    return {
        'tests/performance/results/spike-summary.json': JSON.stringify(data, null, 2),
        stdout: `
╔══════════════════════════════════════════════════════════════╗
║              SPIKE TEST - ALL ROUTES                          ║
╠══════════════════════════════════════════════════════════════╣
║  Max VUs: 300 | Requests: ${reqs.count || 0} | Errors: ${((err.rate || 0) * 100).toFixed(2)}%
║  Latency: avg ${(lat.avg || 0).toFixed(0)}ms | P95 ${(lat['p(95)'] || 0).toFixed(0)}ms | max ${(lat.max || 0).toFixed(0)}ms
║  Throughput: ${(reqs.rate || 0).toFixed(2)} req/s
╚══════════════════════════════════════════════════════════════╝
`,
    };
}
