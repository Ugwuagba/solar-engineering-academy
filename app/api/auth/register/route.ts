import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db";
import { sendEmail, getOtpEmailTemplate } from "@/lib/mail";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export async function POST(req: Request) {
  try {
    const { name, email, whatsappNumber, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const normalizedWhatsApp = normalizeWhatsAppNumber(
      typeof whatsappNumber === "string" ? whatsappNumber : ""
    );
    if (!normalizedWhatsApp) {
      return NextResponse.json(
        {
          error:
            "Please provide a valid WhatsApp number (e.g. 0803 123 4567 or +234 803 123 4567).",
        },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user exists
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    if (existing) {
      if (existing.isEmailVerified) {
        return NextResponse.json(
          { error: "An account with this email address already exists. Please sign in." },
          { status: 400 }
        );
      }

      // Existing unverified account: update details & password, resend OTP
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          name: name?.trim() || existing.name || "Candidate",
          whatsappNumber: normalizedWhatsApp,
          passwordHash,
        },
      });
    } else {
      // Create new candidate record
      await prisma.user.create({
        data: {
          name: name?.trim() || "Candidate",
          email: normalizedEmail,
          whatsappNumber: normalizedWhatsApp,
          passwordHash,
          role: "STUDENT",
          isEmailVerified: false,
        },
      });
    }

    // Generate random 6-digit verification code
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    // Clean up any existing OTPs for this email and save the new code
    await prisma.otpVerification.deleteMany({
      where: { email: normalizedEmail },
    });

    await prisma.otpVerification.create({
      data: {
        email: normalizedEmail,
        code: otpCode,
        expiresAt,
      },
    });

    const otp = otpCode;
    if (process.env.NODE_ENV !== "production") {
      console.log(`>>> [DEV_OTP] Candidate: ${normalizedEmail} | Code: ${otp} <<<`);
    }

    try {
      await sendEmail({
        to: email,
        subject: 'Subway Schools - Your Verification Code',
        html: getOtpEmailTemplate({ otp, candidateName: name }),
      });
    } catch (err) {
      console.error('[OTP_SEND_ERROR]:', err);
      return NextResponse.json(
        { error: 'Failed to send verification code. Please check your email or contact support.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, message: 'OTP sent' }, { status: 200 });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Failed to register candidate. Please try again." },
      { status: 500 }
    );
  }
}
