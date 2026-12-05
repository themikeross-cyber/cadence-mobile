import { StyleSheet, Text, View } from 'react-native';

import { quoteForDate } from '../data/quotes';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

export function QuoteOfTheDay({ compact = false }: { compact?: boolean }) {
  const { colors } = useTheme();
  const quote = quoteForDate();

  return (
    <View
      style={
        compact
          ? styles.compact
          : [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]
      }>
      {compact ? null : (
        <Text style={[styles.label, { color: colors.muted }]}>Quote of the day</Text>
      )}
      <View style={compact ? undefined : styles.body}>
        <View>
          <Text
            style={[styles.quote, { color: compact ? colors.muted : colors.text }]}
            numberOfLines={compact ? 2 : 3}>
            “{quote.quote}”
          </Text>
          <Text
            style={[styles.author, { color: compact ? colors.muted : colors.accent }]}
            numberOfLines={1}>
            {quote.author}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    marginHorizontal: space.lg,
    marginTop: space.sm,
    marginBottom: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    gap: space.sm,
  },
  label: {
    fontSize: type.caption,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  body: {
    minHeight: 44,
    justifyContent: 'center',
  },
  quote: {
    fontSize: type.caption,
    lineHeight: 18,
  },
  author: {
    marginTop: space.xs,
    fontSize: type.caption,
    fontWeight: '700',
  },
  compact: {
    marginTop: space.lg,
    paddingBottom: space.sm,
  },
});
