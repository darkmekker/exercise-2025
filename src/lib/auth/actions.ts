"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import {
  verifyPassword,
  createJWT,
  setSessionCookie,
  clearSession,
} from "./utils";
import { eq } from "drizzle-orm";
import { registerUser } from "@/lib/workflows/registration";
import * as Effect from "effect/Effect";
import { pipe } from "effect/Function";

// more robust register schema to enforce front end validation
const registerSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username can only contain letters, numbers, and underscores"
    ),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(20, "Password is too long")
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
    ),
});

const loginSchema = z.object({
  username: z.string().min(3).max(20),
  password: z.string().min(8).max(20),
});

export async function registerAction(_prevState: any, formData: FormData) {
  const usernameEntry = formData.get("username");
  const passwordEntry = formData.get("password");

  // strictly enforce only string inputs
  if (typeof usernameEntry !== "string" || typeof passwordEntry !== "string") {
    return { error: "Invalid form submission" };
  }

  const rawData = {
    username: usernameEntry,
    password: passwordEntry,
  };

  const validated = registerSchema.safeParse(rawData);
  if (!validated.success) {
    const errors = validated.error.flatten();
    return {
      error: "Invalid input data",
      fieldErrors: errors.fieldErrors,
      values: {
        // pass username val to persist on frontend after error
        username: rawData.username || "",
      },
    };
  }

  const { username, password } = validated.data;

  // construct Effect pipeline and run at the end
  const effect = pipe(
    Effect.tryPromise({
      try: async () =>
        await db
          .select()
          .from(users)
          .where(eq(users.username, username))
          .limit(1),
      catch: (e) =>
        new Error("Database error during user check, please try again"),
    }),
    Effect.flatMap((existingUser) =>
      existingUser.length > 0
        ? Effect.fail(new Error("Username already exists"))
        : Effect.succeed({})
    ),
    Effect.flatMap(() =>
      Effect.tryPromise({
        try: () => registerUser(username, password),
        catch: () => new Error("Failed to register user"),
      })
    ),
    Effect.flatMap((result) =>
      result.success
        ? Effect.succeed(result.user)
        : Effect.fail(new Error("Failed to create account"))
    ),
    Effect.flatMap((user) =>
      Effect.gen(function* (_) {
        const token = yield* _(
          Effect.tryPromise({
            try: () => createJWT({ userId: user.id, username: user.username }),
            catch: () => new Error("Failed to create token"),
          })
        );

        yield* _(
          Effect.tryPromise({
            try: () => setSessionCookie(token),
            catch: () => new Error("Failed to set session cookie"),
          })
        );

        return user;
      })
    ),
    Effect.tapError((err) =>
      Effect.sync(() => console.error("Registration error:", err))
    )
  );

  const result = await Effect.runPromiseExit(effect);

  if (result._tag === "Failure") {
    return {
      error:
        result.cause._tag === "Fail"
          ? result.cause.error.message
          : "Unknown error",
    };
  }

  redirect("/dashboard");
}

// TODO: refactor loginAction to use Effect pipeline
export async function loginAction(_prevState: any, formData: FormData) {
  const rawData = {
    username: formData.get("username"),
    password: formData.get("password"),
  };

  const validated = loginSchema.safeParse(rawData);
  if (!validated.success) {
    return { error: "Invalid input data" };
  }

  const { username, password } = validated.data;

  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (!user) {
      return { error: "Invalid credentials" };
    }

    const isValidPassword = await verifyPassword(password, user.hashedPassword);

    if (!isValidPassword) {
      return { error: "Invalid credentials" };
    }

    const token = await createJWT({ userId: user.id, username: user.username });
    await setSessionCookie(token);
  } catch (error) {
    console.error("Login error:", error);
    return { error: "Failed to log in" };
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  await clearSession();
  redirect("/");
}
