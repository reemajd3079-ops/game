import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, desc, and } from "drizzle-orm";
import { users, otpCodes, transactions, gameBets } from "@shared/schema";
import type { User, InsertUser, Transaction, GameBet } from "@shared/schema";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool);

export async function getUser(id: string): Promise<User | undefined> {
  const result = await db.select().from(users).where(eq(users.id, id));
  return result[0];
}

export async function getUserByPhone(phone: string): Promise<User | undefined> {
  const result = await db.select().from(users).where(eq(users.phone, phone));
  return result[0];
}

export async function createUser(data: InsertUser): Promise<User> {
  const result = await db.insert(users).values(data).returning();
  return result[0];
}

export async function updateUserBalance(userId: string, amount: number): Promise<User | undefined> {
  const user = await getUser(userId);
  if (!user) return undefined;
  const newBalance = user.balance + amount;
  if (newBalance < 0) return undefined;
  const result = await db.update(users).set({ balance: newBalance }).where(eq(users.id, userId)).returning();
  return result[0];
}

export async function createOtp(phone: string, code: string): Promise<void> {
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await db.insert(otpCodes).values({ phone, code, expiresAt });
}

export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const result = await db.select().from(otpCodes)
    .where(and(eq(otpCodes.phone, phone), eq(otpCodes.code, code), eq(otpCodes.used, false)));
  
  if (result.length === 0) return false;
  
  const otp = result[0];
  if (new Date() > otp.expiresAt) return false;
  
  await db.update(otpCodes).set({ used: true }).where(eq(otpCodes.id, otp.id));
  return true;
}

export async function createTransaction(data: { userId: string; type: string; amount: number; status?: string; description?: string }): Promise<Transaction> {
  const result = await db.insert(transactions).values(data).returning();
  return result[0];
}

export async function getUserTransactions(userId: string): Promise<Transaction[]> {
  return db.select().from(transactions).where(eq(transactions.userId, userId)).orderBy(desc(transactions.createdAt));
}

export async function createGameBet(data: { userId: string; betType: string; betValue: string; amount: number; result: number; winAmount: number }): Promise<GameBet> {
  const result = await db.insert(gameBets).values(data).returning();
  return result[0];
}

export async function getUserGameHistory(userId: string): Promise<GameBet[]> {
  return db.select().from(gameBets).where(eq(gameBets.userId, userId)).orderBy(desc(gameBets.createdAt));
}
