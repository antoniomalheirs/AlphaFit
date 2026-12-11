// mobile/src/components/BodyHeatmapFigure.tsx
// Body heatmap visualization with dynamic muscle coloring
import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';
import { useTheme } from '../contexts/ThemeContext';
import {
    FRONT_PATH_SEGMENTS,
    BACK_PATH_SEGMENTS,
    buildSegmentColorMap,
    HeatmapPathSegment,
} from '../lib/heatmapSegments';

// Import base SVGs (for the silhouette/outline)
import HeatmapFrontLines from '../../assets/heatmap-front-lines.svg';
import HeatmapBackLines from '../../assets/heatmap-back-lines.svg';

// Path data for muscle segments - extracted from the SVGs
// These are the d="" attributes for each muscle path
import { FRONT_PATH_DATA, BACK_PATH_DATA } from '../lib/heatmapPathData';

type MuscleVolume = {
    completed: number;
    planned: number;
    percent: number;
};

type Props = {
    volumes: Record<string, MuscleVolume>;
    maxCompleted: number;
    view: 'front' | 'back';
};

export default function BodyHeatmapFigure({ volumes, maxCompleted, view }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const title = view === 'front' ? 'Frontal' : 'Posterior';
    const segments = view === 'front' ? FRONT_PATH_SEGMENTS : BACK_PATH_SEGMENTS;
    const pathData = view === 'front' ? FRONT_PATH_DATA : BACK_PATH_DATA;
    const SvgComponent = view === 'front' ? HeatmapFrontLines : HeatmapBackLines;

    // Build color map for segments
    const colorMap = useMemo(() => {
        return buildSegmentColorMap(segments, volumes, maxCompleted, theme.colors.surfaceMuted);
    }, [segments, volumes, maxCompleted, theme.colors.surfaceMuted]);

    // Log for debugging
    if (__DEV__ && Object.keys(colorMap).length > 0) {
    }

    return (
        <View style={styles.container}>
            <View style={styles.titleRow}>
                <View style={styles.dot} />
                <Text style={styles.title}>{title}</Text>
            </View>

            <View style={styles.svgContainer}>
                {/* Base SVG with outline/silhouette */}
                <SvgComponent
                    width="100%"
                    height="100%"
                    preserveAspectRatio="xMidYMid meet"
                />

                {/* Colored overlay for muscle segments */}
                <View style={styles.overlayContainer}>
                    <Svg
                        width="100%"
                        height="100%"
                        viewBox="0 0 425 690"
                        preserveAspectRatio="xMidYMid meet"
                    >
                        <G>
                            {Object.entries(colorMap).map(([segmentId, color]) => {
                                const d = pathData[segmentId];
                                if (!d) return null;

                                return (
                                    <Path
                                        key={segmentId}
                                        d={d}
                                        fill={color}
                                        fillOpacity={0.7}
                                        stroke={color}
                                        strokeWidth={1}
                                    />
                                );
                            })}
                        </G>
                    </Svg>
                </View>
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 12,
        alignItems: 'center',
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: theme.colors.primary,
    },
    title: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    svgContainer: {
        width: '100%',
        aspectRatio: 425 / 690,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    overlayContainer: {
        position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    },
});
