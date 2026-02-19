import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";
import session from "express-session";
import {
  getUserByPhone,
  createUser,
  getUser,
  updateUserBalance,
  createOtp,
  verifyOtp,
  createTransaction,
  getUserTransactions,
  createGameBet,
  getUserGameHistory,
} from "./storage";

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.use(
    session({
      secret: process.env.SESSION_SECRET || "roulette-royale-secret-key",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: false,
        httpOnly: true,
        maxAge: 30 * 24 * 60 * 60 * 1000,
        sameSite: "lax",
      },
    })
  );

  app.post("/api/auth/send-otp", async (req: Request, res: Response) => {
    try {
      const { phone } = req.body;
      if (!phone || phone.length < 10) {
        return res.status(400).json({ message: "Valid phone number required" });
      }
      const code = generateOtp();
      await createOtp(phone, code);
      console.log(`OTP for ${phone}: ${code}`);
      res.json({ success: true, message: "OTP sent successfully", otp: code });
    } catch (error) {
      console.error("Send OTP error:", error);
      res.status(500).json({ message: "Failed to send OTP" });
    }
  });

  app.post("/api/auth/verify-otp", async (req: Request, res: Response) => {
    try {
      const { phone, code, name } = req.body;
      if (!phone || !code) {
        return res.status(400).json({ message: "Phone and OTP required" });
      }

      const isValid = await verifyOtp(phone, code);
      if (!isValid) {
        return res.status(400).json({ message: "Invalid or expired OTP" });
      }

      let user = await getUserByPhone(phone);
      if (!user) {
        user = await createUser({ phone, name: name || "Player" });
        await updateUserBalance(user.id, 100);
        await createTransaction({
          userId: user.id,
          type: "deposit",
          amount: 100,
          description: "Welcome bonus",
        });
      }

      req.session.userId = user.id;
      const updatedUser = await getUser(user.id);
      res.json({ success: true, user: updatedUser });
    } catch (error) {
      console.error("Verify OTP error:", error);
      res.status(500).json({ message: "Failed to verify OTP" });
    }
  });

  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      const user = await getUser(req.session.userId);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      res.json({ user });
    } catch (error) {
      res.status(500).json({ message: "Server error" });
    }
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy(() => {
      res.json({ success: true });
    });
  });

  app.post("/api/wallet/add-money", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) return res.status(401).json({ message: "Not authenticated" });
      const { amount } = req.body;
      if (!amount || amount <= 0) return res.status(400).json({ message: "Invalid amount" });

      const user = await updateUserBalance(req.session.userId, amount);
      await createTransaction({
        userId: req.session.userId,
        type: "deposit",
        amount,
        description: `Added ₹${amount} via Razorpay`,
      });
      res.json({ success: true, user });
    } catch (error) {
      res.status(500).json({ message: "Failed to add money" });
    }
  });

  app.post("/api/wallet/withdraw", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) return res.status(401).json({ message: "Not authenticated" });
      const { amount } = req.body;
      if (!amount || amount <= 0) return res.status(400).json({ message: "Invalid amount" });

      const user = await getUser(req.session.userId);
      if (!user || user.balance < amount) {
        return res.status(400).json({ message: "Insufficient balance" });
      }

      await updateUserBalance(req.session.userId, -amount);
      await createTransaction({
        userId: req.session.userId,
        type: "withdraw",
        amount,
        status: "pending",
        description: `Withdrawal of ₹${amount}`,
      });
      const updatedUser = await getUser(req.session.userId);
      res.json({ success: true, user: updatedUser, message: "Withdrawal request submitted" });
    } catch (error) {
      res.status(500).json({ message: "Failed to withdraw" });
    }
  });

  app.get("/api/wallet/transactions", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) return res.status(401).json({ message: "Not authenticated" });
      const txns = await getUserTransactions(req.session.userId);
      res.json({ transactions: txns });
    } catch (error) {
      res.status(500).json({ message: "Failed to get transactions" });
    }
  });

  app.post("/api/game/spin", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) return res.status(401).json({ message: "Not authenticated" });
      const { bets } = req.body;
      if (!bets || !Array.isArray(bets) || bets.length === 0) {
        return res.status(400).json({ message: "At least one bet required" });
      }

      const user = await getUser(req.session.userId);
      if (!user) return res.status(401).json({ message: "User not found" });

      const totalBet = bets.reduce((sum: number, b: any) => sum + b.amount, 0);
      if (totalBet > user.balance) {
        return res.status(400).json({ message: "Insufficient balance" });
      }

      const result = Math.floor(Math.random() * 37);

      const redNumbers = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
      const resultColor = result === 0 ? "green" : redNumbers.includes(result) ? "red" : "black";
      const resultOddEven = result === 0 ? "zero" : result % 2 === 0 ? "even" : "odd";

      let totalWin = 0;
      const betResults = [];

      for (const bet of bets) {
        let winAmount = 0;
        const { betType, betValue, amount } = bet;

        if (betType === "number" && parseInt(betValue) === result) {
          winAmount = amount * 35;
        } else if (betType === "color" && betValue === resultColor) {
          winAmount = amount * 2;
        } else if (betType === "oddeven" && betValue === resultOddEven) {
          winAmount = amount * 2;
        } else if (betType === "half") {
          if (betValue === "1-18" && result >= 1 && result <= 18) winAmount = amount * 2;
          if (betValue === "19-36" && result >= 19 && result <= 36) winAmount = amount * 2;
        } else if (betType === "dozen") {
          if (betValue === "1st" && result >= 1 && result <= 12) winAmount = amount * 3;
          if (betValue === "2nd" && result >= 13 && result <= 24) winAmount = amount * 3;
          if (betValue === "3rd" && result >= 25 && result <= 36) winAmount = amount * 3;
        }

        totalWin += winAmount;

        await createGameBet({
          userId: req.session.userId!,
          betType,
          betValue,
          amount,
          result,
          winAmount,
        });

        betResults.push({ betType, betValue, amount, winAmount, won: winAmount > 0 });
      }

      await updateUserBalance(req.session.userId, -totalBet + totalWin);

      if (totalBet > 0) {
        await createTransaction({
          userId: req.session.userId!,
          type: "bet",
          amount: totalBet,
          description: `Bet ₹${totalBet} on roulette`,
        });
      }
      if (totalWin > 0) {
        await createTransaction({
          userId: req.session.userId!,
          type: "win",
          amount: totalWin,
          description: `Won ₹${totalWin} on roulette (${result} ${resultColor})`,
        });
      }

      const updatedUser = await getUser(req.session.userId);

      res.json({
        success: true,
        result,
        resultColor,
        resultOddEven,
        totalBet,
        totalWin,
        betResults,
        user: updatedUser,
      });
    } catch (error) {
      console.error("Game spin error:", error);
      res.status(500).json({ message: "Failed to process game" });
    }
  });

  app.get("/api/game/history", async (req: Request, res: Response) => {
    try {
      if (!req.session.userId) return res.status(401).json({ message: "Not authenticated" });
      const history = await getUserGameHistory(req.session.userId);
      res.json({ history });
    } catch (error) {
      res.status(500).json({ message: "Failed to get history" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
