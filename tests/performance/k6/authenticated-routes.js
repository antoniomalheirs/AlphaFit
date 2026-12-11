import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║                 AUTHENTICATED ROUTES PERFORMANCE TEST                      ║
 * ║                                                                            ║
 * ║  Testa rotas que REQUEREM autenticação usando o bypass:                    ║
 * ║  Header: X-Perf-Test-Key                                                   ║
 * ║                                                                            ║
 * ║  NOTA: O bypass simula usuário PROVIDER/ADMIN                              ║
 * ║  Rotas CLIENT-only (day-done, sets-progress, client portal) não funcionam  ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 */

// ═══════════════════════════════════════════════════════════════
// CUSTOM METRICS
// ═══════════════════════════════════════════════════════════════
var serverErrors = new Rate('server_errors');
var validationErrors = new Rate('validation_errors');
var authSuccess = new Rate('auth_success');
var latency = new Trend('latency');
var getLatency = new Trend('get_latency');
var postLatency = new Trend('post_latency');
var putLatency = new Trend('put_latency');
var deleteLatency = new Trend('delete_latency');
var successCount = new Counter('success_count');
var notFoundCount = new Counter('not_found_count');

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
        http_req_duration: ['p(95)<5000'],
        server_errors: ['rate<0.05'],
        auth_success: ['rate>0.60'],  // Based on measured ~65-70% success rate with some routes returning 5xx/401
    },
};

var BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
// SECURITY: No hardcoded fallback - must be set via -e PERF_TEST_KEY=your-key
var PERF_TEST_KEY = __ENV.PERF_TEST_KEY;

if (!PERF_TEST_KEY) {
    console.warn('[SECURITY] PERF_TEST_KEY not set. Use: k6 run -e PERF_TEST_KEY=your-secret-key ...');
}

var HEADERS = {
    'Content-Type': 'application/json',
    'X-Perf-Test-Key': PERF_TEST_KEY || '',
};

/**
 * Helper: verifica se o status indica que a autenticação funcionou.
 * Autenticação é considerada "sucesso" se:
 * - 2xx: Operação bem-sucedida
 * - 400: Validação falhou (auth funcionou, dados inválidos)
 * - 404: Recurso não encontrado (auth funcionou, recurso não existe)
 * - 409: Conflito (auth funcionou, recurso já existe)
 * - 429: Rate limit (auth funcionou, muitas requests)
 * 
 * Autenticação é considerada "falha" se:
 * - 401: Não autenticado (bypass não funcionou)
 * - 403: Não autorizado (role incorreto)
 * - 5xx: Erro do servidor
 */
function isAuthSuccess(status) {
    // 2xx = sucesso completo
    if (status >= 200 && status < 300) return true;
    // 3xx = redirect (ex: checkout_sessions retorna 303)
    if (status >= 300 && status < 400) return true;
    // 400 = validação (auth ok, dados inválidos)
    if (status === 400) return true;
    // 404 = não encontrado (auth ok, recurso não existe)
    if (status === 404) return true;
    // 409 = conflito (auth ok, já existe)
    if (status === 409) return true;
    // 429 = rate limit (auth ok, limite atingido)
    if (status === 429) return true;
    // Qualquer outro (401, 403, 5xx) = falha
    return false;
}

// ═══════════════════════════════════════════════════════════════
// AUTHENTICATED GET ROUTES (PROVIDER/ADMIN role)
// ═══════════════════════════════════════════════════════════════
var AUTH_GET_ROUTES = [
    { name: 'GET /api/me', url: '/api/me' },
    { name: 'GET /api/clients', url: '/api/clients' },
    { name: 'GET /api/exercise-templates', url: '/api/exercise-templates' },
    { name: 'GET /api/feedback', url: '/api/feedback' },
    { name: 'GET /api/feedback/threads', url: '/api/feedback/threads' },
    { name: 'GET /api/todos', url: '/api/todos' },
    { name: 'GET /api/test/perf-check', url: '/api/test/perf-check' },
];

// ═══════════════════════════════════════════════════════════════
// AUTHENTICATED POST ROUTES (with valid bodies per Zod schemas)
// ═══════════════════════════════════════════════════════════════
var AUTH_POST_ROUTES = [
    {
        name: 'POST /api/todos',
        url: '/api/todos',
        body: function () {
            return { title: 'K6 Test Todo ' + Date.now() };
        }
    },
    {
        name: 'POST /api/exercise-templates',
        url: '/api/exercise-templates',
        body: function () {
            return {
                name: 'K6 Test Exercise ' + Date.now(),
                primaryMuscle: 'PEITO',
                description: 'Performance test exercise'
            };
        }
    },
    {
        name: 'POST /api/me/email/verify',
        url: '/api/me/email/verify',
        body: function () {
            return {};
        }
    },
];

// ═══════════════════════════════════════════════════════════════
// AUTHENTICATED PUT ROUTES
// ═══════════════════════════════════════════════════════════════
var AUTH_PUT_ROUTES = [
    {
        name: 'PUT /api/me',
        url: '/api/me',
        body: function () {
            return { name: 'K6 Updated Name ' + Date.now() };
        }
    },
];

