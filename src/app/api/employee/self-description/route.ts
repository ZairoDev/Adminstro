import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import Employees from "@/models/employee";
import { getDataFromToken } from "@/util/getDataFromToken";
import { connectDb } from "@/util/db";
import {
  normalizeSelfDescription,
  SELF_DESCRIPTION_MAX,
  SELF_DESCRIPTION_MIN,
} from "@/lib/employee/selfDescription";

export const dynamic = "force-dynamic";

interface AuthPayload {
  id?: string;
}

const bodySchema = z.object({
  description: z.string().trim().min(SELF_DESCRIPTION_MIN).max(SELF_DESCRIPTION_MAX),
});

async function readOwnDescription(id: string): Promise<string | null> {
  const employee = await Employees.findById(id).select("description").lean<{
    description?: string | null;
  } | null>();
  if (!employee) return null;
  return normalizeSelfDescription(employee.description);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const auth = (await getDataFromToken(request)) as AuthPayload;
    if (!auth.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await connectDb();
    const description = await readOwnDescription(auth.id);
    if (description === null) {
      return NextResponse.json({ needsDescription: false });
    }
    return NextResponse.json({ needsDescription: description.length === 0 });
  } catch (error: unknown) {
    const authError = error as { status?: number; code?: string };
    if (authError.status === 401 || authError.code) {
      return NextResponse.json(
        { error: "Unauthorized", code: authError.code ?? "AUTH_FAILED" },
        { status: authError.status ?? 401 },
      );
    }
    console.error("Failed to load self description:", error);
    return NextResponse.json(
      { error: "Failed to load description" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    const auth = (await getDataFromToken(request)) as AuthPayload;
    if (!auth.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: `Write between ${SELF_DESCRIPTION_MIN} and ${SELF_DESCRIPTION_MAX} characters.`,
        },
        { status: 400 },
      );
    }

    await connectDb();
    const updated = await Employees.findByIdAndUpdate(
      auth.id,
      { $set: { description: parsed.data.description } },
      { new: true },
    )
      .select("description")
      .lean<{ description?: string | null } | null>();

    if (!updated) {
      return NextResponse.json({ error: "Employee not found" }, { status: 404 });
    }

    return NextResponse.json({
      needsDescription: false,
      description: normalizeSelfDescription(updated.description),
    });
  } catch (error: unknown) {
    const authError = error as { status?: number; code?: string };
    if (authError.status === 401 || authError.code) {
      return NextResponse.json(
        { error: "Unauthorized", code: authError.code ?? "AUTH_FAILED" },
        { status: authError.status ?? 401 },
      );
    }
    console.error("Failed to save self description:", error);
    return NextResponse.json(
      { error: "Failed to save description" },
      { status: 500 },
    );
  }
}
