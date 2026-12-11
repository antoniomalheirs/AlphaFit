# Padrão Único de UI e Responsividade — AlphaFit Mobile

Este documento define as regras obrigatórias para todas as telas, componentes e modais em `mobile/src/`, alinhadas ao sistema visual do AlphaFit.

## 1. Fontes de verdade

| Área | Arquivo canônico |
|---|---|
| Tokens de cor, raio, espaçamento e tipografia | `src/lib/theme.ts` e `src/contexts/ThemeContext.tsx` |
| Breakpoints e layout responsivo | `src/hooks/useResponsive.ts` |
| Cabeçalho de tela e botão de ação | `src/components/ui/ScreenHeader.tsx` (`ScreenHeader`, `HeaderActionButton`) |
| Estados assíncronos de tela | `src/components/ui/ScreenStates.tsx` (`LoadingScreenState`, `InlineErrorBanner`) |
| Estado vazio | `src/components/EmptyState.tsx` |
| Modais / bottom sheets | `src/components/DismissableModal.tsx` |

Não criar estilos locais para cabeçalhos, botões `+`, botões de voltar, spinners de tela cheia ou banners de erro quando houver componente canônico.

## 2. Estrutura padrão de tela

1. **Container raiz:**
   - Telas com Tab Bar: `<SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['top']}>`
   - Telas Stack (sem Tab Bar): `<SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['top', 'bottom']}>`
2. **Cabeçalho (`ScreenHeader`):**
   - Toda tela (exceto `HomeScreen`, que usa saudação personalizada) deve usar `<ScreenHeader eyebrow="..." title="..." />`.
   - Telas Stack secundárias usam `onBack={() => navigation.goBack()}` e `bordered`.
   - O botão de voltar tem alvo fixo de **44 × 44 dp**.
   - Ações primárias no cabeçalho (ex: `+`, `user-plus`) usam `<HeaderActionButton />` (**44 × 44 dp**, `borderRadius: 12`, `primary`).
3. **Área de rolagem (`ScrollView`):**
   - Usar `contentContainerStyle={getScrollContentStyle(hasTabBar)}` de `useResponsive()`.
   - Isso garante automaticamente `paddingHorizontal` responsivo (`12 dp` em `<= 360 dp`, `16 dp` em celular padrão, `24 dp` em tablet `>= 600 dp`), `paddingTop: 16`, `paddingBottom: 100` (com Tab Bar) ou `40` (sem Tab Bar), e largura máxima centralizada (`680 dp` em tablet, `860 dp` em tablet largo).

## 3. Estados obrigatórios

- **Carregamento inicial:** `if (loading) return <LoadingScreenState message="..." />;`
- **Erro inline recuperável:** `<InlineErrorBanner message={...} onRetry={...} />`
- **Estado vazio:** `<EmptyState ... />` com explicação clara e próximo passo permitido ao perfil.

## 4. Modais e formulários

- Modais/bottom sheets devem usar `<DismissableModal>` (que já aplica `modalMaxWidth: 580 dp` em tablets, `modalMaxHeight` proporcional e safe area inferior).
- Telas/modais com inputs de texto devem incluir `KeyboardAvoidingView` + `ScrollView` com `keyboardShouldPersistTaps="handled"`.
- Controles interativos frequentes devem manter alvo mínimo de **44 × 44 dp** e `accessibilityRole` / `accessibilityLabel`.
