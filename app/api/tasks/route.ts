import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/server";

const REQUIRED_FIELDS = [
  "department",
  "guest_name",
  "room_number",
  "type",
  "description",
] as const;

export async function GET() {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ tasks: data });
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON" },
      { status: 400 }
    );
  }

  const missingFields = REQUIRED_FIELDS.filter((field) => {
    const value = body[field];
    return typeof value !== "string" || value.trim() === "";
  });

  if (missingFields.length > 0) {
    return NextResponse.json(
      { error: `Missing or invalid required fields: ${missingFields.join(", ")}` },
      { status: 400 }
    );
  }

  const status =
    typeof body.status === "string" && body.status.trim() !== ""
      ? body.status
      : "pending";

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      department: body.department,
      guest_name: body.guest_name,
      room_number: body.room_number,
      type: body.type,
      description: body.description,
      status,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ task: data }, { status: 201 });
}
