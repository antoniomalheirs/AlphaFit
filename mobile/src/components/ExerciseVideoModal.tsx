import React, { useMemo, useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    useWindowDimensions,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';
import ExerciseVideoPlayer from './ExerciseVideoPlayer';

export type VideoPlatform =
    | 'youtube'
    | 'vimeo'
    | 'instagram'
    | 'tiktok'
    | 'facebook'
    | 'dailymotion'
    | 'file';

export type VideoOrientation = 'landscape' | 'portrait';

export type VideoPlayerMeta = {
    mode: 'native' | 'iframe';
    src: string;
    platform: VideoPlatform;
    orientation: VideoOrientation;
};

export function getVideoPlayerMeta(url?: string | null): VideoPlayerMeta | null {
    if (!url) return null;
    const trimmed = url.trim();
    if (!trimmed) return null;

    let parsed: URL | null = null;
    try {
        parsed = new URL(trimmed);
    } catch {
        return {
            mode: 'native',
            src: trimmed,
            platform: 'file',
            orientation: 'landscape',
        };
    }

    const hostname = parsed.hostname.toLowerCase();
    const rawPath = parsed.pathname;
    const pathname = rawPath.toLowerCase();

    if (pathname.startsWith('/shorts/')) {
        const parts = rawPath.split('/').filter(Boolean);
        const id = parts[1] || null;
        const embed = id ? `https://www.youtube.com/embed/${id}?playsinline=1&rel=0` : trimmed;

        return {
            mode: 'iframe',
            src: embed,
            platform: 'youtube',
            orientation: 'portrait',
        };
    }

    if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) {
        let videoId: string | null = null;

        if (hostname.includes('youtu.be')) {
            videoId = rawPath.replace('/', '');
        } else if (parsed.searchParams.get('v')) {
            videoId = parsed.searchParams.get('v');
        } else if (pathname.startsWith('/embed/')) {
            const parts = rawPath.split('/').filter(Boolean);
            videoId = parts[1] || null;
        }

        const embedSrc = videoId
            ? `https://www.youtube.com/embed/${videoId}?playsinline=1&rel=0`
            : trimmed;

        return {
            mode: 'iframe',
            src: embedSrc,
            platform: 'youtube',
            orientation: 'landscape',
        };
    }

    if (hostname.includes('vimeo.com')) {
        const parts = rawPath.split('/').filter(Boolean);
        const id = parts[0];
        const embed = id ? `https://player.vimeo.com/video/${id}` : trimmed;

        return {
            mode: 'iframe',
            src: embed,
            platform: 'vimeo',
            orientation: 'landscape',
        };
    }

    if (hostname.includes('instagram.com') || hostname.includes('instagr.am')) {
        const parts = rawPath.split('/').filter(Boolean);
        const type = parts[0];
        const id = parts[1];
        const embedSrc =
            type && id ? `https://www.instagram.com/${type}/${id}/embed` : trimmed;

        return {
            mode: 'iframe',
            src: embedSrc,
            platform: 'instagram',
            orientation: type?.toLowerCase() === 'reel' ? 'portrait' : 'landscape',
        };
    }

    if (hostname.includes('tiktok.com')) {
        const parts = rawPath.split('/').filter(Boolean);
        const index = parts.findIndex((p) => p.toLowerCase() === 'video');
        const id = index !== -1 ? parts[index + 1] : null;
        const embed = id ? `https://www.tiktok.com/embed/v2/${id}` : trimmed;

        return {
            mode: 'iframe',
            src: embed,
            platform: 'tiktok',
            orientation: 'portrait',
        };
    }

    if (hostname.includes('facebook.com') || hostname.includes('fb.watch')) {
        return {
            mode: 'iframe',
            src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(trimmed)}&show_text=false`,
            platform: 'facebook',
            orientation: 'landscape',
        };
    }

    if (hostname.includes('dailymotion.com') || hostname.includes('dai.ly')) {
        const id = hostname.includes('dai.ly')
            ? rawPath.split('/').filter(Boolean)[0]
            : rawPath.split('/').filter(Boolean).find((part) => part.startsWith('x'));
        return {
            mode: 'iframe',
            src: id ? `https://www.dailymotion.com/embed/video/${id}` : trimmed,
            platform: 'dailymotion',
            orientation: 'landscape',
        };
    }

    return {
        mode: 'native',
        src: trimmed,
        platform: 'file',
        orientation: 'landscape',
    };
}

export type ExerciseVideoModalData = {
    title: string;
    videoUrl: string;
};

