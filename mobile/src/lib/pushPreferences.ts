import AsyncStorage from '@react-native-async-storage/async-storage';

function getPreferenceKey(userId: string): string {
    return `alphafit:push-opt-in:${userId}`;
}

export async function getPushOptIn(userId: string): Promise<boolean | null> {
    if (!userId) return null;
    try {
        const value = await AsyncStorage.getItem(getPreferenceKey(userId));
        if (value === '1') return true;
        if (value === '0') return false;
        return null;
    } catch {
        return null;
    }
}

export async function setPushOptIn(userId: string, enabled: boolean): Promise<void> {
    if (!userId) return;
    await AsyncStorage.setItem(getPreferenceKey(userId), enabled ? '1' : '0');
}
