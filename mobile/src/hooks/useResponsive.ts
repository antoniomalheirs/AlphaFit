import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export function useResponsive() {
    const { width, height } = useWindowDimensions();

    return useMemo(() => {
        const isSmallPhone = width <= 360;
        const isCompact = width < 600;
        const isTablet = width >= 600;
        const isLargeTablet = width >= 900;
        const isLandscape = width > height;
        const isShortScreen = height < 640;

        const horizontalPadding = isSmallPhone ? 12 : isTablet ? 24 : 16;
        const contentMaxWidth = isLargeTablet ? 860 : isTablet ? 680 : undefined;
        const formMaxWidth = isTablet ? 480 : undefined;
        const modalMaxWidth = isTablet ? 580 : undefined;
        const modalMaxHeight = Math.round(height * (isShortScreen ? 0.92 : 0.88));

        const statsColumns = width >= 760 ? 4 : 2;
        const gridColumns = isLargeTablet ? 3 : isTablet ? 2 : 1;

        const pageContainerStyle = contentMaxWidth
            ? { width: '100%' as const, maxWidth: contentMaxWidth, alignSelf: 'center' as const }
            : { width: '100%' as const };

        const getScrollContentStyle = (hasTabBar = true) => ({
            ...pageContainerStyle,
            paddingHorizontal: horizontalPadding,
            paddingTop: 16,
            paddingBottom: hasTabBar ? 100 : 40,
        });

        return {
            width,
            height,
            isSmallPhone,
            isCompact,
            isTablet,
            isLargeTablet,
            isLandscape,
            isShortScreen,
            horizontalPadding,
            contentMaxWidth,
            formMaxWidth,
            modalMaxWidth,
            modalMaxHeight,
            statsColumns,
            gridColumns,
            pageContainerStyle,
            getScrollContentStyle,
        };
    }, [width, height]);
}
