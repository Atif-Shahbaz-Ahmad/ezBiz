
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  StatusBar,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const COLORS = {
  navy: '#142D4E',
  green: '#20A464',
  lightGreen: '#E8F6EF',
  background: '#F5F7FA',
  white: '#FFFFFF',
  text: '#263445',
  muted: '#8290A0',
  border: '#E8EDF2',
  orange: '#F59E0B',
  red: '#E05252',
};

const inventoryAlerts = [
  {
    name: 'Cooking Oil 1L',
    category: 'Grocery',
    stock: '3 units left',
    color: COLORS.red,
  },
  {
    name: 'White Cement',
    category: 'Hardware',
    stock: '5 units left',
    color: COLORS.orange,
  },
  {
    name: 'Cotton Shirts',
    category: 'Garments',
    stock: '4 units left',
    color: COLORS.orange,
  },
];

function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: string;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? <Text style={styles.sectionAction}>{action}</Text> : null}
    </View>
  );
}

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.navy} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>↗ ezBiz</Text>
            <Text style={styles.greeting}>Welcome back!</Text>
            <Text style={styles.subtitle}>
              Here's your business overview.
            </Text>
          </View>

          <Pressable style={styles.profileButton}>
            <Text style={styles.profileInitial}>A</Text>
          </Pressable>
        </View>

        {/* Business summary */}
        <View style={styles.businessCard}>
          <View>
            <Text style={styles.cardLabel}>TODAY'S SALES</Text>
            <Text style={styles.salesAmount}>Rs. 0</Text>
            <Text style={styles.salesCaption}>
              Your daily sales overview
            </Text>
          </View>

          <View style={styles.salesIcon}>
            <Text style={styles.salesIconText}>↗</Text>
          </View>

          <View style={styles.businessFooter}>
            <Text style={styles.businessFooterText}>
              Business performance
            </Text>
            <Text style={styles.businessFooterValue}>Getting started</Text>
          </View>
        </View>

        {/* Statistics */}
        <SectionHeader title="Business overview" />

        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>📦</Text>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Total products</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statIcon}>🛒</Text>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Orders today</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statIcon}>⚠️</Text>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Low stock items</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statIcon}>👥</Text>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Customers</Text>
          </View>
        </View>

        {/* Quick actions */}
        <SectionHeader title="Quick actions" />

        <View style={styles.actionsGrid}>
          <Pressable style={styles.actionCard}>
            <View style={[styles.actionIcon, { backgroundColor: '#E8F6EF' }]}>
              <Text style={styles.actionEmoji}>＋</Text>
            </View>
            <Text style={styles.actionTitle}>Add product</Text>
          </Pressable>

          <Pressable style={styles.actionCard}>
            <View style={[styles.actionIcon, { backgroundColor: '#EAF1FF' }]}>
              <Text style={styles.actionEmoji}>🧾</Text>
            </View>
            <Text style={styles.actionTitle}>Create sale</Text>
          </Pressable>

          <Pressable style={styles.actionCard}>
            <View style={[styles.actionIcon, { backgroundColor: '#FFF4E5' }]}>
              <Text style={styles.actionEmoji}>🎤</Text>
            </View>
            <Text style={styles.actionTitle}>Voice assistant</Text>
          </Pressable>

          <Pressable style={styles.actionCard}>
            <View style={[styles.actionIcon, { backgroundColor: '#F1EAFF' }]}>
              <Text style={styles.actionEmoji}>📊</Text>
            </View>
            <Text style={styles.actionTitle}>View reports</Text>
          </Pressable>
        </View>

        {/* Low stock */}
        <SectionHeader title="Inventory alerts" action="View all →" />

        <View style={styles.alertCard}>
          <View style={styles.alertHeading}>
            <Text style={styles.alertHeadingTitle}>Low stock products</Text>
            <View style={styles.alertBadge}>
              <Text style={styles.alertBadgeText}>DEMO</Text>
            </View>
          </View>

          {inventoryAlerts.map((item, index) => (
            <View
              key={item.name}
              style={[
                styles.productRow,
                index === inventoryAlerts.length - 1 && {
                  borderBottomWidth: 0,
                },
              ]}
            >
              <View style={styles.productInfo}>
                <Text style={styles.productName}>{item.name}</Text>
                <Text style={styles.productCategory}>{item.category}</Text>
              </View>

              <Text style={[styles.stockText, { color: item.color }]}>
                {item.stock}
              </Text>
            </View>
          ))}

          <Text style={styles.demoNote}>
            Sample inventory data. Connect your inventory to show live alerts.
          </Text>
        </View>

        {/* AI assistant */}
        <View style={styles.aiCard}>
          <View style={styles.aiIcon}>
            <Text style={{ fontSize: 24 }}>✨</Text>
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.aiTitle}>Your AI business assistant</Text>
            <Text style={styles.aiDescription}>
              Get inventory insights and smarter business suggestions.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>
          ezBiz · Simplifying your business
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 35,
  },
  header: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: {
    color: COLORS.green,
    fontSize: 27,
    fontWeight: '900',
    marginBottom: 18,
  },
  greeting: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: '800',
  },
  subtitle: {
    color: '#C2D0DF',
    fontSize: 13,
    marginTop: 5,
  },
  profileButton: {
    width: 45,
    height: 45,
    borderRadius: 24,
    backgroundColor: COLORS.green,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInitial: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: 'bold',
  },
  businessCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 18,
    marginTop: -10,
    borderRadius: 18,
    padding: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  cardLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  salesAmount: {
    color: COLORS.navy,
    fontSize: 31,
    fontWeight: '900',
    marginTop: 7,
  },
  salesCaption: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 3,
  },
  salesIcon: {
    position: 'absolute',
    right: 20,
    top: 24,
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: COLORS.lightGreen,
    justifyContent: 'center',
    alignItems: 'center',
  },
  salesIconText: {
    color: COLORS.green,
    fontSize: 27,
    fontWeight: 'bold',
  },
  businessFooter: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 18,
    paddingTop: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  businessFooterText: {
    color: COLORS.muted,
    fontSize: 12,
  },
  businessFooterValue: {
    color: COLORS.green,
    fontSize: 12,
    fontWeight: 'bold',
  },
  sectionHeader: {
    marginHorizontal: 20,
    marginTop: 25,
    marginBottom: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: '800',
  },
  sectionAction: {
    color: COLORS.green,
    fontSize: 12,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 13,
  },
  statCard: {
    width: '46%',
    backgroundColor: COLORS.white,
    margin: '2%',
    padding: 16,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statIcon: {
    fontSize: 21,
  },
  statValue: {
    color: COLORS.navy,
    fontSize: 23,
    fontWeight: '900',
    marginTop: 12,
  },
  statLabel: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 13,
  },
  actionCard: {
    width: '46%',
    backgroundColor: COLORS.white,
    margin: '2%',
    padding: 15,
    borderRadius: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionIcon: {
    width: 49,
    height: 49,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionEmoji: {
    fontSize: 25,
    color: COLORS.green,
    fontWeight: 'bold',
  },
  actionTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 10,
  },
  alertCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 18,
    padding: 17,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  alertHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  alertHeadingTitle: {
    color: COLORS.navy,
    fontWeight: '800',
    fontSize: 14,
  },
  alertBadge: {
    backgroundColor: '#FFF4E5',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  alertBadgeText: {
    color: COLORS.orange,
    fontSize: 9,
    fontWeight: '900',
  },
  productRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 13,
  },
  productCategory: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 4,
  },
  stockText: {
    fontSize: 11,
    fontWeight: '800',
  },
  demoNote: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 8,
  },
  aiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy,
    marginHorizontal: 18,
    marginTop: 22,
    padding: 17,
    borderRadius: 16,
    gap: 13,
  },
  aiIcon: {
    width: 45,
    height: 45,
    borderRadius: 13,
    backgroundColor: '#294566',
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiTitle: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },
  aiDescription: {
    color: '#C2D0DF',
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },
  footer: {
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 25,
  },
});
