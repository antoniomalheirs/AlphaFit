import React, { useState, useEffect, useMemo } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Text, View, TextInput, TouchableOpacity, Alert, ActivityIndicator, StyleSheet, Linking, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Feather, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';

import api from './src/lib/api';
import { clearAllUserCacheData, readScopedCache } from './src/lib/cache';
import { getAppUrl } from './src/lib/runtimeConfig';
import { consumeLastNotificationResponse, registerForPushNotificationsAsync, setupNotificationListeners, unregisterPushNotifications } from './src/lib/notifications';
import { getPushOptIn } from './src/lib/pushPreferences';
import {
  cleanLegacySessionData,
  clearLocalSession,
  getCachedUserProfile,
  getSessionUserId,
  getStoredAuthToken,
  saveAuthenticatedSession,
  setCachedUserProfile,
  setSessionExpiredHandler,
  setSessionUserId,
} from './src/lib/sessionStore';
import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';
import { useHapticFeedback } from './src/hooks';
import { useResponsive } from './src/hooks/useResponsive';

// Screens
import HomeScreen from './src/screens/HomeScreen';
import ClientsScreen from './src/screens/ClientsScreen';
import TasksScreen from './src/screens/TasksScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import ChatScreen from './src/screens/ChatScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import ExercisesScreen from './src/screens/ExercisesScreen';
import AssessmentsScreen from './src/screens/AssessmentsScreen';
import HeatmapScreen from './src/screens/HeatmapScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import AchievementsScreen from './src/screens/AchievementsScreen';
import SubscriptionScreen from './src/screens/SubscriptionScreen';
import MoreScreen from './src/screens/MoreScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const MoreStack = createNativeStackNavigator();
const AuthStack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef<any>();
let queuedNotificationData: Record<string, unknown> | null = null;
const handledNotificationIds = new Set<string>();

