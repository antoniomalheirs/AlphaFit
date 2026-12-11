const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Lighthouse configuration for performance testing
const config = {
    urls: [
        { name: 'login', url: 'http://localhost:3000/login' },
        { name: 'register', url: 'http://localhost:3000/register' },
        { name: 'forgot-password', url: 'http://localhost:3000/forgot-password' },
    ],
    thresholds: {
        performance: 80,
        accessibility: 90,
        'best-practices': 80,
        seo: 80,
    },
    outputDir: path.join(__dirname, '..', 'results', 'lighthouse'),
};

async function runLighthouse() {
    // Create output directory
    if (!fs.existsSync(config.outputDir)) {
        fs.mkdirSync(config.outputDir, { recursive: true });
    }

    console.log('🚀 Running Lighthouse Performance Audits...\n');

    const results = [];

    for (const page of config.urls) {
        console.log(`📊 Testing: ${page.name} (${page.url})`);

        const outputPath = path.join(config.outputDir, `${page.name}.html`);
        const jsonPath = path.join(config.outputDir, `${page.name}.json`);

        try {
            // Run Lighthouse
            execSync(
                `npx lighthouse ${page.url} --output html --output json --output-path ${outputPath.replace('.html', '')} --chrome-flags="--headless --no-sandbox"`,
                { stdio: 'pipe' }
            );

            // Read JSON results
            if (fs.existsSync(jsonPath)) {
                const report = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
                const scores = {
                    name: page.name,
                    url: page.url,
                    performance: Math.round(report.categories.performance.score * 100),
                    accessibility: Math.round(report.categories.accessibility.score * 100),
                    bestPractices: Math.round(report.categories['best-practices'].score * 100),
                    seo: Math.round(report.categories.seo.score * 100),
                };
                results.push(scores);
                console.log(`   ✅ Performance: ${scores.performance}%`);
                console.log(`   ✅ Accessibility: ${scores.accessibility}%`);
            }
        } catch (error) {
            console.error(`   ❌ Error testing ${page.name}: ${error.message}`);
            results.push({
                name: page.name,
                url: page.url,
                error: error.message,
            });
        }

        console.log('');
    }

    // Save summary
    const summaryPath = path.join(config.outputDir, 'summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(results, null, 2));

    // Print summary
    console.log('\n╔═══════════════════════════════════════════════════════════════╗');
    console.log('║                 LIGHTHOUSE AUDIT SUMMARY                       ║');
    console.log('╠═══════════════════════════════════════════════════════════════╣');

    for (const result of results) {
        if (result.error) {
            console.log(`║  ${result.name.padEnd(20)} ERROR: ${result.error.substring(0, 30)}`);
        } else {
            console.log(`║  ${result.name.padEnd(20)} P:${result.performance}% A:${result.accessibility}% BP:${result.bestPractices}% SEO:${result.seo}%`);
        }
    }

    console.log('╚═══════════════════════════════════════════════════════════════╝');
    console.log(`\n📁 Reports saved to: ${config.outputDir}`);
}

runLighthouse().catch(console.error);

module.exports = { config, runLighthouse };
