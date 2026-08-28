import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const bookingNumber = request.nextUrl.searchParams.get("booking_number");

  if (!bookingNumber || bookingNumber.trim() === "") {
    return NextResponse.json(
      { error: "Missing required query parameter: booking_number" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("booking_number", bookingNumber)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json(
      { error: `No booking found for booking_number: ${bookingNumber}` },
      { status: 404 }
    );
  }

  return NextResponse.json({ booking: data });
}
