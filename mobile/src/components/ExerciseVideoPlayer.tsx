// mobile/src/components/ExerciseVideoPlayer.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, useWindowDimensions } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useEvent } from 'expo';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    videoUrl?: string;
    title?: string;
    thumbnail?: string;
};

/**
 * Exercise video player component
 * Shows inline video player for exercise demonstrations
 */
export default function ExerciseVideoPlayer({ videoUrl, title }: Props) {
    const { theme } = useTheme();
    const { width } = useWindowDimensions();
    const videoHeight = (width - 32) * (9 / 16);
    const styles = getStyles(theme, videoHeight);

    const [loading, setLoading] = useState(Boolean(videoUrl));
    const [error, setError] = useState(false);

    const player = useVideoPlayer(videoUrl || null, (p) => {
        p.loop = true;
    });

    const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
    const { status, error: statusError } = useEvent(player, 'statusChange', { status: player.status });

    useEffect(() => {
        setError(false);
        setLoading(Boolean(videoUrl));
    }, [videoUrl]);

    useEffect(() => {
        if (status === 'readyToPlay') {
            setLoading(false);
        } else if (status === 'error' || statusError) {
            setError(true);
            setLoading(false);
        }
    }, [status, statusError]);

    if (!videoUrl) {
        return (
            <View style={styles.placeholder}>
                <Feather name="video-off" size={32} color={theme.colors.muted} />
                <Text style={styles.placeholderText}>Sem vídeo disponível</Text>
            </View>
        );
    }

    const togglePlay = () => {
        if (isPlaying) {
            player.pause();
        } else {
            player.play();
        }
    };

    if (error) {
        return (
            <View style={styles.errorContainer}>
                <Feather name="alert-circle" size={32} color={theme.colors.danger} />
                <Text style={styles.errorText}>Erro ao carregar vídeo</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {title && <Text style={styles.title}>{title}</Text>}

            <View style={styles.videoWrapper}>
                <VideoView
                    player={player}
                    style={styles.video}
                    nativeControls
                    contentFit="contain"
                />

                {loading && (
                    <View style={styles.loadingOverlay}>
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                    </View>
                )}

                {!loading && !isPlaying && (
                    <TouchableOpacity style={styles.playButton} onPress={togglePlay} accessibilityRole="button" accessibilityLabel="Alternar reprodução do vídeo">
                        <View style={styles.playButtonInner}>
                            <Feather name="play" size={32} color="#fff" />
                        </View>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

const getStyles = (theme: any, videoHeight: number) => StyleSheet.create({
    container: {
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    title: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        padding: 12,
        paddingBottom: 8,
    },
    videoWrapper: {
        position: 'relative',
        width: '100%',
        height: videoHeight,
        backgroundColor: '#000',
    },
    video: {
        width: '100%',
        height: '100%',
    },
    loadingOverlay: {
        position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    playButton: {
        position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
    },
    playButtonInner: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(0,0,0,0.6)',
        alignItems: 'center',
        justifyContent: 'center',
        paddingLeft: 4,
    },
    placeholder: {
        height: videoHeight,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    placeholderText: {
        fontSize: 13,
        color: theme.colors.muted,
    },
    errorContainer: {
        height: videoHeight,
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    errorText: {
        fontSize: 13,
        color: theme.colors.danger,
    },
});