function openNotificationDestination(data: Record<string, unknown>) {
  if (!navigationRef.isReady()) {
    queuedNotificationData = data;
    return;
  }
  const rawUrl = typeof data.url === 'string' ? data.url : '/';
  const path = rawUrl.split(/[?#]/)[0].toLowerCase();

  if (path.startsWith('/feedback/')) {
    const threadId = Number(path.split('/')[2]);
    if (Number.isSafeInteger(threadId) && threadId > 0) {
      navigationRef.navigate('Main', { screen: 'More', params: { screen: 'ChatDetails', params: { threadId } } });
      return;
    }
    navigationRef.navigate('Main', { screen: 'Chat' });
    return;
  }
  if (path.startsWith('/client-tasks')) {
    navigationRef.navigate('Main', { screen: 'Tasks' });
    return;
  }
  if (path.startsWith('/clients')) {
    navigationRef.navigate('Main', { screen: 'Clients' });
    return;
  }
  if (path.startsWith('/calendar')) return navigationRef.navigate('Main', { screen: 'More', params: { screen: 'Calendar' } });
  if (path.startsWith('/heatmap')) return navigationRef.navigate('Main', { screen: 'More', params: { screen: 'Heatmap' } });
  if (path.startsWith('/subscription')) return navigationRef.navigate('Main', { screen: 'More', params: { screen: 'Subscription' } });
  if (path.startsWith('/leaderboard')) return navigationRef.navigate('Main', { screen: 'More', params: { screen: 'Leaderboard' } });
  if (path.startsWith('/conquistas') || path.startsWith('/achievements')) {
    return navigationRef.navigate('Main', { screen: 'More', params: { screen: 'Achievements' } });
  }
  if (path.startsWith('/profile')) {
    return navigationRef.navigate('Main', { screen: 'More', params: { screen: 'Profile' } });
  }
  if (path.startsWith('/exercises')) {
    return navigationRef.navigate('Main', { screen: 'More', params: { screen: 'Exercises' } });
  }
  navigationRef.navigate('Main', { screen: 'Home' });
}

function handleNotificationResponse(response: import('expo-notifications').NotificationResponse) {
  const identifier = response.notification.request.identifier;
  if (identifier && handledNotificationIds.has(identifier)) return;
  if (identifier) handledNotificationIds.add(identifier);
  openNotificationDestination(response.notification.request.content.data as Record<string, unknown>);
}

import OfflineIndicator from './src/components/OfflineIndicator';
import InitialSync from './src/components/InitialSync';

function AppContent() {
  const { theme, isDark } = useTheme();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showSync, setShowSync] = useState(false);

  // Custom theme for React Navigation (Dynamic)
  const navigationTheme = useMemo(() => ({
    ...DefaultTheme,
    dark: isDark,
    colors: {
      ...DefaultTheme.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.foreground,
      border: theme.colors.border,
      notification: theme.colors.danger,
    },
  }), [theme, isDark]);

  // Check for existing token on app start
  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => setSessionExpiredHandler(() => {
    setUser(null);
    setShowSync(false);
  }), []);

  // Register for Push Notifications and setup listeners when user is authenticated
  useEffect(() => {
    if (!user) return;

    // Restore an existing consent without showing the system permission prompt automatically.
    void getPushOptIn(String(user.id)).then(optedIn => {
      if (optedIn !== false) return registerForPushNotificationsAsync(false);
      return undefined;
    });

    // Setup notification listeners
    const cleanup = setupNotificationListeners(undefined, handleNotificationResponse);
    void consumeLastNotificationResponse().then(response => {
      if (response) handleNotificationResponse(response);
    }).catch(() => undefined);

    return cleanup;
  }, [user?.id]);

  const checkAuth = async () => {
    try {
      const token = await getStoredAuthToken();
      await cleanLegacySessionData();

      if (!token) {
        setLoading(false);
        return;
      }

      const ownerId = await getSessionUserId();
      let cachedUserData = null;
      if (ownerId) {
        cachedUserData = await getCachedUserProfile(ownerId).catch(() => null);
      }
      if (cachedUserData) setUser(cachedUserData);

      // Then, fetch fresh data from API to get latest image, etc.
      try {
        const response = await api.get('/me');
        const freshUserData = response.data?.data || response.data;

        if (freshUserData && freshUserData.id) {
          const freshOwnerId = String(freshUserData.id);
          if (ownerId && ownerId !== freshOwnerId) {
            await clearAllUserCacheData().catch(() => undefined);
          }
          await setSessionUserId(freshOwnerId).catch(() => undefined);
          await setCachedUserProfile(freshOwnerId, freshUserData).catch(() => undefined);

          // Update state with fresh data
          setUser(freshUserData);

          // Check if we need to sync
          const lastSync = await readScopedCache<string>(freshOwnerId, 'last-sync-timestamp');
          const isExpired = !lastSync || Date.now() - Number(lastSync) > 5 * 60 * 1000;
          if (isExpired) {
            setShowSync(true);
          }
        }
      } catch (apiError: any) {
        // If API fails but we have cached data, keep using it (offline support)
        // If API returns 401, clear auth
        if (apiError?.response?.status === 401) {
          await clearLocalSession();
          setUser(null);
        }
      }
    } catch (error) {
      // Silencioso
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await unregisterPushNotifications();
      await api.post('/mobile/logout', {}, { timeout: 5000 });
    } catch {
      // Local logout remains available when the device is offline.
    } finally {
      await clearLocalSession();
      setUser(null);
      setShowSync(false);
    }
  };

  const handleLogin = async (userData: any) => {
    setUser(userData);
    setShowSync(true);
  };

  const handleProfileUpdated = (updates: Record<string, unknown>) => {
    setUser((current: any) => current ? { ...current, ...updates } : current);
  };

  // Dynamic Styles for Loading/Offline
  const styles = getStyles(theme);

  if (loading) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      </SafeAreaProvider>
    );
  }

  if (!user) {
    return (
      <SafeAreaProvider>
        <OfflineIndicator />
        <NavigationContainer theme={navigationTheme}>
          <AuthStack.Navigator screenOptions={{ headerShown: false }}>
            <AuthStack.Screen name="Login">
              {(props) => <LoginScreen {...props} onLogin={handleLogin} />}
            </AuthStack.Screen>
            <AuthStack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
              options={{ presentation: 'card' }}
            />
          </AuthStack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    );
  }

  const isProvider = user.role === 'PROVIDER' || user.role === 'ADMIN';

  return (
    <SafeAreaProvider>
      <InitialSync
        visible={showSync}
        user={user}
        onComplete={() => setShowSync(false)}
      />
      <OfflineIndicator />
      <NavigationContainer
        ref={navigationRef}
        theme={navigationTheme}
        onReady={() => {
          if (queuedNotificationData) {
            const data = queuedNotificationData;
            queuedNotificationData = null;
            openNotificationDestination(data);
          }
        }}
      >
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Main">
            {() => isProvider ? (
              <ProviderTabs user={user} onLogout={handleLogout} onProfileUpdated={handleProfileUpdated} />
            ) : (
              <ClientTabs user={user} onLogout={handleLogout} onProfileUpdated={handleProfileUpdated} />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
      <StatusBar style={isDark ? "light" : "dark"} />
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

// PROVIDER Navigation
function ProviderTabs({ user, onLogout, onProfileUpdated }: { user: any; onLogout: () => void; onProfileUpdated: (updates: Record<string, unknown>) => void }) {
  const { theme } = useTheme();
  const haptic = useHapticFeedback();
  const insets = useSafeAreaInsets();
  const { isSmallPhone, isTablet, isShortScreen } = useResponsive();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          borderTopWidth: 1,
          paddingTop: isShortScreen ? 2 : 4,
          paddingBottom: Math.max(insets.bottom, 4),
          height: (isShortScreen ? 48 : 58) + insets.bottom,
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarLabelStyle: {
          fontSize: isSmallPhone ? 7.5 : isTablet ? 11 : 8.5,
          fontWeight: '600',
          marginTop: 1,
        },
      }}
      screenListeners={{
        tabPress: () => haptic.selection(),
      }}
    >
      <Tab.Screen
        name="Home"
        options={{
          tabBarLabel: 'Início',
          tabBarIcon: ({ color, size }) => (
            <Feather name="home" size={size - 4} color={color} />
          ),
        }}
      >
        {() => <HomeScreen user={user} onLogout={onLogout} />}
      </Tab.Screen>

      <Tab.Screen
        name="Clients"
        component={ClientsScreen}
        options={{
          tabBarLabel: 'Alunos',
          tabBarIcon: ({ color, size }) => (
            <Feather name="users" size={size - 4} color={color} />
          ),
        }}
      />

      <Tab.Screen
        name="Tasks"
        options={{
          tabBarLabel: 'Treinos',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="dumbbell" size={size - 4} color={color} />
          ),
        }}
      >
        {() => <TasksScreen user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="Chat"
        options={{
          tabBarLabel: 'Chat',
          tabBarIcon: ({ color, size }) => (
            <Feather name="message-square" size={size - 4} color={color} />
          ),
        }}
      >
        {(props) => <ChatScreen {...props} user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="Exercises"
        component={ExercisesScreen}
        options={{
          tabBarLabel: 'Biblioteca',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="bookshelf" size={size - 4} color={color} />
          ),
        }}
      />

      <Tab.Screen
        name="More"
        options={{
          tabBarLabel: 'Mais',
          tabBarIcon: ({ color, size }) => (
            <Feather name="grid" size={size - 4} color={color} />
          ),
        }}
      >
        {() => <MoreStackNavigator user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="Profile"
        options={{
          tabBarLabel: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Feather name="user" size={size - 4} color={color} />
          ),
        }}
      >
        {() => <ProfileScreen user={user} onLogout={onLogout} onUserUpdated={onProfileUpdated} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

// Nested Stack inside "More" tab so all drill-down screens keep the bottom navbar
function MoreStackNavigator({ user }: { user: any }) {
  const isProvider = user?.role === 'PROVIDER' || user?.role === 'ADMIN';
  return (
    <MoreStack.Navigator screenOptions={{ headerShown: false }}>
      <MoreStack.Screen name="MoreMenu">
        {() => <MoreScreen user={user} />}
      </MoreStack.Screen>
      <MoreStack.Screen name="Calendar">
        {(props) => <CalendarScreen {...props} user={user} />}
      </MoreStack.Screen>
      <MoreStack.Screen name="Assessments">
        {(props) => <AssessmentsScreen {...props} user={user} />}
      </MoreStack.Screen>
      <MoreStack.Screen name="Heatmap">
        {(props) => <HeatmapScreen {...props} user={user} />}
      </MoreStack.Screen>
      <MoreStack.Screen name="Leaderboard" component={LeaderboardScreen} />
      <MoreStack.Screen name="Achievements" component={AchievementsScreen} />
      {isProvider && (
        <MoreStack.Screen name="Subscription">
          {(props) => <SubscriptionScreen {...props} user={user} />}
        </MoreStack.Screen>
      )}
      <MoreStack.Screen name="ChatDetails">
        {(props) => <ChatScreen {...props} user={user} />}
      </MoreStack.Screen>
    </MoreStack.Navigator>
  );
}

// CLIENT Navigation
function ClientTabs({ user, onLogout, onProfileUpdated }: { user: any; onLogout: () => void; onProfileUpdated: (updates: Record<string, unknown>) => void }) {
  const { theme } = useTheme();
  const haptic = useHapticFeedback();
  const insets = useSafeAreaInsets();
  const { isSmallPhone, isTablet, isShortScreen } = useResponsive();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          borderTopWidth: 1,
          paddingTop: isShortScreen ? 2 : 4,
          paddingBottom: Math.max(insets.bottom, 4),
          height: (isShortScreen ? 50 : 60) + insets.bottom,
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarLabelStyle: {
          fontSize: isSmallPhone ? 8.5 : isTablet ? 11.5 : 9.5,
          fontWeight: '600',
          marginTop: 1,
        },
      }}
      screenListeners={{
        tabPress: () => haptic.selection(),
      }}
    >
      <Tab.Screen
        name="Home"
        options={{
          tabBarLabel: 'Início',
          tabBarIcon: ({ color, size }) => (
            <Feather name="home" size={size - 4} color={color} />
          ),
        }}
      >
        {() => <HomeScreen user={user} onLogout={onLogout} />}
      </Tab.Screen>

      <Tab.Screen
        name="Tasks"
        options={{
          tabBarLabel: 'Treinos',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="dumbbell" size={size - 4} color={color} />
          ),
        }}
      >
        {() => <TasksScreen user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="Chat"
        options={{
          tabBarLabel: 'Chat',
          tabBarIcon: ({ color, size }) => (
            <Feather name="message-square" size={size - 4} color={color} />
          ),
        }}
      >
        {(props) => <ChatScreen {...props} user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="More"
        options={{
          tabBarLabel: 'Mais',
          tabBarIcon: ({ color, size }) => (
            <Feather name="grid" size={size - 4} color={color} />
          ),
        }}
      >
        {() => <MoreStackNavigator user={user} />}
      </Tab.Screen>

      <Tab.Screen
        name="Profile"
        options={{
          tabBarLabel: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Feather name="user" size={size - 4} color={color} />
          ),
        }}
      >
        {() => <ProfileScreen user={user} onLogout={onLogout} onUserUpdated={onProfileUpdated} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

// LOGIN SCREEN
function LoginScreen({ onLogin, navigation }: { onLogin: (user: any) => void, navigation: any }) {
  const { theme, isDark } = useTheme();
  const { formMaxWidth, isSmallPhone, isShortScreen } = useResponsive();
  const styles = getStyles(theme); // Dynamic styles
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tfaCode, setTfaCode] = useState('');
  const [show2FA, setShow2FA] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!show2FA && (!email || !password)) {
      Alert.alert('Erro', 'Por favor preencha todos os campos');
      return;
    }
    if (show2FA && tfaCode.length < 6) {
      Alert.alert('Erro', 'Digite o código de 6 dígitos');
      return;
    }

    setLoading(true);
    try {
      const payload: any = { email, password };
      if (show2FA) {
        payload.tfaCode = tfaCode;
      }

      const response = await api.post('/mobile/login', payload);
      const { token, user } = response.data.data;

      await saveAuthenticatedSession(token, user);
      onLogin(user);
    } catch (error: any) {
      const errData = error.response?.data;

      // Handle 2FA Required
      if (errData?.error?.code === '2fa_required') {
        setShow2FA(true);
        setLoading(false);
        return;
      }

      const msg = error.message === 'SECURE_SESSION_STORAGE_UNAVAILABLE'
        ? 'O armazenamento seguro do dispositivo não está disponível. Não foi possível manter a sessão.'
        : (errData?.message || 'Falha no login');
      Alert.alert('Erro', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.content, { width: '100%', maxWidth: formMaxWidth, alignSelf: 'center' }]}>
            <View style={[styles.header, isShortScreen && { marginBottom: theme.spacing.m }]}>
              <Text style={[styles.logo, isSmallPhone && { fontSize: 34 }, isShortScreen && { fontSize: 32 }]}>AlphaFit</Text>
              <Text style={styles.tagline}>Performance. Foco. Resultado.</Text>
            </View>

        <View style={styles.card}>
          {!show2FA ? (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>E-mail</Text>
                <TextInput
                  style={styles.input}
                  placeholder="seu@email.com"
                  placeholderTextColor={theme.colors.muted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Senha</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Sua senha"
                  placeholderTextColor={theme.colors.muted}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')} style={{ alignSelf: 'flex-end', marginTop: 8 }}>
                  <Text style={{ color: theme.colors.primary, fontSize: 12 }}>Esqueceu sua senha?</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Código 2FA</Text>
              <TextInput
                style={[styles.input, { textAlign: 'center', letterSpacing: 8, fontSize: 24, fontWeight: 'bold' }]}
                placeholder="000000"
                placeholderTextColor={theme.colors.muted}
                keyboardType="number-pad"
                maxLength={6}
                value={tfaCode}
                onChangeText={setTfaCode}
                autoFocus
              />
              <Text style={{ textAlign: 'center', color: theme.colors.muted, marginTop: 8, fontSize: 12 }}>
                Digite o código do seu autenticador
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.buttonPrimary, loading && styles.disabledButton]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={theme.colors.primaryForeground} />
            ) : (
              <Text style={styles.buttonPrimaryText}>{show2FA ? 'Verificar' : 'Entrar'}</Text>
            )}
          </TouchableOpacity>

          {show2FA && (
            <TouchableOpacity style={{ marginTop: 16, alignItems: 'center' }} onPress={() => { setShow2FA(false); setTfaCode(''); }}>
              <Text style={{ color: theme.colors.muted }}>Voltar para login</Text>
            </TouchableOpacity>
          )}

          {!show2FA && (
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 24, gap: 4 }}>
              <Text style={{ color: theme.colors.muted }}>Não tem uma conta?</Text>
              <TouchableOpacity
                onPress={() => {
                  const registerUrl = getAppUrl('/register');
                  if (!registerUrl) {
                    Alert.alert('Cadastro indisponível', 'Configure EXPO_PUBLIC_APP_URL para este ambiente.');
                    return;
                  }
                  Linking.openURL(registerUrl).catch(() => {
                    Alert.alert('Não foi possível abrir o cadastro', 'Tente novamente quando houver conexão.');
                  });
                }}
              >
                <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Cadastre-se</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <StatusBar style={isDark ? "light" : "dark"} />
    </SafeAreaView>
  );
}

// Helper to generate styles based on theme
const getStyles = (theme: any) => StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
  },
  content: {
    padding: theme.spacing.l,
    justifyContent: 'center',
  },
  header: {
    marginBottom: theme.spacing.xl,
    alignItems: 'center',
  },
  logo: {
    fontSize: 42,
    fontWeight: '800',
    color: theme.colors.primary,
    letterSpacing: -1.5,
  },
  tagline: {
    color: theme.colors.muted,
    fontSize: 14,
    marginTop: 4,
    fontWeight: '500',
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.l,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  inputGroup: {
    marginBottom: theme.spacing.m,
  },
  label: {
    ...theme.typography.label,
    marginBottom: 6,
    marginLeft: 4,
    color: theme.colors.muted, // Ensure dynamic color
  },
  input: {
    backgroundColor: theme.colors.surfaceMuted,
    borderColor: theme.colors.border,
    borderWidth: 1,
    color: theme.colors.foreground,
    padding: 16,
    borderRadius: theme.borderRadius.lg,
    fontSize: 16,
  },
  buttonPrimary: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 16,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    marginTop: theme.spacing.s,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonPrimaryText: {
    color: theme.colors.primaryForeground,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  disabledButton: {
    opacity: 0.7,
  },
});