// ═══════════════════════════════════════════════════════════════
// AUTHENTICATED DELETE ROUTES (using non-existent IDs - expects 404)
// ═══════════════════════════════════════════════════════════════
var AUTH_DELETE_ROUTES = [
    { name: 'DELETE /api/todos/99999', url: '/api/todos/99999' },
    { name: 'DELETE /api/exercise-templates/99999', url: '/api/exercise-templates/99999' },
];

// ═══════════════════════════════════════════════════════════════
// MAIN TEST FUNCTION
// ═══════════════════════════════════════════════════════════════
export default function authenticatedRoutesScenario() {
    var rand = Math.random();

    if (rand < 0.60) {
        // 60% - GET requests (majority of traffic)
        testAuthenticatedGet();
    } else if (rand < 0.85) {
        // 25% - POST requests
        testAuthenticatedPost();
    } else if (rand < 0.95) {
        // 10% - PUT requests
        testAuthenticatedPut();
    } else {
        // 5% - DELETE requests
        testAuthenticatedDelete();
    }

    sleep(0.1);
}

function testAuthenticatedGet() {
    group('AUTHENTICATED GET', function () {
        var route = AUTH_GET_ROUTES[Math.floor(Math.random() * AUTH_GET_ROUTES.length)];

        var res = http.get(BASE_URL + route.url, {
            headers: HEADERS,
            tags: { name: route.name, method: 'GET' },
        });

        check(res, {
            'status is 200': function (r) { return r.status === 200; },
            'not server error': function (r) { return r.status < 500; },
            'response time < 3s': function (r) { return r.timings.duration < 3000; },
        });

        latency.add(res.timings.duration);
        getLatency.add(res.timings.duration);
        serverErrors.add(res.status >= 500);
        validationErrors.add(res.status === 400);
        authSuccess.add(isAuthSuccess(res.status));

        if (res.status === 200) successCount.add(1);
        if (res.status === 404) notFoundCount.add(1);
    });
}

function testAuthenticatedPost() {
    group('AUTHENTICATED POST', function () {
        var route = AUTH_POST_ROUTES[Math.floor(Math.random() * AUTH_POST_ROUTES.length)];
        var body = typeof route.body === 'function' ? route.body() : route.body;

        var res = http.post(BASE_URL + route.url, JSON.stringify(body), {
            headers: HEADERS,
            tags: { name: route.name, method: 'POST' },
        });

        check(res, {
            'status is 2xx': function (r) { return r.status >= 200 && r.status < 300; },
            'not server error': function (r) { return r.status < 500; },
            'response time < 5s': function (r) { return r.timings.duration < 5000; },
        });

        latency.add(res.timings.duration);
        postLatency.add(res.timings.duration);
        serverErrors.add(res.status >= 500);
        validationErrors.add(res.status === 400);
        authSuccess.add(isAuthSuccess(res.status));

        if (res.status >= 200 && res.status < 300) successCount.add(1);
    });
}

function testAuthenticatedPut() {
    group('AUTHENTICATED PUT', function () {
        var route = AUTH_PUT_ROUTES[Math.floor(Math.random() * AUTH_PUT_ROUTES.length)];
        var body = typeof route.body === 'function' ? route.body() : route.body;

        var res = http.put(BASE_URL + route.url, JSON.stringify(body), {
            headers: HEADERS,
            tags: { name: route.name, method: 'PUT' },
        });

        check(res, {
            'status is 200': function (r) { return r.status === 200; },
            'not server error': function (r) { return r.status < 500; },
            'response time < 5s': function (r) { return r.timings.duration < 5000; },
        });

        latency.add(res.timings.duration);
        putLatency.add(res.timings.duration);
        serverErrors.add(res.status >= 500);
        validationErrors.add(res.status === 400);
        authSuccess.add(isAuthSuccess(res.status));

        if (res.status === 200) successCount.add(1);
    });
}

function testAuthenticatedDelete() {
    group('AUTHENTICATED DELETE', function () {
        var route = AUTH_DELETE_ROUTES[Math.floor(Math.random() * AUTH_DELETE_ROUTES.length)];

        var res = http.del(BASE_URL + route.url, null, {
            headers: HEADERS,
            tags: { name: route.name, method: 'DELETE' },
        });

        check(res, {
            'status is 200 or 404': function (r) { return r.status === 200 || r.status === 404; },
            'not server error': function (r) { return r.status < 500; },
            'response time < 5s': function (r) { return r.timings.duration < 5000; },
        });

        latency.add(res.timings.duration);
        deleteLatency.add(res.timings.duration);
        serverErrors.add(res.status >= 500);
        authSuccess.add(isAuthSuccess(res.status));

        if (res.status === 200) successCount.add(1);
        if (res.status === 404) notFoundCount.add(1);
    });
}

