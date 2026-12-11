import React, { useRef, useEffect } from 'react';
import {
    View,
    Modal,
    StyleSheet,
    TouchableWithoutFeedback,
    KeyboardAvoidingView,
    Platform,
    ViewStyle,
    StyleProp,
} from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsive } from '../hooks/useResponsive';

type Props = {
    visible: boolean;
    onClose: () => void;
    children: React.ReactNode;
    overlayStyle?: StyleProp<ViewStyle>;
    contentStyle?: StyleProp<ViewStyle>;
    // If true, swipe gestures are disabled
    disableSwipe?: boolean;
};

const SWIPE_THRESHOLD = 100;

export default function DismissableModal({
    visible,
    onClose,
    children,
    overlayStyle,
    contentStyle,
    disableSwipe = false,
}: Props) {
    const translateY = useSharedValue(0);
    const insets = useSafeAreaInsets();
    const { isTablet, isShortScreen, modalMaxWidth, modalMaxHeight } = useResponsive();

    // Reset position when visible changes
    useEffect(() => {
        if (visible) {
            translateY.value = 0;
        }
    }, [visible]);

    const panGesture = Gesture.Pan()
        .enabled(!disableSwipe)
        .onUpdate((event) => {
            // Only allow downward movement
            if (event.translationY > 0) {
                translateY.value = event.translationY;
            }
        })
        .onEnd((event) => {
            if (event.translationY > SWIPE_THRESHOLD || event.velocityY > 500) {
                // Dismiss
                runOnJS(onClose)();
            } else {
                // Snap back
                translateY.value = withSpring(0, {
                    damping: 20,
                    stiffness: 300,
                });
            }
        });

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: translateY.value }],
    }));

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.keyboardView}
            >
                <GestureHandlerRootView style={{ flex: 1 }}>
                    <View style={[styles.overlay, overlayStyle, { paddingBottom: Math.max(insets.bottom, 8) }]}>
                        {/* Backdrop for handling taps outside */}
                        <TouchableWithoutFeedback onPress={onClose}>
                            <View style={StyleSheet.absoluteFill} />
                        </TouchableWithoutFeedback>

                        {/* Content */}
                        <Animated.View
                            style={[
                                styles.contentContainer,
                                {
                                    minHeight: isShortScreen ? 160 : 220,
                                    maxHeight: modalMaxHeight,
                                    ...(modalMaxWidth
                                        ? {
                                            maxWidth: modalMaxWidth,
                                            alignSelf: 'center' as const,
                                        }
                                        : {}),
                                },
                                contentStyle,
                                animatedStyle,
                            ]}
                        >
                            {/* Grip/Handle - now with gesture detector */}
                            {!disableSwipe && (
                                <GestureDetector gesture={panGesture}>
                                    <Animated.View style={[styles.handleTouchArea, isShortScreen && { height: 34 }]}>
                                        <View style={styles.handle} />
                                    </Animated.View>
                                </GestureDetector>
                            )}
                            {children}
                        </Animated.View>
                    </View>
                </GestureHandlerRootView>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    keyboardView: {
        flex: 1,
    },
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
        padding: 0,
    },
    contentContainer: {
        width: '100%',
        minHeight: 220,
        maxHeight: '90%',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        overflow: 'hidden',
    },
    handleTouchArea: {
        width: '100%',
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        height: 50,
    },
    handle: {
        width: 36,
        height: 5,
        borderRadius: 3,
        backgroundColor: '#cbd5e1',
    },
});
