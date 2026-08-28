import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/server";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}(:\d{2})?$/;

const REQUIRED_FIELDS = [
  "guest_name",
  "room_number",
  "facility",
  "date",
  "time",
] as const;

export async function GET() {
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .order("date", { ascending: true })
    .order("time", { ascending: true })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ reservations: data });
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

  const { guest_name, room_number, facility, date, time } = body as Record<
    string,
    string
  >;

  if (!DATE_PATTERN.test(date)) {
    return NextResponse.json(
      { error: "Invalid date format: expected YYYY-MM-DD" },
      { status: 400 }
    );
  }

  if (!TIME_PATTERN.test(time)) {
    return NextResponse.json(
      { error: "Invalid time format: expected HH:MM or HH:MM:SS" },
      { status: 400 }
    );
  }

  const { data: slot, error: slotError } = await supabase
    .from("availability")
    .select("*")
    .eq("facility", facility)
    .eq("date", date)
    .eq("time", time)
    .maybeSingle();

  if (slotError) {
    return NextResponse.json({ error: slotError.message }, { status: 500 });
  }

  if (!slot || !slot.available) {
    return NextResponse.json(
      { error: `Slot not available: ${facility} on ${date} at ${time}` },
      { status: 409 }
    );
  }

  const { data: reservation, error: insertError } = await supabase
    .from("reservations")
    .insert({ guest_name, room_number, facility, date, time })
    .select()
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  const { error: updateError } = await supabase
    .from("availability")
    .update({ available: false })
    .eq("id", slot.id);

  if (updateError) {
    // Roll back the reservation so availability and reservations don't drift out of sync.
    await supabase.from("reservations").delete().eq("id", reservation.id);
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ reservation }, { status: 201 });
}
