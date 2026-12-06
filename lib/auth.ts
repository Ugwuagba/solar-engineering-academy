import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db";
import { Role } from "@prisma/client";

// ─── NextAuth type augmentation ───────────────────────────────────────────────
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role: Role | string;
      isSuspended?: boolean;
    };
  }

  interface User {
    id: string;
    name?: string | null;
    email?: string | null;
    role: Role | string;
    isSuspended?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: Role | string;
    isSuspended?: boolean;
  }
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret:
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "dev-only-insecure-nextauth-secret"
      : undefined),
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "engineer@solaracademy.org" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Please provide both email and password.");
        }

        const normalizedEmail = credentials.email.toLowerCase().trim();

        // 1. Resolve through live Prisma database
        let foundUserInDb = false;
        try {
          const user = await prisma.user.findUnique({
            where: { email: normalizedEmail },
          });

          if (user) {
            foundUserInDb = true;
            const isValid = await bcrypt.compare(credentials.password, user.passwordHash);
            if (isValid) {
              if (user.isSuspended) {
                throw new Error("Your account has been suspended. Please contact the Super Admin.");
              }
              if (!user.isEmailVerified) {
                throw new Error("Please verify your email before logging in.");
              }
              return {
                id: user.id,
                name: user.name,
                email: user.email,
                role: (user.role as Role) ?? Role.LEARNER,
                isSuspended: Boolean(user.isSuspended),
              };
            }
          }
        } catch (authError: unknown) {
          if (
            authError instanceof Error &&
            (authError.message === "Please verify your email before logging in." ||
              authError.message === "Your account has been suspended. Please contact the Super Admin.")
          ) {
            throw authError;
          }
          // Live database might not be initialized yet in local dev
        }

        // 2. Demo credentials fallback ONLY in non-production and only if account does not exist in DB
        if (!foundUserInDb && process.env.NODE_ENV !== "production") {
          if (
            normalizedEmail === "admin@solaracademy.org" &&
            credentials.password === "SolarAdmin2026!"
          ) {
            return {
              id: "seed-admin-01",
              name: "Lead Solar Engineer (Director)",
              email: "admin@solaracademy.org",
              role: "ADMIN",
              isSuspended: false,
            };
          }

          if (
            normalizedEmail === "student@solaracademy.org" &&
            credentials.password === "SolarStudent2026!"
          ) {
            return {
              id: "seed-student-01",
              name: "Alex Rivera, EIT",
              email: "student@solaracademy.org",
              role: "STUDENT",
              isSuspended: false,
            };
          }
        }

        throw new Error("Invalid email or password credentials.");
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.isSuspended = Boolean(user.isSuspended);
      } else if (
        token.id &&
        token.id !== "seed-admin-01" &&
        token.id !== "seed-student-01"
      ) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id },
            select: { isSuspended: true, role: true },
          });
          if (!dbUser) {
            // Deleted users lose access immediately
            token.isSuspended = true;
          } else {
            token.isSuspended = Boolean(dbUser.isSuspended);
            token.role = dbUser.role;
          }
        } catch {
          // Preserve existing token claims if transient DB error occurs
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as Role) ?? Role.LEARNER;
        session.user.isSuspended = Boolean(token.isSuspended);
      }
      return session;
    },
  },
  events: {
    async signIn({ user, account }) {
      if (!user?.id || user.id === "seed-admin-01" || user.id === "seed-student-01") {
        return;
      }
      const loginTime = new Date();
      try {
        await prisma.$transaction([
          prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: loginTime },
          }),
          prisma.auditLog.create({
            data: {
              actorId: user.id,
              action: "USER_LOGIN",
              resource: user.email || user.id,
              targetType: "User",
              targetId: user.id,
              details: {
                userId: user.id,
                email: user.email || null,
                name: user.name || null,
                role: String(user.role || Role.LEARNER),
                provider: account?.provider || "credentials",
                timestamp: loginTime.toISOString(),
              },
            },
          }),
        ]);
      } catch (err) {
        console.error("[Auth signIn Event Error]:", err);
      }
    },
  },
};