type Props = {
    videoModal: ExerciseVideoModalData | null;
    onClose: () => void;
};

export default function ExerciseVideoModal({ videoModal, onClose }: Props) {
    const { theme } = useTheme();
    const { width, height } = useWindowDimensions();
    const [webLoading, setWebLoading] = useState(true);
    const [webError, setWebError] = useState(false);

    const player = useMemo(
        () => (videoModal ? getVideoPlayerMeta(videoModal.videoUrl) : null),
        [videoModal?.videoUrl]
    );

    useEffect(() => {
        setWebLoading(true);
        setWebError(false);
    }, [videoModal?.videoUrl]);

    const isPortrait = player?.orientation === 'portrait';
    const maxCardWidth = Math.min(width - 32, isPortrait ? 380 : 640);
    const mediaHeight = isPortrait
        ? Math.min(maxCardWidth * (16 / 9), height * 0.62)
        : Math.min(maxCardWidth * (9 / 16), height * 0.55);

    const styles = getStyles(theme, maxCardWidth, mediaHeight);

    return (
        <DismissableModal
            visible={Boolean(videoModal && player)}
            onClose={onClose}
            disableSwipe
            overlayStyle={styles.overlay}
            contentStyle={styles.card}
        >
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.title} numberOfLines={1}>
                    {videoModal?.title || 'Vídeo do exercício'}
                </Text>
                <TouchableOpacity
                    onPress={onClose}
                    style={styles.closeBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Fechar visualização de vídeo"
                >
                    <Feather name="x" size={18} color={theme.colors.foreground} />
                </TouchableOpacity>
            </View>

            {/* Player */}
            {player && (
                <View style={styles.mediaContainer}>
                    {player.mode === 'iframe' ? (
                        <>
                            {webError ? (
                                <View style={styles.errorContainer}>
                                    <Feather name="alert-circle" size={32} color={theme.colors.danger} />
                                    <Text style={styles.errorText}>Não foi possível carregar o vídeo</Text>
                                </View>
                            ) : (
                                <WebView
                                    source={{
                                        uri: player.src,
                                        headers:
                                            player.platform === 'youtube'
                                                ? { Referer: 'https://alphafit.app' }
                                                : undefined,
                                    }}
                                    style={styles.webview}
                                    allowsFullscreenVideo
                                    allowsInlineMediaPlayback
                                    mediaPlaybackRequiresUserAction={false}
                                    javaScriptEnabled
                                    domStorageEnabled
                                    onLoadStart={() => setWebLoading(true)}
                                    onLoadEnd={() => setWebLoading(false)}
                                    onError={() => {
                                        setWebError(true);
                                        setWebLoading(false);
                                    }}
                                />
                            )}
                            {webLoading && !webError && (
                                <View style={styles.loadingOverlay}>
                                    <ActivityIndicator size="large" color={theme.colors.primary} />
                                </View>
                            )}
                        </>
                    ) : (
                        <ExerciseVideoPlayer videoUrl={player.src} />
                    )}
                </View>
            )}

            {/* Footer */}
            <View style={styles.footer}>
                <Text style={styles.footerText}>Toque fora ou no X para fechar</Text>
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any, maxCardWidth: number, mediaHeight: number) =>
    StyleSheet.create({
        overlay: {
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 16,
            backgroundColor: 'rgba(0,0,0,0.75)',
        },
        card: {
            width: maxCardWidth,
            backgroundColor: theme.colors.surface,
            borderRadius: 20,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.colors.border,
        },
        header: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
            gap: 12,
        },
        title: {
            flex: 1,
            fontSize: 15,
            fontWeight: '600',
            color: theme.colors.foreground,
        },
        closeBtn: {
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: theme.colors.surfaceMuted,
            alignItems: 'center',
            justifyContent: 'center',
        },
        mediaContainer: {
            width: '100%',
            height: mediaHeight,
            backgroundColor: '#000',
            justifyContent: 'center',
        },
        webview: {
            flex: 1,
            backgroundColor: '#000',
        },
        loadingOverlay: {
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.55)',
            alignItems: 'center',
            justifyContent: 'center',
        },
        errorContainer: {
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: 16,
        },
        errorText: {
            fontSize: 13,
            color: theme.colors.danger,
            textAlign: 'center',
        },
        footer: {
            paddingVertical: 10,
            paddingHorizontal: 16,
            backgroundColor: theme.colors.surface,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
        },
        footerText: {
            fontSize: 12,
            color: theme.colors.muted,
            textAlign: 'center',
        },
    });
