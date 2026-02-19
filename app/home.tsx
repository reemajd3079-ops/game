import React from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Platform,
  Dimensions,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import Colors from "@/constants/colors";

const { width } = Dimensions.get("window");

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  const handlePlay = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push("/game");
  };

  return (
    <LinearGradient colors={[Colors.background, "#0A0A18", Colors.secondary]} style={styles.gradient}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: (insets.top || webTopInset) + 16,
            paddingBottom: (insets.bottom || webBottomInset) + 20,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.userName}>{user?.name || "Player"}</Text>
          </View>
          <Pressable
            onPress={() => router.push("/profile")}
            style={({ pressed }) => [styles.profileBtn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name="person-circle" size={40} color={Colors.gold} />
          </Pressable>
        </View>

        <LinearGradient
          colors={["#2A1F00", "#1A1500", "#0F0F1A"]}
          style={styles.balanceCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.balanceHeader}>
            <Text style={styles.balanceLabel}>Wallet Balance</Text>
            <Ionicons name="wallet" size={24} color={Colors.gold} />
          </View>
          <Text style={styles.balanceAmount}>
            {"\u20B9"}{user?.balance?.toLocaleString() || "0"}
          </Text>
          <View style={styles.balanceActions}>
            <Pressable
              style={({ pressed }) => [styles.balanceBtn, pressed && { opacity: 0.8 }]}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/wallet?tab=add"); }}
            >
              <Ionicons name="add-circle" size={20} color={Colors.green} />
              <Text style={styles.balanceBtnText}>Add Money</Text>
            </Pressable>
            <View style={styles.balanceDivider} />
            <Pressable
              style={({ pressed }) => [styles.balanceBtn, pressed && { opacity: 0.8 }]}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/wallet?tab=withdraw"); }}
            >
              <Ionicons name="arrow-down-circle" size={20} color={Colors.accent} />
              <Text style={styles.balanceBtnText}>Withdraw</Text>
            </Pressable>
          </View>
        </LinearGradient>

        <Pressable
          style={({ pressed }) => [styles.playButton, pressed && { transform: [{ scale: 0.97 }] }]}
          onPress={handlePlay}
        >
          <LinearGradient
            colors={[Colors.gold, Colors.primaryDark]}
            style={styles.playGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <MaterialCommunityIcons name="poker-chip" size={40} color={Colors.background} />
            <Text style={styles.playText}>PLAY ROULETTE</Text>
            <Text style={styles.playSubtext}>Spin the wheel & win big</Text>
          </LinearGradient>
        </Pressable>

        <View style={styles.menuGrid}>
          <Pressable
            style={({ pressed }) => [styles.menuCard, pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] }]}
            onPress={() => router.push("/wallet")}
          >
            <View style={[styles.menuIcon, { backgroundColor: "rgba(0, 200, 83, 0.15)" }]}>
              <Ionicons name="wallet" size={24} color={Colors.green} />
            </View>
            <Text style={styles.menuCardTitle}>Wallet</Text>
            <Text style={styles.menuCardSub}>Manage funds</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.menuCard, pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] }]}
            onPress={() => router.push("/wallet?tab=history")}
          >
            <View style={[styles.menuIcon, { backgroundColor: "rgba(212, 175, 55, 0.15)" }]}>
              <Ionicons name="time" size={24} color={Colors.gold} />
            </View>
            <Text style={styles.menuCardTitle}>History</Text>
            <Text style={styles.menuCardSub}>Transactions</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.menuCard, pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] }]}
            onPress={() => router.push("/profile")}
          >
            <View style={[styles.menuIcon, { backgroundColor: "rgba(233, 69, 96, 0.15)" }]}>
              <Ionicons name="person" size={24} color={Colors.accent} />
            </View>
            <Text style={styles.menuCardTitle}>Profile</Text>
            <Text style={styles.menuCardSub}>Settings</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.menuCard, pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] }]}
            onPress={() => router.push("/wallet?tab=history")}
          >
            <View style={[styles.menuIcon, { backgroundColor: "rgba(255, 179, 0, 0.15)" }]}>
              <MaterialCommunityIcons name="trophy" size={24} color={Colors.warning} />
            </View>
            <Text style={styles.menuCardTitle}>Results</Text>
            <Text style={styles.menuCardSub}>Game history</Text>
          </Pressable>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: {
    paddingHorizontal: 20,
    gap: 20,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  greeting: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  userName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  profileBtn: {
    padding: 4,
  },
  balanceCard: {
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.2)",
  },
  balanceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  balanceLabel: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  balanceAmount: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
    marginBottom: 20,
  },
  balanceActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  balanceBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
  },
  balanceBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  balanceDivider: {
    width: 1,
    height: 24,
    backgroundColor: Colors.border,
  },
  playButton: {
    borderRadius: 20,
    overflow: "hidden",
  },
  playGradient: {
    paddingVertical: 32,
    alignItems: "center",
    gap: 8,
    borderRadius: 20,
  },
  playText: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.background,
    letterSpacing: 2,
  },
  playSubtext: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(0,0,0,0.6)",
  },
  menuGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  menuCard: {
    width: (width - 52) / 2,
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  menuCardTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  menuCardSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
