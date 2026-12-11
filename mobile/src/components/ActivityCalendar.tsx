import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

type DayActivity = {
    date: string;
    count: number;
};

type Props = {
    data: DayActivity[];
    months?: number;
};

const MONTHS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const DAYS_PT = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

// Get color based on activity count
const getActivityColor = (count: number, maxCount: number, theme: any) => {
    if (count <= 0) return theme.colors.surfaceMuted;
    const intensity = Math.min(count / Math.max(maxCount, 1), 1);
    if (intensity < 0.25) return '#22c55e40'; // green-500/25
    if (intensity < 0.5) return '#22c55e70';  // green-500/45
    if (intensity < 0.75) return '#22c55ea0'; // green-500/65
    return '#22c55e';                          // green-500
};

export default function ActivityCalendar({ data, months = 3 }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    // Build calendar grid for the last N months
    const today = new Date();
    const startDate = new Date(today);
    startDate.setMonth(startDate.getMonth() - months);
    startDate.setDate(1);

    // Create a map of date -> count
    const activityMap: Record<string, number> = {};
    let maxCount = 0;
    data.forEach(item => {
        const dateKey = item.date.split('T')[0];
        activityMap[dateKey] = item.count;
        maxCount = Math.max(maxCount, item.count);
    });

    // Generate weeks
    const weeks: { date: Date; count: number }[][] = [];
    let currentWeek: { date: Date; count: number }[] = [];
    const currentDate = new Date(startDate);

    // Adjust to start from Sunday
    while (currentDate.getDay() !== 0) {
        currentDate.setDate(currentDate.getDate() - 1);
    }

    while (currentDate <= today) {
        const dateKey = currentDate.toISOString().split('T')[0];
        const count = activityMap[dateKey] || 0;

        currentWeek.push({ date: new Date(currentDate), count });

        if (currentWeek.length === 7) {
            weeks.push(currentWeek);
            currentWeek = [];
        }

        currentDate.setDate(currentDate.getDate() + 1);
    }

    if (currentWeek.length > 0) {
        weeks.push(currentWeek);
    }

    // Get month labels with positions
    const monthLabels: { month: string; weekIndex: number }[] = [];
    let lastMonth = -1;
    weeks.forEach((week, weekIndex) => {
        const firstDayOfWeek = week[0].date;
        const month = firstDayOfWeek.getMonth();
        if (month !== lastMonth) {
            monthLabels.push({ month: MONTHS_PT[month], weekIndex });
            lastMonth = month;
        }
    });

    const totalDays = Object.values(activityMap).reduce((a, b) => a + (b > 0 ? 1 : 0), 0);
    const totalSessions = Object.values(activityMap).reduce((a, b) => a + b, 0);

    return (
        <View style={styles.container}>
            {/* Stats Row */}
            <View style={styles.statsRow}>
                <View style={styles.stat}>
                    <Text style={styles.statValue}>{totalDays}</Text>
                    <Text style={styles.statLabel}>Dias Ativos</Text>
                </View>
                <View style={styles.stat}>
                    <Text style={styles.statValue}>{totalSessions}</Text>
                    <Text style={styles.statLabel}>Treinos</Text>
                </View>
            </View>

            {/* Calendar Grid */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.calendarContainer}
            >
                <View>
                    {/* Month Labels */}
                    <View style={styles.monthLabelsRow}>
                        {monthLabels.map((ml, idx) => (
                            <Text
                                key={idx}
                                style={[
                                    styles.monthLabel,
                                    { marginLeft: idx === 0 ? 0 : (ml.weekIndex - (idx > 0 ? monthLabels[idx - 1].weekIndex : 0) - 1) * 14 }
                                ]}
                            >
                                {ml.month}
                            </Text>
                        ))}
                    </View>

                    {/* Day Labels */}
                    <View style={styles.dayLabelsColumn}>
                        {DAYS_PT.map((day, idx) => (
                            <Text key={idx} style={styles.dayLabel}>
                                {idx % 2 === 1 ? day : ''}
                            </Text>
                        ))}
                    </View>

                    {/* Calendar Grid */}
                    <View style={styles.weeksRow}>
                        {weeks.map((week, weekIdx) => (
                            <View key={weekIdx} style={styles.weekColumn}>
                                {week.map((day, dayIdx) => (
                                    <View
                                        key={dayIdx}
                                        style={[
                                            styles.dayCell,
                                            { backgroundColor: getActivityColor(day.count, maxCount, theme) }
                                        ]}
                                    />
                                ))}
                            </View>
                        ))}
                    </View>
                </View>
            </ScrollView>

            {/* Legend */}
            <View style={styles.legend}>
                <Text style={styles.legendText}>Menos</Text>
                <View style={[styles.legendCell, { backgroundColor: theme.colors.surfaceMuted }]} />
                <View style={[styles.legendCell, { backgroundColor: '#22c55e40' }]} />
                <View style={[styles.legendCell, { backgroundColor: '#22c55e70' }]} />
                <View style={[styles.legendCell, { backgroundColor: '#22c55ea0' }]} />
                <View style={[styles.legendCell, { backgroundColor: '#22c55e' }]} />
                <Text style={styles.legendText}>Mais</Text>
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 14,
    },
    statsRow: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 16,
    },
    stat: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 10,
        padding: 10,
        flex: 1,
    },
    statValue: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    statLabel: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    calendarContainer: {
        paddingBottom: 8,
    },
    monthLabelsRow: {
        flexDirection: 'row',
        marginBottom: 4,
        marginLeft: 18,
    },
    monthLabel: {
        fontSize: 10,
        color: theme.colors.muted,
        minWidth: 30,
    },
    dayLabelsColumn: {
        position: 'absolute',
        left: 0,
        top: 18,
    },
    dayLabel: {
        fontSize: 9,
        color: theme.colors.muted,
        height: 12,
        lineHeight: 12,
    },
    weeksRow: {
        flexDirection: 'row',
        gap: 2,
        marginLeft: 18,
    },
    weekColumn: {
        gap: 2,
    },
    dayCell: {
        width: 10,
        height: 10,
        borderRadius: 2,
    },
    legend: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 4,
        marginTop: 12,
    },
    legendText: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    legendCell: {
        width: 10,
        height: 10,
        borderRadius: 2,
    },
});
