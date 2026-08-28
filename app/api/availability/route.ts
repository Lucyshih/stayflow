import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase/server";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const facility = request.nextUrl.searchParams.get("facility");
  const date = request.nextUrl.searchParams.get("date");

  if (!facility || facility.trim() === "") {
    return NextResponse.json(
      { error: "Missing required query parameter: facility" },
      { status: 400 }
    );
  }

  if (!date || !DATE_PATTERN.test(date)) {
    return NextResponse.json(
      { error: "Missing or invalid required query parameter: date (expected format YYYY-MM-DD)" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("availability")
    .select("*")
    .eq("facility", facility)
    .eq("date", date)
    .order("time", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ availability: data });
}
