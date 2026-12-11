// mobile/src/hooks/useHapticFeedback.ts
import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

export type HapticFeedbackType =
    | 'light'
    | 'medium'
    | 'heavy'
    | 'success'
    | 'warning'
    | 'error'
    | 'selection'
    | 'vibrate'; // New type for raw vibration

/**
 * Hook for haptic feedback
 * Provides tactile feedback on user interactions
 */
export function useHapticFeedback() {
    const trigger = async (type: HapticFeedbackType = 'light') => {
        if (Platform.OS === 'web') return;

        try {
            switch (type) {
                case 'light':
                    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    break;
                case 'medium':
                    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    break;
                case 'heavy':
                    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                    break;
                case 'success':
                    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    break;
                case 'warning':
                    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                    break;
                case 'error':
                    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                    break;
                case 'selection':
                    await Haptics.selectionAsync();
                    break;
                case 'vibrate':
                    Vibration.vibrate(100);
                    break;
            }
        } catch (e) {
            // Fallback to RN Vibration if Haptics fails
            Vibration.vibrate(50);
        }
    };

    return {
        trigger,
        light: () => trigger('light'),
        medium: () => trigger('medium'),
        heavy: () => trigger('heavy'),
        success: () => trigger('success'),
        warning: () => trigger('warning'),
        error: () => trigger('error'),
        selection: () => trigger('selection'),
        vibrate: () => trigger('vibrate'),
    };
}

export default useHapticFeedback;
