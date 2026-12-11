// mobile/src/lib/svgAssets.ts
// Raw SVG XML content for heatmap figures - loaded as strings for dynamic manipulation
// These match the structure of the SVG files but are simplified versions
// containing only the path elements needed for coloring

// Import the actual SVG files and read them
// For react-native with metro, we use a different approach

// Export functions that fetch the SVG content
export const SVG_FRONT_ASSET = require('../../assets/heatmap-front-lines.svg');
export const SVG_BACK_ASSET = require('../../assets/heatmap-back-lines.svg');

// Note: With react-native-svg-transformer, these are React components
// To get raw XML, we would need to use a different bundler configuration
// or store the SVG content as JS strings directly
