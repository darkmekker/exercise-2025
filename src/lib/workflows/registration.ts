import { db } from "@/lib/db";
import { users, posts } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/utils";
import { User } from "../db/types";

interface NotificationResult {
  sent: boolean;
  messageId: string;
}

interface RegisterUserResult {
  success: true;
  user: User;
}

export async function registerUser(
  username: string,
  password: string
): Promise<RegisterUserResult> {
  // Use database transaction for core user creation
  const result = await db.transaction(async (tx) => {
    // Hash password
    const hashedPassword = await hashPassword(password).catch((error) => {
      console.error("Failed to hash password:", error);
      throw new Error("Failed to process password");
    });

    // Create user
    const [newUser] = await tx
      .insert(users)
      .values({
        username,
        hashedPassword,
        createdAt: new Date(),
      })
      .returning()
      .catch((error) => {
        console.error("Failed to create user:", error);
        throw new Error("Failed to create user account");
      });

    return {
      success: true as const,
      user: newUser,
    };
  });

  // Handle non-critical actions after successful registration
  // These run asynchronously and won't affect the registration result
  handlePostRegistrationActions(username, result.user.id);

  return result;
}

async function handlePostRegistrationActions(
  username: string,
  userId: number
): Promise<void> {
  // Create welcome post (non-blocking)
  createWelcomePost(username, userId).catch((error) => {
    console.error("Failed to create welcome post:", error);
    // Could log to monitoring service or queue for retry
  });

  // Send welcome notification (non-blocking)
  sendWelcomeNotification(username, userId).catch((error) => {
    console.error("Failed to send welcome notification:", error);
    // Could log to monitoring service or queue for retry
  });
}

async function createWelcomePost(
  username: string,
  userId: number
): Promise<void> {
  await db.insert(posts).values({
    title: `Welcome ${username}!`,
    content: `Welcome to our platform, ${username}! We're excited to have you here.`,
    authorId: userId,
    likeCount: 0,
    createdAt: new Date(),
  });
}

async function sendWelcomeNotification(
  username: string,
  userId: number
): Promise<NotificationResult> {
  // Simulate async notification service
  await new Promise((resolve) => setTimeout(resolve, 500));

  if (Math.random() > 0.1) {
    return {
      sent: true,
      messageId: `msg_${userId}_${Date.now()}`,
    };
  } else {
    throw new Error("Notification service unavailable");
  }
}
