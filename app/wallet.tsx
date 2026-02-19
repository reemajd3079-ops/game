import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
  FlatList,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

type TabType = "add" | "withdraw" | "history";

interface Transaction {
  id: string;
  type: string;
  amount: number;
  status: string;
  description: string | null;
  createdAt: string;
}

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];

export default function WalletScreen() {
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<TabType>((params.tab as TabType) || "add");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingTxns, setLoadingTxns] = useState(false);
  const [upiId, setUpiId] = useState("");
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  useEffect(() => {
    if (activeTab === "history") loadTransactions();
  }, [activeTab]);

  const loadTransactions = async () => {
    setLoadingTxns(true);
    try {
      const res = await apiRequest("GET", "/api/wallet/transactions");
      const data = await res.json();
      setTransactions(data.transactions || []);
    } catch {
      setTransactions([]);
    } finally {
      setLoadingTxns(false);
    }
  };

  const handleAddMoney = async () => {
    const amt = parseInt(amount);
    if (!amt || amt <= 0) {
      Alert.alert("Error", "Please enter a valid amount");
      return;
    }
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await apiRequest("POST", "/api/wallet/add-money", { amount: amt });
      await refreshUser();
      setAmount("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Success", `₹${amt} added to your wallet!`);
    } catch {
      Alert.alert("Error", "Failed to add money");
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    const amt = parseInt(amount);
    if (!amt || amt <= 0) {
      Alert.alert("Error", "Please enter a valid amount");
      return;
    }
    if (amt > (user?.balance || 0)) {
      Alert.alert("Error", "Insufficient balance");
      return;
    }
    if (!upiId.trim()) {
      Alert.alert("Error", "Please enter your UPI ID");
      return;
    }
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await apiRequest("POST", "/api/wallet/withdraw", { amount: amt });
      await refreshUser();
      setAmount("");
      setUpiId("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Success", `Withdrawal of ₹${amt} submitted. It will be processed within 24 hours.`);
    } catch (e: any) {
      Alert.alert("Error", "Failed to process withdrawal");
    } finally {
      setLoading(false);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "deposit": return { name: "arrow-up-circle" as const, color: Colors.green };
      case "withdraw": return { name: "arrow-down-circle" as const, color: Colors.accent };
      case "bet": return { name: "game-controller" as const, color: Colors.warning };
      case "win": return { name: "trophy" as const, color: Colors.gold };
      default: return { name: "cash" as const, color: Colors.textSecondary };
    }
  };

  const renderTransaction = ({ item }: { item: Transaction }) => {
    const icon = getTypeIcon(item.type);
    const isPositive = item.type === "deposit" || item.type === "win";
    return (
      <View style={styles.txnItem}>
        <View style={[styles.txnIcon, { backgroundColor: `${icon.color}20` }]}>
          <Ionicons name={icon.name} size={20} color={icon.color} />
        </View>
        <View style={styles.txnInfo}>
          <Text style={styles.txnDesc} numberOfLines={1}>{item.description || item.type}</Text>
          <Text style={styles.txnDate}>
            {new Date(item.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          </Text>
        </View>
        <Text style={[styles.txnAmount, { color: isPositive ? Colors.green : Colors.accent }]}>
          {isPositive ? "+" : "-"}{"\u20B9"}{item.amount}
        </Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: (insets.top || webTopInset) }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Wallet</Text>
        <View style={{ width: 36 }} />
      </View>

      <LinearGradient colors={["#2A1F00", "#1A1500", Colors.background]} style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <Text style={styles.balanceAmount}>{"\u20B9"}{user?.balance?.toLocaleString() || "0"}</Text>
      </LinearGradient>

      <View style={styles.tabs}>
        {(["add", "withdraw", "history"] as TabType[]).map((tab) => (
          <Pressable
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => { setActiveTab(tab); Haptics.selectionAsync(); }}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === "add" ? "Add Money" : tab === "withdraw" ? "Withdraw" : "History"}
            </Text>
          </Pressable>
        ))}
      </View>

      {activeTab === "add" && (
        <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: (insets.bottom || webBottomInset) + 20 }} showsVerticalScrollIndicator={false}>
          <Text style={styles.inputLabel}>Enter Amount</Text>
          <View style={styles.amountInput}>
            <Text style={styles.currencySymbol}>{"\u20B9"}</Text>
            <TextInput
              style={styles.amountField}
              placeholder="0"
              placeholderTextColor={Colors.textMuted}
              keyboardType="number-pad"
              value={amount}
              onChangeText={setAmount}
            />
          </View>
          <View style={styles.quickAmounts}>
            {QUICK_AMOUNTS.map((amt) => (
              <Pressable
                key={amt}
                style={[styles.quickBtn, amount === amt.toString() && styles.quickBtnActive]}
                onPress={() => setAmount(amt.toString())}
              >
                <Text style={[styles.quickBtnText, amount === amt.toString() && styles.quickBtnTextActive]}>{"\u20B9"}{amt}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            style={({ pressed }) => [styles.actionBtn, (!amount || loading) && styles.actionBtnDisabled, pressed && { opacity: 0.9 }]}
            onPress={handleAddMoney}
            disabled={!amount || loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.background} />
            ) : (
              <>
                <Ionicons name="card" size={20} color={Colors.background} />
                <Text style={styles.actionBtnText}>Pay with Razorpay</Text>
              </>
            )}
          </Pressable>
          <View style={styles.secureNote}>
            <Ionicons name="shield-checkmark" size={16} color={Colors.green} />
            <Text style={styles.secureText}>Secured by Razorpay. 100% safe payments.</Text>
          </View>
        </ScrollView>
      )}

      {activeTab === "withdraw" && (
        <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: (insets.bottom || webBottomInset) + 20 }} showsVerticalScrollIndicator={false}>
          <Text style={styles.inputLabel}>Withdraw Amount</Text>
          <View style={styles.amountInput}>
            <Text style={styles.currencySymbol}>{"\u20B9"}</Text>
            <TextInput
              style={styles.amountField}
              placeholder="0"
              placeholderTextColor={Colors.textMuted}
              keyboardType="number-pad"
              value={amount}
              onChangeText={setAmount}
            />
          </View>
          <View style={styles.quickAmounts}>
            {QUICK_AMOUNTS.map((amt) => (
              <Pressable
                key={amt}
                style={[styles.quickBtn, amount === amt.toString() && styles.quickBtnActive]}
                onPress={() => setAmount(amt.toString())}
              >
                <Text style={[styles.quickBtnText, amount === amt.toString() && styles.quickBtnTextActive]}>{"\u20B9"}{amt}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.inputLabel, { marginTop: 16 }]}>UPI ID</Text>
          <View style={styles.upiInput}>
            <TextInput
              style={styles.upiField}
              placeholder="yourname@upi"
              placeholderTextColor={Colors.textMuted}
              value={upiId}
              onChangeText={setUpiId}
              autoCapitalize="none"
            />
          </View>
          <Pressable
            style={({ pressed }) => [styles.actionBtn, styles.withdrawBtn, (!amount || !upiId || loading) && styles.actionBtnDisabled, pressed && { opacity: 0.9 }]}
            onPress={handleWithdraw}
            disabled={!amount || !upiId || loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.text} />
            ) : (
              <>
                <Ionicons name="arrow-down-circle" size={20} color={Colors.text} />
                <Text style={[styles.actionBtnText, { color: Colors.text }]}>Withdraw</Text>
              </>
            )}
          </Pressable>
          <View style={styles.withdrawNote}>
            <Ionicons name="time" size={16} color={Colors.warning} />
            <Text style={styles.withdrawNoteText}>Withdrawals are processed within 24 hours</Text>
          </View>
        </ScrollView>
      )}

      {activeTab === "history" && (
        <View style={styles.content}>
          {loadingTxns ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={Colors.gold} />
            </View>
          ) : transactions.length === 0 ? (
            <View style={styles.centered}>
              <Ionicons name="receipt-outline" size={48} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No transactions yet</Text>
            </View>
          ) : (
            <FlatList
              data={transactions}
              renderItem={renderTransaction}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ paddingBottom: (insets.bottom || webBottomInset) + 20, gap: 8 }}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.card,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  balanceCard: {
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.2)",
    marginBottom: 16,
  },
  balanceLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  balanceAmount: {
    fontSize: 32,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
  },
  tabs: {
    flexDirection: "row",
    marginHorizontal: 20,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  tabActive: {
    backgroundColor: Colors.gold,
  },
  tabText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  tabTextActive: {
    color: Colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  amountInput: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 64,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  currencySymbol: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
    marginRight: 8,
  },
  amountField: {
    flex: 1,
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    height: "100%",
  },
  quickAmounts: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 24,
    flexWrap: "wrap",
  },
  quickBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  quickBtnActive: {
    backgroundColor: "rgba(212, 175, 55, 0.2)",
    borderColor: Colors.gold,
  },
  quickBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  quickBtnTextActive: {
    color: Colors.gold,
  },
  upiInput: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 52,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: "center",
    marginBottom: 24,
  },
  upiField: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  actionBtn: {
    flexDirection: "row",
    backgroundColor: Colors.gold,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  withdrawBtn: {
    backgroundColor: Colors.accent,
  },
  actionBtnDisabled: {
    opacity: 0.5,
  },
  actionBtnText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.background,
  },
  secureNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    justifyContent: "center",
  },
  secureText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  withdrawNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    justifyContent: "center",
  },
  withdrawNoteText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textMuted,
  },
  txnItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  txnIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  txnInfo: {
    flex: 1,
  },
  txnDesc: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  txnDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
    marginTop: 2,
  },
  txnAmount: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
});
