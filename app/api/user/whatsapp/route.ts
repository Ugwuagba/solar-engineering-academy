import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.user.isSuspended) {
      return NextResponse.json({ error: "Account suspended" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const rawNumber = typeof body.whatsappNumber === "string" ? body.whatsappNumber : "";
    const normalized = normalizeWhatsAppNumber(rawNumber);

    if (!normalized) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid WhatsApp number (e.g. 0803 123 4567 or +234 803 123 4567).",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: { whatsappNumber: normalized },
      select: { id: true, whatsappNumber: true },
    });

    return NextResponse.json({
      success: true,
      whatsappNumber: updated.whatsappNumber,
    });
  } catch (error: unknown) {
    console.error("[User WhatsApp PATCH Error]:", error);
    return NextResponse.json(
      {
        error: "Failed to update WhatsApp number.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