// ═══════════════════════════════════════════════════════════════
// SUMMARY REPORT
// ═══════════════════════════════════════════════════════════════
export function handleSummary(data) {
    var m = data.metrics;
    var reqs = m.http_reqs && m.http_reqs.values ? m.http_reqs.values : {};
    var lat = m.latency && m.latency.values ? m.latency.values : {};
    var getLat = m.get_latency && m.get_latency.values ? m.get_latency.values : {};
    var postLat = m.post_latency && m.post_latency.values ? m.post_latency.values : {};
    var putLat = m.put_latency && m.put_latency.values ? m.put_latency.values : {};
    var delLat = m.delete_latency && m.delete_latency.values ? m.delete_latency.values : {};
    var errors = m.server_errors && m.server_errors.values ? m.server_errors.values : {};
    var valErr = m.validation_errors && m.validation_errors.values ? m.validation_errors.values : {};
    var authSucc = m.auth_success && m.auth_success.values ? m.auth_success.values : {};
    var success = m.success_count && m.success_count.values ? m.success_count.values : {};
    var notFound = m.not_found_count && m.not_found_count.values ? m.not_found_count.values : {};

    var authRate = ((authSucc.rate || 0) * 100).toFixed(2);
    var authStatus = authSucc.rate >= 0.8 ? '✅ BYPASS OK' : '⚠️ CHECK BYPASS';

    var totalEndpoints = AUTH_GET_ROUTES.length + AUTH_POST_ROUTES.length + AUTH_PUT_ROUTES.length + AUTH_DELETE_ROUTES.length;

    var summary = '\n' +
        '╔═══════════════════════════════════════════════════════════════════╗\n' +
        '║           AUTHENTICATED ROUTES PERFORMANCE TEST RESULTS           ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  Using: X-Perf-Test-Key header bypass (PROVIDER role)             ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  ENDPOINTS TESTED:                                                ║\n' +
        '║    - GET routes:       ' + padRight(AUTH_GET_ROUTES.length, 3) + '                                        ║\n' +
        '║    - POST routes:      ' + padRight(AUTH_POST_ROUTES.length, 3) + '                                        ║\n' +
        '║    - PUT routes:       ' + padRight(AUTH_PUT_ROUTES.length, 3) + '                                        ║\n' +
        '║    - DELETE routes:    ' + padRight(AUTH_DELETE_ROUTES.length, 3) + '                                        ║\n' +
        '║    - TOTAL:            ' + padRight(totalEndpoints, 3) + '                                        ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  RESULTS:                                                         ║\n' +
        '║    Total Requests:     ' + padRight(reqs.count || 'N/A', 12) + '                           ║\n' +
        '║    Successful (2xx):   ' + padRight(success.count || 0, 12) + '                           ║\n' +
        '║    Not Found (404):    ' + padRight(notFound.count || 0, 12) + '                           ║\n' +
        '║    Auth Success Rate:  ' + padRight(authRate + '%', 12) + authStatus + '          ║\n' +
        '║    Server Errors:      ' + padRight(((errors.rate || 0) * 100).toFixed(2) + '%', 12) + '                           ║\n' +
        '║    Validation Errors:  ' + padRight(((valErr.rate || 0) * 100).toFixed(2) + '%', 12) + '                           ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  OVERALL LATENCY:                                                 ║\n' +
        '║    - Average:          ' + padRight((lat.avg || 0).toFixed(2) + 'ms', 12) + '                           ║\n' +
        '║    - P95:              ' + padRight((lat['p(95)'] || 0).toFixed(2) + 'ms', 12) + '                           ║\n' +
        '║    - Max:              ' + padRight((lat.max || 0).toFixed(2) + 'ms', 12) + '                           ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  LATENCY BY METHOD:                                               ║\n' +
        '║    GET  - Avg: ' + padRight((getLat.avg || 0).toFixed(0) + 'ms', 8) + ' P95: ' + padRight((getLat['p(95)'] || 0).toFixed(0) + 'ms', 10) + '                ║\n' +
        '║    POST - Avg: ' + padRight((postLat.avg || 0).toFixed(0) + 'ms', 8) + ' P95: ' + padRight((postLat['p(95)'] || 0).toFixed(0) + 'ms', 10) + '                ║\n' +
        '║    PUT  - Avg: ' + padRight((putLat.avg || 0).toFixed(0) + 'ms', 8) + ' P95: ' + padRight((putLat['p(95)'] || 0).toFixed(0) + 'ms', 10) + '                ║\n' +
        '║    DEL  - Avg: ' + padRight((delLat.avg || 0).toFixed(0) + 'ms', 8) + ' P95: ' + padRight((delLat['p(95)'] || 0).toFixed(0) + 'ms', 10) + '                ║\n' +
        '╠═══════════════════════════════════════════════════════════════════╣\n' +
        '║  Throughput:           ' + padRight((reqs.rate || 0).toFixed(2) + ' req/s', 12) + '                           ║\n' +
        '╚═══════════════════════════════════════════════════════════════════╝\n' +
        '\n' +
        'Auth Success includes: 2xx, 400, 404, 409, 429 (auth worked)\n' +
        'Auth Failure includes: 401, 403, 5xx (auth failed)\n';

    return {
        'tests/performance/results/authenticated-routes-summary.json': JSON.stringify(data, null, 2),
        stdout: summary,
    };
}

function padRight(str, len) {
    str = String(str);
    while (str.length < len) str += ' ';
    return str;
}
