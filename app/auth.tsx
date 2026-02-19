import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import Colors from "@/constants/colors";

const { width } = Dimensions.get("window");

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { sendOtp, login } = useAuth();
  const [step, setStep] = useState<"phone" | "otp" | "name">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentOtp, setSentOtp] = useState("");
  const otpRef = useRef<TextInput>(null);

  const handleSendOtp = async () => {
    if (phone.length < 10) {
      Alert.alert("Error", "Please enter a valid 10-digit phone number");
      return;
    }
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const result = await sendOtp(phone);
    setLoading(false);
    if (result.success) {
      if (result.otp) setSentOtp(result.otp);
      setStep("otp");
      setTimeout(() => otpRef.current?.focus(), 300);
    } else {
      Alert.alert("Error", "Failed to send OTP. Please try again.");
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length < 6) {
      Alert.alert("Error", "Please enter the 6-digit OTP");
      return;
    }
    setStep("name");
  };

  const handleLogin = async () => {
    if (name.trim().length < 2) {
      Alert.alert("Error", "Please enter your name");
      return;
    }
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const success = await login(phone, otp, name.trim());
    setLoading(false);
    if (success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/home");
    } else {
      Alert.alert("Error", "Invalid OTP. Please try again.");
      setStep("otp");
      setOtp("");
    }
  };

  return (
    <LinearGradient colors={[Colors.background, "#0A0A18", Colors.secondary]} style={styles.gradient}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={[styles.container, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <Ionicons name="diamond" size={48} color={Colors.gold} />
            </View>
            <Text style={styles.title}>Roulette Royale</Text>
            <Text style={styles.subtitle}>
              {step === "phone"
                ? "Enter your phone number to get started"
                : step === "otp"
                ? "Enter the OTP sent to your phone"
                : "What should we call you?"}
            </Text>
          </View>

          <View style={styles.form}>
            {step === "phone" && (
              <View style={styles.inputGroup}>
                <View style={styles.inputWrapper}>
                  <Text style={styles.inputPrefix}>+91</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Phone number"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={phone}
                    onChangeText={setPhone}
                    autoFocus
                  />
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.button,
                    phone.length < 10 && styles.buttonDisabled,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={handleSendOtp}
                  disabled={loading || phone.length < 10}
                >
                  {loading ? (
                    <ActivityIndicator color={Colors.background} />
                  ) : (
                    <Text style={styles.buttonText}>Send OTP</Text>
                  )}
                </Pressable>
              </View>
            )}

            {step === "otp" && (
              <View style={styles.inputGroup}>
                <View style={styles.inputWrapper}>
                  <Ionicons name="lock-closed" size={20} color={Colors.textMuted} style={{ marginRight: 12 }} />
                  <TextInput
                    ref={otpRef}
                    style={styles.input}
                    placeholder="Enter 6-digit OTP"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otp}
                    onChangeText={setOtp}
                  />
                </View>
                {sentOtp ? (
                  <View style={styles.otpHint}>
                    <Ionicons name="information-circle" size={16} color={Colors.gold} />
                    <Text style={styles.otpHintText}>Your OTP: {sentOtp}</Text>
                  </View>
                ) : null}
                <Pressable
                  style={({ pressed }) => [
                    styles.button,
                    otp.length < 6 && styles.buttonDisabled,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={handleVerifyOtp}
                  disabled={loading || otp.length < 6}
                >
                  <Text style={styles.buttonText}>Verify OTP</Text>
                </Pressable>
                <Pressable onPress={() => { setStep("phone"); setOtp(""); }}>
                  <Text style={styles.linkText}>Change phone number</Text>
                </Pressable>
              </View>
            )}

            {step === "name" && (
              <View style={styles.inputGroup}>
                <View style={styles.inputWrapper}>
                  <Ionicons name="person" size={20} color={Colors.textMuted} style={{ marginRight: 12 }} />
                  <TextInput
                    style={styles.input}
                    placeholder="Your name"
                    placeholderTextColor={Colors.textMuted}
                    value={name}
                    onChangeText={setName}
                    autoFocus
                    autoCapitalize="words"
                  />
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.button,
                    name.trim().length < 2 && styles.buttonDisabled,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={handleLogin}
                  disabled={loading || name.trim().length < 2}
                >
                  {loading ? (
                    <ActivityIndicator color={Colors.background} />
                  ) : (
                    <Text style={styles.buttonText}>Start Playing</Text>
                  )}
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "center",
  },
  header: {
    alignItems: "center",
    marginBottom: 48,
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(212, 175, 55, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
    borderWidth: 2,
    borderColor: "rgba(212, 175, 55, 0.3)",
  },
  title: {
    fontSize: 32,
    fontFamily: "Inter_700Bold",
    color: Colors.gold,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
  },
  form: {
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
  },
  inputGroup: {
    gap: 16,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  inputPrefix: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.gold,
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
    height: "100%",
  },
  button: {
    backgroundColor: Colors.gold,
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  buttonText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.background,
  },
  linkText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.gold,
    textAlign: "center",
  },
  otpHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(212, 175, 55, 0.1)",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  otpHintText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.gold,
  },
});
