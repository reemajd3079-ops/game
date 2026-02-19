import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Dimensions,
  ScrollView,
  Alert,
  Platform,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ScreenOrientation from "expo-screen-orientation";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  runOnJS,
} from "react-native-reanimated";
import Svg, { Circle, G, Path, Text as SvgText, Line } from "react-native-svg";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

const ROULETTE_NUMBERS = [
  0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26
];

const RED_NUMBERS = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];

interface Bet {
  betType: string;
  betValue: string;
  amount: number;
}

function getNumberColor(num: number): string {
  if (num === 0) return Colors.rouletteGreen;
  return RED_NUMBERS.includes(num) ? Colors.rouletteRed : Colors.rouletteBlack;
}

function RouletteWheel({ spinning, rotation }: { spinning: boolean; rotation: Animated.SharedValue<number> }) {
  const wheelSize = 220;
  const center = wheelSize / 2;
  const radius = center - 10;
  const segmentAngle = 360 / ROULETTE_NUMBERS.length;

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View style={styles.wheelContainer}>
      <View style={styles.wheelPointer}>
        <Ionicons name="caret-down" size={28} color={Colors.gold} />
      </View>
      <Animated.View style={[{ width: wheelSize, height: wheelSize }, animStyle]}>
        <Svg width={wheelSize} height={wheelSize} viewBox={`0 0 ${wheelSize} ${wheelSize}`}>
          {ROULETTE_NUMBERS.map((num, i) => {
            const startAngle = (i * segmentAngle - 90) * (Math.PI / 180);
            const endAngle = ((i + 1) * segmentAngle - 90) * (Math.PI / 180);
            const x1 = center + radius * Math.cos(startAngle);
            const y1 = center + radius * Math.sin(startAngle);
            const x2 = center + radius * Math.cos(endAngle);
            const y2 = center + radius * Math.sin(endAngle);

            const midAngle = ((i + 0.5) * segmentAngle - 90) * (Math.PI / 180);
            const textR = radius * 0.75;
            const tx = center + textR * Math.cos(midAngle);
            const ty = center + textR * Math.sin(midAngle);

            return (
              <G key={num}>
                <Path
                  d={`M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`}
                  fill={getNumberColor(num)}
                  stroke="#333"
                  strokeWidth={0.5}
                />
                <SvgText
                  x={tx}
                  y={ty}
                  fill="white"
                  fontSize={8}
                  fontWeight="bold"
                  textAnchor="middle"
                  alignmentBaseline="central"
                >
                  {num.toString()}
                </SvgText>
              </G>
            );
          })}
          <Circle cx={center} cy={center} r={25} fill="#1a1a2e" stroke={Colors.gold} strokeWidth={2} />
          <Circle cx={center} cy={center} r={3} fill={Colors.gold} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const CHIP_VALUES = [10, 25, 50, 100, 500];

export default function GameScreen() {
  const insets = useSafeAreaInsets();
  const { user, refreshUser, updateBalance } = useAuth();
  const [bets, setBets] = useState<Bet[]>([]);
  const [selectedChip, setSelectedChip] = useState(10);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [resultColor, setResultColor] = useState<string>("");
  const [lastWin, setLastWin] = useState<number>(0);
  const rotation = useSharedValue(0);
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  useEffect(() => {
    if (Platform.OS !== "web") {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    }
    return () => {
      if (Platform.OS !== "web") {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      }
    };
  }, []);

  const totalBet = bets.reduce((sum, b) => sum + b.amount, 0);

  const addBet = (betType: string, betValue: string) => {
    if (spinning) return;
    if ((user?.balance || 0) < totalBet + selectedChip) {
      Alert.alert("Insufficient Balance", "You don't have enough chips.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setBets((prev) => {
      const existing = prev.find((b) => b.betType === betType && b.betValue === betValue);
      if (existing) {
        return prev.map((b) =>
          b.betType === betType && b.betValue === betValue
            ? { ...b, amount: b.amount + selectedChip }
            : b
        );
      }
      return [...prev, { betType, betValue, amount: selectedChip }];
    });
  };

  const clearBets = () => {
    if (spinning) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setBets([]);
  };

  const handleSpin = async () => {
    if (spinning || bets.length === 0) return;
    setSpinning(true);
    setResult(null);
    setLastWin(0);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    try {
      const res = await apiRequest("POST", "/api/game/spin", { bets });
      const data = await res.json();

      const targetNum = data.result as number;
      const targetIndex = ROULETTE_NUMBERS.indexOf(targetNum);
      const segmentAngle = 360 / ROULETTE_NUMBERS.length;
      const targetAngle = targetIndex * segmentAngle;
      const spins = 5 + Math.random() * 3;
      const finalAngle = spins * 360 + (360 - targetAngle);

      rotation.value = withTiming(finalAngle, { duration: 4000, easing: Easing.bezier(0.2, 0.8, 0.3, 1) }, (finished) => {
        if (finished) {
          runOnJS(onSpinComplete)(data);
        }
      });
    } catch (error) {
      setSpinning(false);
      Alert.alert("Error", "Failed to spin. Please try again.");
    }
  };

  const onSpinComplete = useCallback((data: any) => {
    setResult(data.result);
    setResultColor(data.resultColor);
    setLastWin(data.totalWin);
    updateBalance(data.user.balance);
    setSpinning(false);
    setBets([]);
    rotation.value = rotation.value % 360;

    if (data.totalWin > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, []);

  const getBetAmount = (betType: string, betValue: string) => {
    const bet = bets.find((b) => b.betType === betType && b.betValue === betValue);
    return bet?.amount || 0;
  };

  return (
    <View style={[styles.gameContainer, { paddingLeft: insets.left + 8, paddingRight: insets.right + 8, paddingTop: Platform.OS === "web" ? webTopInset : insets.top + 4, paddingBottom: Platform.OS === "web" ? 10 : insets.bottom + 4 }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>
        <View style={styles.balanceChip}>
          <Ionicons name="wallet" size={16} color={Colors.gold} />
          <Text style={styles.balanceText}>{"\u20B9"}{user?.balance?.toLocaleString() || "0"}</Text>
        </View>
        {result !== null && (
          <View style={[styles.resultBadge, { backgroundColor: getNumberColor(result) }]}>
            <Text style={styles.resultBadgeText}>{result}</Text>
          </View>
        )}
        {lastWin > 0 && (
          <View style={styles.winBadge}>
            <Text style={styles.winBadgeText}>+{"\u20B9"}{lastWin}</Text>
          </View>
        )}
      </View>

      <View style={styles.gameLayout}>
        <View style={styles.wheelSide}>
          <RouletteWheel spinning={spinning} rotation={rotation} />
          <View style={styles.chipSelector}>
            {CHIP_VALUES.map((val) => (
              <Pressable
                key={val}
                style={[styles.chipBtn, selectedChip === val && styles.chipSelected]}
                onPress={() => { setSelectedChip(val); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.chipText, selectedChip === val && styles.chipTextSelected]}>{val}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <ScrollView style={styles.bettingSide} contentContainerStyle={styles.bettingContent} showsVerticalScrollIndicator={false}>
          <View style={styles.bettingSection}>
            <Text style={styles.sectionLabel}>Numbers</Text>
            <View style={styles.numberGrid}>
              <Pressable
                style={[styles.numberCell, styles.zeroCell, !!getBetAmount("number", "0") && styles.cellActive]}
                onPress={() => addBet("number", "0")}
              >
                <Text style={styles.numberText}>0</Text>
                {getBetAmount("number", "0") > 0 && <View style={styles.betIndicator}><Text style={styles.betIndicatorText}>{getBetAmount("number", "0")}</Text></View>}
              </Pressable>
              {Array.from({ length: 36 }, (_, i) => i + 1).map((num) => (
                <Pressable
                  key={num}
                  style={[
                    styles.numberCell,
                    { backgroundColor: getNumberColor(num) },
                    !!getBetAmount("number", num.toString()) && styles.cellActive,
                  ]}
                  onPress={() => addBet("number", num.toString())}
                >
                  <Text style={styles.numberText}>{num}</Text>
                  {getBetAmount("number", num.toString()) > 0 && <View style={styles.betIndicator}><Text style={styles.betIndicatorText}>{getBetAmount("number", num.toString())}</Text></View>}
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.bettingSection}>
            <Text style={styles.sectionLabel}>Quick Bets</Text>
            <View style={styles.quickBets}>
              {[
                { type: "color", value: "red", label: "Red", color: Colors.rouletteRed },
                { type: "color", value: "black", label: "Black", color: Colors.rouletteBlack },
                { type: "oddeven", value: "odd", label: "Odd", color: Colors.card },
                { type: "oddeven", value: "even", label: "Even", color: Colors.card },
                { type: "half", value: "1-18", label: "1-18", color: Colors.card },
                { type: "half", value: "19-36", label: "19-36", color: Colors.card },
                { type: "dozen", value: "1st", label: "1st 12", color: Colors.card },
                { type: "dozen", value: "2nd", label: "2nd 12", color: Colors.card },
                { type: "dozen", value: "3rd", label: "3rd 12", color: Colors.card },
              ].map((bet) => (
                <Pressable
                  key={`${bet.type}-${bet.value}`}
                  style={[
                    styles.quickBetBtn,
                    { backgroundColor: bet.color },
                    !!getBetAmount(bet.type, bet.value) && styles.cellActive,
                  ]}
                  onPress={() => addBet(bet.type, bet.value)}
                >
                  <Text style={styles.quickBetText}>{bet.label}</Text>
                  {getBetAmount(bet.type, bet.value) > 0 && (
                    <Text style={styles.quickBetAmount}>{"\u20B9"}{getBetAmount(bet.type, bet.value)}</Text>
                  )}
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>

      <View style={styles.bottomBar}>
        <View style={styles.betInfo}>
          <Text style={styles.betLabel}>Total Bet</Text>
          <Text style={styles.betTotal}>{"\u20B9"}{totalBet}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.7 }]}
          onPress={clearBets}
          disabled={spinning || bets.length === 0}
        >
          <Ionicons name="trash" size={18} color={Colors.accent} />
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.spinBtn,
            (spinning || bets.length === 0) && styles.spinBtnDisabled,
            pressed && { opacity: 0.9 },
          ]}
          onPress={handleSpin}
          disabled={spinning || bets.length === 0}
        >
          {spinning ? (
            <ActivityIndicator color={Colors.background} size="small" />
          ) : (
            <Text style={styles.spinText}>SPIN</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gameContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.card,
    justifyContent: "center",
    alignItems: "center",
  },
  balanceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.card,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.3)",
  },
  balanceText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
  },
  resultBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: Colors.gold,
  },
  resultBadgeText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  winBadge: {
    backgroundColor: "rgba(0, 200, 83, 0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(0, 200, 83, 0.4)",
  },
  winBadgeText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: Colors.green,
  },
  gameLayout: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
  },
  wheelSide: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: 240,
  },
  wheelContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  wheelPointer: {
    position: "absolute",
    top: -14,
    zIndex: 10,
  },
  chipSelector: {
    flexDirection: "row",
    gap: 6,
  },
  chipBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.card,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: Colors.border,
  },
  chipSelected: {
    borderColor: Colors.gold,
    backgroundColor: "rgba(212, 175, 55, 0.2)",
  },
  chipText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: Colors.textSecondary,
  },
  chipTextSelected: {
    color: Colors.gold,
  },
  bettingSide: {
    flex: 1,
  },
  bettingContent: {
    gap: 12,
    paddingBottom: 8,
  },
  bettingSection: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  numberGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 3,
  },
  numberCell: {
    width: 32,
    height: 28,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.rouletteBlack,
  },
  zeroCell: {
    backgroundColor: Colors.rouletteGreen,
    width: 66,
  },
  cellActive: {
    borderWidth: 2,
    borderColor: Colors.gold,
  },
  numberText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  betIndicator: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: Colors.gold,
    borderRadius: 8,
    paddingHorizontal: 3,
    paddingVertical: 1,
    minWidth: 16,
    alignItems: "center",
  },
  betIndicatorText: {
    fontSize: 7,
    fontFamily: "Inter_700Bold",
    color: Colors.background,
  },
  quickBets: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  quickBetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    minWidth: 60,
    alignItems: "center",
  },
  quickBetText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  quickBetAmount: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
    marginTop: 2,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
  },
  betInfo: {
    flex: 1,
  },
  betLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
  },
  betTotal: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
  },
  clearBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(233, 69, 96, 0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  spinBtn: {
    backgroundColor: Colors.gold,
    paddingHorizontal: 40,
    paddingVertical: 12,
    borderRadius: 24,
  },
  spinBtnDisabled: {
    opacity: 0.4,
  },
  spinText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.background,
    letterSpacing: 2,
  },
});
