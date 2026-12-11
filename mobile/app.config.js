const fs = require('node:fs');
const path = require('node:path');

function getGoogleServicesFile() {
    const configuredPath = process.env.GOOGLE_SERVICES_JSON;
    if (configuredPath) return configuredPath;

    const localPath = path.join(__dirname, 'google-services.json');
    return fs.existsSync(localPath) ? './google-services.json' : undefined;
}

module.exports = ({ config }) => {
    const appEnvironment = process.env.APP_ENV
        || (process.env.NODE_ENV === 'production' ? 'production' : 'development');
    const isDevelopmentBuild = appEnvironment === 'development';
    const android = { ...config.android };
    delete android.googleServicesFile;

    const googleServicesFile = getGoogleServicesFile();
    if (googleServicesFile) android.googleServicesFile = googleServicesFile;

    const plugins = (config.plugins || []).filter((plugin) => {
        const pluginName = Array.isArray(plugin) ? plugin[0] : plugin;
        return pluginName !== 'expo-build-properties';
    });

    return {
        ...config,
        android,
        plugins: [
            ...plugins,
            [
                'expo-build-properties',
                {
                    android: {
                        // HTTP local is allowed only in development builds. Preview and
                        // production keep Android's cleartext restriction enabled.
                        usesCleartextTraffic: isDevelopmentBuild,
                    },
                },
            ],
        ],
    };
};
