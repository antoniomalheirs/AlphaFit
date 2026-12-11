import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                    PUBLIC ROUTES PERFORMANCE TEST                         ║
 * ║                                                                           ║
 * ║  Testa rotas que NÃO requerem autenticação:                               ║
 * ║  - Páginas públicas (GET)                                                 ║
 * ║  - APIs GET públicas                                                      ║
 * ║                                                                           ║
 * ║  NOTA: Rotas POST públicas foram removidas pois têm proteção CSRF         ║
 * ║  que bloqueia requests de ferramentas de load test (comportamento correto)║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 */

// ═══════════════════════════════════════════════════════════════
// CUSTOM METRICS
// ═══════════════════════════════════════════════════════════════
var pageLatency = new Trend('page_latency');
var apiLatency = new Trend('api_latency');
var errorRate = new Rate('server_errors');
var successCount = new Counter('success_count');

// ═══════════════════════════════════════════════════════════════
// TEST OPTIONS
// ═══════════════════════════════════════════════════════════════
export var options = {
    stages: [
        { duration: '30s', target: 20 },
        { duration: '1m', target: 50 },
        { duration: '30s', target: 50 },
        { duration: '30s', target: 0 },
    ],
    thresholds: {
        http_req_duration: ['p(95)<2000'],
        page_latency: ['p(95)<2000'],
        api_latency: ['p(95)<1000'],
        server_errors: ['rate<0.01'],
    },
};

var BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// ═══════════════════════════════════════════════════════════════
// PUBLIC PAGES (GET - No auth required)
// ═══════════════════════════════════════════════════════════════
var PUBLIC_PAGES = [
    { name: 'Homepage', url: '/' },
    { name: 'Login Page', url: '/login' },
    { name: 'Register Page', url: '/register' },
    { name: 'Forgot Password Page', url: '/forgot-password' },
    { name: 'Public Heatmap', url: '/hits-heatmap' },
];

// ═══════════════════════════════════════════════════════════════
// PUBLIC API ROUTES (GET only - POST routes have CSRF protection)
// ═══════════════════════════════════════════════════════════════
var PUBLIC_API_GET = [
    {
        name: 'GET /api/verify-email (invalid token)',
        url: '/api/verify-email?token=invalid-test-token-k6'
    },
];

// ═══════════════════════════════════════════════════════════════
// MAIN TEST FUNCTION
// ═══════════════════════════════════════════════════════════════
export default function publicRoutesScenario() {
    var rand = Math.random();

    if (rand < 0.80) {
        // 80% - Test public pages
        testPublicPages();
    } else {
        // 20% - Test GET APIs
        testPublicApiGet();
    }

    sleep(0.1);
}

function testPublicPages() {
    group('PUBLIC PAGES', function () {
        var page = PUBLIC_PAGES[Math.floor(Math.random() * PUBLIC_PAGES.length)];

        var res = http.get(BASE_URL + page.url, {
            tags: { name: page.name, type: 'page' },
        });

        var isSuccess = res.status === 200 || res.status === 302 || res.status === 308;

        check(res, {
            'status OK (200/302/308)': function (r) { return r.status === 200 || r.status === 302 || r.status === 308; },
            'response time < 2s': function (r) { return r.timings.duration < 2000; },
            'has content': function (r) { return r.body && r.body.length > 0; },
        });

        pageLatency.add(res.timings.duration);
        errorRate.add(res.status >= 500);
        if (isSuccess) successCount.add(1);
    });
}

function testPublicApiGet() {
    group('PUBLIC API GET', function () {
        var endpoint = PUBLIC_API_GET[Math.floor(Math.random() * PUBLIC_API_GET.length)];

        var res = http.get(BASE_URL + endpoint.url, {
            headers: { 'Content-Type': 'application/json' },
            tags: { name: endpoint.name, type: 'api' },
        });

        // Para verificação de email com token inválido, esperamos 400 ou 404
        var isExpectedResponse = res.status === 200 || res.status === 400 || res.status === 404;

        check(res, {
            'API responds': function (r) { return r.status !== 0; },
            'not server error': function (r) { return r.status < 500; },
            'expected status': function () { return isExpectedResponse; },
        });

        apiLatency.add(res.timings.duration);
        errorRate.add(res.status >= 500);
        if (res.status < 400) successCount.add(1);
    });
}

// ═══════════════════════════════════════════════════════════════
// SUMMARY REPORT
// ═══════════════════════════════════════════════════════════════
export function handleSummary(data) {
    var m = data.metrics;
    var reqs = m.http_reqs && m.http_reqs.values ? m.http_reqs.values : {};
    var pLat = m.page_latency && m.page_latency.values ? m.page_latency.values : {};
    var aLat = m.api_latency && m.api_latency.values ? m.api_latency.values : {};
    var errors = m.server_errors && m.server_errors.values ? m.server_errors.values : {};
    var success = m.success_count && m.success_count.values ? m.success_count.values : {};

    var totalEndpoints = PUBLIC_PAGES.length + PUBLIC_API_GET.length;

    var summary = '\n' +
        '╔═══════════════════════════════════════════════════════════════════╗\n' +
        '║              PUBLIC ROUTES PERFORMANCE TEST RESULTS               ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  ENDPOINTS TESTED:                                                ║\n' +
        '║    - Public Pages (GET):  ' + padRight(PUBLIC_PAGES.length, 3) + '                                     ║\n' +
        '║    - Public APIs (GET):   ' + padRight(PUBLIC_API_GET.length, 3) + '                                     ║\n' +
        '║    - TOTAL:               ' + padRight(totalEndpoints, 3) + '                                     ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  RESULTS:                                                         ║\n' +
        '║    Total Requests:        ' + padRight(reqs.count || 'N/A', 12) + '                        ║\n' +
        '║    Successful:            ' + padRight(success.count || 0, 12) + '                        ║\n' +
        '║    Server Errors:         ' + padRight(((errors.rate || 0) * 100).toFixed(2) + '%', 12) + '                        ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  PAGE LATENCY:                                                    ║\n' +
        '║    - Average:             ' + padRight((pLat.avg || 0).toFixed(2) + 'ms', 12) + '                        ║\n' +
        '║    - P95:                 ' + padRight((pLat['p(95)'] || 0).toFixed(2) + 'ms', 12) + '                        ║\n' +
        '║    - Max:                 ' + padRight((pLat.max || 0).toFixed(2) + 'ms', 12) + '                        ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  API LATENCY:                                                     ║\n' +
        '║    - Average:             ' + padRight((aLat.avg || 0).toFixed(2) + 'ms', 12) + '                        ║\n' +
        '║    - P95:                 ' + padRight((aLat['p(95)'] || 0).toFixed(2) + 'ms', 12) + '                        ║\n' +
        '║    - Max:                 ' + padRight((aLat.max || 0).toFixed(2) + 'ms', 12) + '                        ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  Throughput:              ' + padRight((reqs.rate || 0).toFixed(2) + ' req/s', 12) + '                        ║\n' +
        '╚═══════════════════════════════════════════════════════════════════╝\n' +
        '\n' +
        'NOTE: POST endpoints (/api/register, /api/auth/password/*) excluded\n' +
        '      due to CSRF protection (correct security behavior).\n';

    return {
        'tests/performance/results/public-routes-summary.json': JSON.stringify(data, null, 2),
        stdout: summary,
    };
}

function padRight(str, len) {
    str = String(str);
    while (str.length < len) str += ' ';
    return str;
}
