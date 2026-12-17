import { NextRequest, NextResponse } from "next/server";

const BACKEND = process.env.BACKEND_API_URL || "http://localhost:3001";

export async function GET(req: NextRequest) {
  const token = req.headers.get("Authorization");
  if (!token) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const days = req.nextUrl.searchParams.get("days") || "28";
  try {
    const res = await fetch(`${BACKEND}/api/ml/insights?days=${encodeURIComponent(days)}`, {
      headers: { Authorization: token },
      cache: "no-store",
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { message: "Gagal terhubung ke layanan analitik." },
      { status: 503 }
    );
  }
}
