"use server";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { updateUserSchema } from "@/lib/db/types";
import { getSession, hashPassword, verifyPassword } from "@/lib/auth/utils";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import z from "zod";

const updateProfileSchema = updateUserSchema.extend({
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(50, "Password is too long")
    .refine(
      (val) => /[A-Z]/.test(val),
      "Password must contain at least one uppercase letter"
    )
    .refine(
      (val) => /[a-z]/.test(val),
      "Password must contain at least one lowercase letter"
    )
    .refine(
      (val) => /[0-9]/.test(val),
      "Password must contain at least one number"
    )
    .refine(
      (val) => /[^A-Za-z0-9]/.test(val),
      "Password must contain at least one special character"
    )
    .optional(),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers, and underscores"
    )
    .optional(),
});

export async function updateProfileAction(formData: FormData) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return { error: "Unauthorized" };
    }

    const rawData = {
      username: formData.get("username")?.toString()?.trim(),
      currentPassword: formData.get("currentPassword")?.toString(),
      newPassword: formData.get("newPassword")?.toString(),
    };

    const validated = updateProfileSchema.safeParse(rawData);
    if (!validated.success) {
      return {
        error: "Invalid input data",
        details: validated.error.issues
          .map((issue) => issue.message)
          .join(", "),
      };
    }

    const { username, currentPassword, newPassword } = validated.data;

    // Get current user data
    const currentUser = await db
      .select({
        id: users.id,
        username: users.username,
        hashedPassword: users.hashedPassword,
      })
      .from(users)
      .where(eq(users.id, session.userId))
      .limit(1);

    if (currentUser.length === 0) {
      return { error: "User not found" };
    }

    const user = currentUser[0];
    const updateData: Partial<typeof users.$inferSelect> = {};

    // Handle username update
    if (username && username !== user.username) {
      // Username validation is now handled by the schema
      // Check if username is available
      const existingUser = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, username))
        .limit(1);

      if (existingUser.length > 0) {
        return { error: "Username already taken" };
      }

      updateData.username = username;
    }

    // Handle password update
    if (newPassword) {
      // Require current password for password changes
      if (!currentPassword) {
        return { error: "Current password is required to set a new password" };
      }

      // Verify current password
      const isCurrentPasswordValid = await verifyPassword(
        currentPassword,
        user.hashedPassword
      );

      if (!isCurrentPasswordValid) {
        return { error: "Current password is incorrect" };
      }

      // Additional password validation
      if (newPassword === currentPassword) {
        return {
          error: "New password must be different from current password",
        };
      }

      // Hash new password
      const newHashedPassword = await hashPassword(newPassword);
      updateData.hashedPassword = newHashedPassword;
    }

    // Perform update if there are changes
    if (Object.keys(updateData).length > 0) {
      await db
        .update(users)
        .set({
          ...updateData,
        })
        .where(eq(users.id, session.userId));

      revalidatePath("/dashboard");
      revalidatePath("/profile"); // Revalidate profile page too

      return {
        success: true,
        message: "Profile updated successfully",
        updated: Object.keys(updateData),
      };
    }

    return { success: true, message: "No changes to update" };
  } catch (error) {
    console.error("Profile update error:", error);

    // Don't expose internal errors to client
    return { error: "An unexpected error occurred. Please try again." };
  }
}
